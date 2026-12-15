#!/usr/bin/env node
/**
 * Ernakulam Campus Ministry Hub — One-Command Supabase Production Bootstrap
 *
 * Connects to Postgres using POSTGRES_URL_NON_POOLING, POSTGRES_URL, or DATABASE_URL
 * (automatically reading .env.local / .env if present), applies all SQL migrations
 * in supabase/migrations/ idempotently, runs supabase/seed.sql, and optionally
 * seeds an initial admin email into public.user_invites (and promotes any matching
 * existing profile).
 *
 * Usage:
 *   npm run db:bootstrap
 *   npm run db:bootstrap -- --admin=your.email@gmail.com
 *   ADMIN_EMAIL=your.email@gmail.com npm run db:bootstrap
 *   npm run db:bootstrap -- --skip-seed
 *   npm run db:bootstrap -- --force
 */

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

const { Client } = pg;

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const MIGRATIONS_DIR = path.join(ROOT_DIR, 'supabase', 'migrations');
const SEED_FILE = path.join(ROOT_DIR, 'supabase', 'seed.sql');

function loadEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return;
  const content = fs.readFileSync(filePath, 'utf8');
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eqIndex = line.indexOf('=');
    if (eqIndex <= 0) continue;

    const key = line.slice(0, eqIndex).trim();
    let value = line.slice(eqIndex + 1).trim();

    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }

    if (process.env[key] === undefined) {
      process.env[key] = value;
    }
  }
}

function parseArgs(argv) {
  let adminEmail = process.env.ADMIN_EMAIL?.trim() || '';
  let skipSeed = false;
  let force = false;

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--skip-seed') {
      skipSeed = true;
    } else if (arg === '--force') {
      force = true;
    } else if (arg.startsWith('--admin=')) {
      adminEmail = arg.slice('--admin='.length).trim();
    } else if (arg === '--admin' && argv[i + 1]) {
      adminEmail = argv[i + 1].trim();
      i += 1;
    }
  }

  return { adminEmail: adminEmail.toLowerCase(), skipSeed, force };
}

function getConnectionString() {
  const candidates = [
    ['POSTGRES_URL_NON_POOLING', process.env.POSTGRES_URL_NON_POOLING],
    ['POSTGRES_URL', process.env.POSTGRES_URL],
    ['DATABASE_URL', process.env.DATABASE_URL],
  ];

  for (const [name, value] of candidates) {
    const trimmed = value?.trim();
    if (trimmed) {
      return { envName: name, connectionString: trimmed };
    }
  }

  return null;
}

function buildPgConfig(connectionString) {
  const isLocal =
    connectionString.includes('localhost') ||
    connectionString.includes('127.0.0.1') ||
    connectionString.includes('sslmode=disable');

  if (isLocal) {
    return { connectionString };
  }

  // Strip conflicting sslmode query param if present and enforce TLS without
  // failing on Supabase's intermediate pooler CA bundle on Windows/Node.
  let normalizedUrl = connectionString;
  try {
    const parsed = new URL(connectionString);
    parsed.searchParams.delete('sslmode');
    normalizedUrl = parsed.toString();
  } catch {
    // Keep original string if URL parsing fails
  }

  return {
    connectionString: normalizedUrl,
    ssl: { rejectUnauthorized: false },
  };
}

function sha256(content) {
  return crypto.createHash('sha256').update(content, 'utf8').digest('hex');
}

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

