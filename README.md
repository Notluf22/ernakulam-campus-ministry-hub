# Ernakulam Campus Ministry Hub (EKM JY Hub)

A mobile-first, bilingual (**English + മലയാളം**), zero-cost Progressive Web App (PWA) for **Jesus Youth Campus Ministry in Ernakulam, Kerala**.

Built for college students on mid-range Android phones and campus 4G networks, the hub replaces scattered WhatsApp forwards with a single, clean, reliable home for weekly campus gatherings, celebrations, Mass & Prayer links, and private Core Team coordination.

---

## 1. Overview & Features

- **Public Events & Campus Gatherings**: Browse upcoming weekly prayer gatherings and campus celebrations across 9 Ernakulam colleges (BMC, RSET, RCSS, CUSAT, BSOLS, MEC, St. Albert's, BMCCA, and St. Xavier's). Filter by campus or event type, share directly to WhatsApp, or export `.ics` calendar invites.
- **Private Core Team Meetings (Enforced via Postgres RLS)**: Core Team Meetings (`visibility = 'core_team'`) and their posters (`event-posters-private`) are strictly protected at the PostgreSQL Row Level Security layer — never just hidden in the UI. Unauthenticated visitors and unassigned accounts cannot read them even via direct API calls.
- **Admin Approval Queue & Audit Trail**: Campus Coordinators can post events in under 60 seconds (with recurring weekly/monthly support and 1-tap *Duplicate Previous Event*). Public events go to an Admin approval queue with optional rejection reasons, one-click recurrence series approval, and an append-only `audit_logs` trail.
- **Bilingual English & Malayalam (`EN` / `മലയാളം`)**: Instant top-bar language toggle stored in a cookie, native `Intl.DateTimeFormat` (`en-IN` / `ml-IN`) date formatting, and bilingual event titles/descriptions.
- **Mass & Prayer via Divine Blizz Deep-Link**: Instead of maintaining an error-prone manual Mass timing directory, the **Mass & Prayer** tab opens the official **Divine Blizz** app directly on Android (`intent://` deep-link with Play Store fallback) and links cleanly to the Play Store / App Store on iOS and desktop.
- **Installable Offline-First PWA**: Installable on Android Chrome and iOS Safari (`public/manifest.webmanifest`), with a lightweight zero-dependency Service Worker (`public/sw.js`) that caches the app shell and last-viewed public events for flaky 4G networks while **never caching** `/api/admin`, `/admin`, `/coordinator`, `/me`, or private Core Team responses.

> **Looking for the non-technical guide for Admins & Coordinators?**
> Read the bilingual English + Malayalam [Admin & Coordinator Handbook](docs/admin-handbook.md).
>
> **Auditing database security?**
> Read [Database & RLS Policies](docs/rls-policies.md).

---

## 2. Local Setup & Demo Mode

You can run the full app locally and test **all 4 user roles** (`public`, `core_team`, `coordinator`, `admin`) **before** setting up Supabase.

### Prerequisites

- **Node.js** 20+ (LTS recommended)
- **npm** 10+

### Quick Start (Demo Mode)

