// A person's round photo, or their initials on red when there is no photo.
/* eslint-disable @next/next/no-img-element -- signed storage URLs and data URLs, not static assets */

export function initialsOf(name: string): string {
  const parts = name.replace(/\(.*?\)/g, '').trim().split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] ?? '') + (parts.length > 1 ? (parts[parts.length - 1][0] ?? '') : '')).toUpperCase() || '?';
}

export function Avatar({ name, src, size = 96 }: { name: string; src: string | null; size?: number }) {
  return (
    <span
      className="relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-[var(--red)] text-white ring-2 ring-[var(--ink)] ring-offset-2 ring-offset-[var(--bg)]"
      style={{ width: size, height: size }}
    >
      {src ? (
        <img src={src} alt="" className="h-full w-full object-cover" />
      ) : (
        <span aria-hidden="true" className="display" style={{ fontSize: size * 0.42 }}>
          {initialsOf(name)}
        </span>
      )}
    </span>
  );
}