async function main() {
  loadEnvFile(path.join(ROOT_DIR, '.env.local'));
  loadEnvFile(path.join(ROOT_DIR, '.env'));

  const { adminEmail, skipSeed, force } = parseArgs(process.argv.slice(2));

  if (adminEmail && !isValidEmail(adminEmail)) {
    console.error(`Error: Invalid admin email "${adminEmail}".`);
    process.exit(1);
  }

  const conn = getConnectionString();
  if (!conn) {
    console.error(
      [
        'Error: No Postgres connection string found.',
        'Set POSTGRES_URL_NON_POOLING (preferred), POSTGRES_URL, or DATABASE_URL in .env.local or your environment.',
        'Tip: Vercel Marketplace Supabase integration sets POSTGRES_URL_NON_POOLING automatically.',
      ].join('\n'),
    );
    process.exit(1);
  }

  console.log(`Connecting via ${conn.envName}...`);
  const client = new Client(buildPgConfig(conn.connectionString));

  try {
    await client.connect();

    // Ensure idempotent migration tracking table exists (with RLS enabled so
    // Supabase Security Advisor never flags an unprotected public table)
    await client.query(`
      create table if not exists public.schema_migrations_custom (
        version text primary key,
        checksum text not null,
        applied_at timestamptz not null default now()
      );
      alter table public.schema_migrations_custom enable row level security;
    `);

    const appliedRows = await client.query(
      'select version, checksum from public.schema_migrations_custom',
    );
    const appliedMap = new Map(
      appliedRows.rows.map((row) => [row.version, row.checksum]),
    );

    const migrationFiles = fs
      .readdirSync(MIGRATIONS_DIR)
      .filter((f) => f.endsWith('.sql'))
      .sort((a, b) => a.localeCompare(b));

    let appliedCount = 0;
    let skippedCount = 0;

    for (const file of migrationFiles) {
      const fullPath = path.join(MIGRATIONS_DIR, file);
      const sql = fs.readFileSync(fullPath, 'utf8');
      const checksum = sha256(sql);
      const prevChecksum = appliedMap.get(file);

      if (prevChecksum && !force) {
        if (prevChecksum !== checksum) {
          console.log(`  ~ ${file} (already applied; checksum changed — re-run with --force to re-apply)`);
        } else {
          console.log(`  ✓ ${file} (already applied, skipping)`);
        }
        skippedCount += 1;
        continue;
      }

      console.log(`  → Applying ${file}...`);
      await client.query('BEGIN');
      try {
        await client.query(sql);
        await client.query(
          `
            insert into public.schema_migrations_custom (version, checksum, applied_at)
            values ($1, $2, now())
            on conflict (version) do update
            set checksum = excluded.checksum, applied_at = now()
          `,
          [file, checksum],
        );
        await client.query('COMMIT');
        appliedCount += 1;
        console.log(`  ✓ Applied ${file}`);
      } catch (err) {
        await client.query('ROLLBACK');
        throw new Error(`Migration ${file} failed: ${err instanceof Error ? err.message : String(err)}`);
      }
    }

    if (!skipSeed && fs.existsSync(SEED_FILE)) {
      console.log('  → Running supabase/seed.sql (idempotent)...');
      const seedSql = fs.readFileSync(SEED_FILE, 'utf8');
      await client.query('BEGIN');
      try {
        await client.query(seedSql);
        await client.query('COMMIT');
        console.log('  ✓ Seed data applied');
      } catch (err) {
        await client.query('ROLLBACK');
        throw new Error(`Seed failed: ${err instanceof Error ? err.message : String(err)}`);
      }
    } else if (skipSeed) {
      console.log('  - Skipped seed.sql (--skip-seed)');
    }

    if (adminEmail) {
      console.log(`  → Seeding admin invite for ${adminEmail}...`);
      await client.query('BEGIN');
      try {
        await client.query(
          `
            insert into public.user_invites (email, role, campus_id)
            values ($1, 'admin', null)
            on conflict (email) do update
            set role = 'admin'
          `,
          [adminEmail],
        );

        // If this Google user already signed in before bootstrap, promote them right away
        const promoted = await client.query(
          `
            update public.profiles
            set role = 'admin', is_active = true, updated_at = now()
            where lower(email) = $1
            returning id
          `,
          [adminEmail],
        );

        if (promoted.rowCount && promoted.rowCount > 0) {
          await client.query(
            `
              update public.user_invites
              set accepted_at = coalesce(accepted_at, now())
              where lower(email) = $1
            `,
            [adminEmail],
          );
          console.log(`  ✓ Promoted existing profile ${adminEmail} to admin`);
        } else {
          console.log(`  ✓ Admin invite ready for ${adminEmail} (will activate on Google sign-in)`);
        }

        await client.query('COMMIT');
      } catch (err) {
        await client.query('ROLLBACK');
        throw new Error(`Admin invite failed: ${err instanceof Error ? err.message : String(err)}`);
      }
    }

    const [{ rows: campusCountRows }, { rows: eventCountRows }] = await Promise.all([
      client.query('select count(*)::int as total from public.campuses where is_active = true'),
      client.query('select count(*)::int as total from public.events'),
    ]);

    console.log('');
    console.log('Bootstrap complete!');
    console.log(`  Migrations applied: ${appliedCount}, skipped: ${skippedCount}`);
    console.log(`  Active campuses:    ${campusCountRows[0]?.total ?? 0}`);
    console.log(`  Total events:       ${eventCountRows[0]?.total ?? 0}`);
    if (adminEmail) {
      console.log(`  Admin invite:       ${adminEmail}`);
    }
  } finally {
    await client.end().catch(() => {});
  }
}

main().catch((err) => {
  console.error('\nBootstrap failed:');
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