```bash
# 1. Clone the repository
git clone <your-repo-url>
cd Campus

# 2. Install dependencies
npm install

# 3. Copy environment template (optional — Demo Mode activates automatically if Supabase keys are omitted)
cp .env.example .env.local

# 4. Start the development server
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

### Testing All 4 Roles in Demo Mode

When `NEXT_PUBLIC_DEMO_MODE=true` (or when `NEXT_PUBLIC_SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_ANON_KEY` are not set), a compact **Demo Role Switcher** appears so you can preview every role immediately with pre-seeded Ernakulam campuses and bilingual sample events:

| Demo Role | What you can test |
| --- | --- |
| **Public** | Public Events feed, campus directory, `.ics` calendar export, WhatsApp share, Mass & Prayer (Divine Blizz), EN/ML toggle, dark mode, offline fallback. Notice private Core Team Meetings are completely hidden. |
| **Core Team** | Everything Public sees **plus** private Core Team Meetings (`visibility = 'core_team'`). |
| **Coordinator** | Everything Core Team sees **plus** the Coordinator portal to post new events, set weekly/monthly recurrence, duplicate previous events, upload posters (auto-compressed WebP `<= 200 KB`), and mark exam-week cancellations. |
| **Admin** | Full Admin dashboard: approve/reject pending events with reasons, approve recurring series in one click, invite new coordinators/core team members, toggle Core Team Meeting approval rules, manage campuses, and inspect the audit log. |

---

## 3. Environment Variables Reference

Create a `.env.local` file for local development (never commit `.env.local` to Git) and add the same variables in **Vercel Project Settings -> Environment Variables**.

| Variable | Required? | Default | Description |
| --- | --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | For production | *(empty)* | Your Supabase project URL, e.g. `https://<project-ref>.supabase.co`. |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | For production | *(empty)* | Your Supabase public `anon` key (safe for browser because all tables enforce strict RLS). Never use the `service_role` key here. |
| `NEXT_PUBLIC_SITE_URL` | Recommended | `http://localhost:3000` | Canonical production URL, e.g. `https://ekm-jy-hub.vercel.app`, used for Google OAuth callbacks and share links. |
| `NEXT_PUBLIC_DIVINE_BLISS_PLAY_URL` | Optional | `https://play.google.com/store/apps/details?id=com.dmf.radiomercy.missionis&pcampaignid=web_share` | Google Play Store URL for the Divine Blizz app. |
| `NEXT_PUBLIC_DIVINE_BLISS_APPSTORE_URL` | Optional | *(empty)* | Apple App Store URL for Divine Blizz on iOS (if blank, iOS users are directed to a safe web/Play fallback note). |
| `NEXT_PUBLIC_DIVINE_BLISS_ANDROID_PACKAGE` | Optional | `com.dmf.radiomercy.missionis` | Android package ID used to construct the `intent://` deep-link that launches Divine Blizz directly if installed. |
| `NEXT_PUBLIC_DEMO_MODE` | Optional | `false` (auto-enabled if Supabase env vars are blank) | Set to `true` to force local in-memory/cookie Demo Mode even if Supabase keys are present. Set to `false` in production. |

### Example `.env.local`

```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-supabase-anon-key
NEXT_PUBLIC_SITE_URL=http://localhost:3000
NEXT_PUBLIC_DIVINE_BLISS_PLAY_URL=https://play.google.com/store/apps/details?id=com.dmf.radiomercy.missionis&pcampaignid=web_share
NEXT_PUBLIC_DIVINE_BLISS_APPSTORE_URL=
NEXT_PUBLIC_DIVINE_BLISS_ANDROID_PACKAGE=com.dmf.radiomercy.missionis
NEXT_PUBLIC_DEMO_MODE=false
```

---

## 4. Supabase Setup (Free Tier)

### Step 1: Create a Supabase Project

1. Sign in at [supabase.com](https://supabase.com) and click **New Project**.
2. Choose **South Asia (Mumbai — `ap-south-1`)** for the lowest latency in Ernakulam / Kerala.
3. Save the database password securely in a password manager (you will need it for `pg_dump` backups).
4. Copy **Project URL** and **anon public key** from **Project Settings -> API** into `.env.local` and Vercel.

### Step 2: Run Database Migrations (0001 to 0007)

Open **SQL Editor** in the Supabase Dashboard (or use the Supabase CLI) and run the seven migrations **in exact numerical order**:

1. `supabase/migrations/0001_schema.sql` — tables (`campuses`, `profiles`, `coordinator_campuses`, `user_invites`, `events`, `app_settings`, `audit_logs`), check constraints, and indexes.
2. `supabase/migrations/0002_rls_policies.sql` — `SECURITY DEFINER` role helpers and strict Row Level Security policies on every table.
3. `supabase/migrations/0003_storage_buckets.sql` — `event-posters-public` and `event-posters-private` buckets (256 KB limit, image MIME checks) and storage RLS policies.
4. `supabase/migrations/0004_triggers_and_functions.sql` — `handle_new_user()` invite-matching trigger, `enforce_event_workflow()`, `protect_profile_role_fields()`, `log_audit_event()`, and `approve_recurrence_series()`.
5. `supabase/migrations/0005_event_visit_assignments.sql` — team visit assignments for events.
6. `supabase/migrations/0006_campus_directory_and_contacts.sql` — campus directory and team-only contact details.
7. `supabase/migrations/0007_profile_details.sql` — profile phone, WhatsApp flag, bio and photo, plus the private `profile-photos` bucket.

**Updating a live site:** apply any new migration *before* deploying the code that needs it. `npm run db:bootstrap -- --skip-seed` (with `POSTGRES_URL_NON_POOLING` set) applies only the migrations it has not recorded yet and leaves existing data alone.

### Step 3: Seed the 9 Ernakulam Campuses & Sample Events

Run `supabase/seed.sql` in the Supabase SQL Editor to populate:

- All 9 Ernakulam campuses (BMC, RSET, RCSS, CUSAT, BSOLS, MEC, St. Albert's, BMCCA, St. Xavier's) with bilingual names, Google Maps links, and weekly gathering/core-meeting days.
- Default `app_settings` row (`require_approval_for_core_team_meetings = false`).
- Sample bilingual upcoming events using relative dates (`CURRENT_DATE + N`).

*(Optional: Before public launch, you can delete the sample events from the Admin dashboard while keeping the campuses.)*

### Step 4: Seed the First Admin Email in `user_invites`

Because roles are invite-only (and non-admins cannot elevate their own role in `profiles`), insert your first Ernakulam Ministry Admin's Google email into `user_invites` **before** they sign in:

```sql
INSERT INTO public.user_invites (email, role)
VALUES ('your-admin-email@gmail.com', 'admin')
ON CONFLICT (email) DO UPDATE SET role = 'admin';
```

When that person signs in with Google, the `handle_new_user()` trigger automatically creates their `profiles` row with `role = 'admin'` and marks `accepted_at`. From that point onward, they can invite additional Admins, Coordinators, and Core Team members directly from the Admin dashboard UI!

### Step 5: Configure Google OAuth Provider

1. In [Google Cloud Console](https://console.cloud.google.com/), create an **OAuth 2.0 Client ID** (Web application):
   - **Authorized JavaScript origins**: `https://your-production-domain.vercel.app` (and `http://localhost:3000` for dev)
   - **Authorized redirect URI**: `https://<your-project-ref>.supabase.co/auth/v1/callback`
2. In Supabase Dashboard -> **Authentication -> Providers -> Google**:
   - Enable Google and paste the **Client ID** and **Client Secret**.
3. In Supabase Dashboard -> **Authentication -> URL Configuration**:
   - **Site URL**: `https://your-production-domain.vercel.app`
   - **Redirect URLs**: add both `https://your-production-domain.vercel.app/auth/callback` and `http://localhost:3000/auth/callback`.

---

## 5. Vercel Free-Tier Deployment & Keep-Alive Automation

### Deploying to Vercel (Hobby Free Tier)

1. Push this repository to GitHub.
2. Import the repository at [vercel.com/new](https://vercel.com/new).
3. Add the production environment variables from Section 3 (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_DEMO_MODE=false`, and optional Divine Blizz overrides).
4. Click **Deploy**. Vercel automatically configures HTTPS, edge caching, and security headers from `vercel.json`.

### Preventing Supabase Free-Tier 7-Day Pause (Zero-Cost Keep-Alive)

Supabase free-tier databases automatically pause after **7 consecutive days of inactivity** (which can happen during college exam weeks or summer holidays). This repo includes **two** zero-cost keep-alive safeguards:

1. **Vercel Cron (`vercel.json`) — Active Automatically on Deploy**:
   - Calls `GET /api/health` daily at `04:00 UTC` (`09:30 IST`), which runs a lightweight read query against Supabase.
2. **GitHub Actions Keep-Alive (`.github/workflows/supabase-keepalive.yml`) — Redundant 4-Day Backup**:
   - Runs every 4 days (`0 4 */4 * *`) with automatic retries in case Vercel Cron is ever skipped or moved to another host.
   - **One-time setup (30 seconds)**:
     1. In GitHub, go to **Settings -> Secrets and variables -> Actions**.
     2. Click **New repository secret**.
     3. Set **Name** = `APP_URL` and **Value** = `https://your-production-domain.vercel.app` (no trailing slash).
     4. Test it once via **Actions -> Supabase Keep-Alive -> Run workflow**.

---

## 6. Database Backup & Restore Instructions

Supabase's free tier does not include automated point-in-time recovery, so student maintainers should take a quick **monthly backup** (especially before academic-year handovers or schema edits).

### Option A: Full SQL Backup with `pg_dump` (Recommended)

Find your **Connection string (URI)** in Supabase Dashboard -> **Connect** (use the **Direct connection** or **Session pooler** URI, replacing `[YOUR-PASSWORD]` with your DB password).

```bash
# Export schema + data for the public schema into a dated SQL file
pg_dump "postgresql://postgres.[PROJECT-REF]:[YOUR-PASSWORD]@aws-0-ap-south-1.pooler.supabase.com:5432/postgres" \
  --schema=public \
  --no-owner \
  --no-acl \
  --file="ekm-jy-hub-backup-$(date +%Y-%m-%d).sql"
```

*(On Windows PowerShell, replace `$(date +%Y-%m-%d)` with `$(Get-Date -Format 'yyyy-MM-dd')`.)*

### Restoring from a `pg_dump` Backup

```bash
# 1. On a fresh Supabase project, first run migrations 0001–0007 (or restore directly if full schema was dumped).
# 2. Restore using psql:
psql "postgresql://postgres.[PROJECT-REF]:[YOUR-PASSWORD]@aws-0-ap-south-1.pooler.supabase.com:5432/postgres" \
  --file="ekm-jy-hub-backup-YYYY-MM-DD.sql"
```

### Option B: Quick No-CLI CSV Export (Non-Technical Backup)

1. Open Supabase Dashboard -> **Table Editor**.
2. Select `campuses`, `events`, `profiles`, `coordinator_campuses`, and `user_invites` one by one.
3. Click **Export -> Export to CSV** and save the files in a restricted Ernakulam Campus Ministry Google Drive folder (remember: `profiles`, `user_invites`, and `core_team` events contain private member data — never share backups publicly!).

### Recommended Monthly Backup Routine

- **When**: First Sunday of every month (takes 2 minutes).
- **Who**: One designated Tech Volunteer or Ministry Admin.
- **Where**: Store encrypted/restricted backups in the Ernakulam JY Core Team Drive (keep the last 6 monthly snapshots).

---

## 7. Performance & Budget Notes

Designed from day one to run smoothly on budget Android devices over flaky campus 4G at **$0/month**:

| Constraint | Target / Implementation |
| --- | --- |
| **Client JS Bundle** | **< 100 KB gzipped** first-load JS — React Server Components by default, inline lightweight SVG icons (no bloated icon packs), zero heavy date libraries (native `Intl.DateTimeFormat`). |
| **Image Posters** | Client-side Canvas resize + WebP compression (`<= 200 KB` target) before upload; Supabase Storage buckets enforce a hard `256 KB` cap and image MIME whitelist. |
| **Malayalam Typography** | Self-hosted/lightweight `Noto Sans Malayalam` with `font-display: swap` to prevent blank text on slow 4G connections. |
| **Offline Resilience** | Zero-dependency Service Worker (`public/sw.js`) caches app shell + last-viewed public `/api/events`, falls back to bilingual `public/offline.html`, and clears dynamic caches via `CLEAR_PRIVATE_CACHE` on sign-out. |
| **Monthly Hosting Cost** | **$0/month** — Vercel Hobby (Free) + Supabase Free Tier (500 MB Postgres, 1 GB Storage) + GitHub Actions Free Tier. |

---

## 8. Architecture & Folder Overview

```text
.
├── .github/
│   └── workflows/
│       └── supabase-keepalive.yml   # 4-day backup ping to /api/health
├── docs/
│   ├── admin-handbook.md            # Bilingual (EN + ML) non-technical guide for Admins & Coordinators
│   └── rls-policies.md              # Complete Postgres RLS, trigger, and security audit reference
├── messages/
│   ├── en.json                      # English UI copy
│   └── ml.json                      # Malayalam UI copy
├── public/
│   ├── icons/                       # PWA SVG & PNG icons (192, 512, maskable)
│   ├── manifest.webmanifest         # Installable PWA web manifest
│   ├── offline.html                 # Standalone bilingual EN + ML offline fallback page
│   └── sw.js                        # Lightweight Service Worker (strictly no private caching)
├── src/
│   ├── app/                         # Next.js App Router pages & API routes
│   │   ├── api/                     # /api/health, /api/events, /api/events/[id]/ics, /api/locale, etc.
│   │   ├── admin/                   # Admin approval queue, invites, campuses, settings, audit log
│   │   ├── auth/                    # Google OAuth callback route
│   │   ├── campuses/                # 9 Ernakulam campuses directory & weekly schedules
│   │   ├── coordinator/             # Coordinator portal (post, duplicate, edit, cancel events)
│   │   ├── core-team/               # Private Core Team meetings & internal schedules (RLS-protected)
│   │   ├── events/                  # Event detail pages & dynamic WhatsApp OG images
│   │   ├── mass/                    # Mass & Prayer tab with Divine Blizz deep-link
│   │   └── me/                      # Profile, sign-in/out, role status
│   ├── components/                  # AppShell, ThemeProvider, PwaRegister, inline SVG Icons, UI widgets
│   ├── i18n/                        # next-intl cookie locale setup
│   └── lib/                         # Supabase clients, Demo Mode data layer, Zod validation, dates, .ics, share, image compression
├── supabase/
│   ├── migrations/                  # 0001 to 0007, run in numerical order
│   └── seed.sql                     # 9 real Ernakulam campuses + sample bilingual events
├── vercel.json                      # Daily /api/health cron + security & PWA headers
└── README.md
```

---

*Built with care for Jesus Youth Ernakulam Campus Ministry.*
