'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';

const CAMPUS_STAMPS = [
  { code: 'BSOLS', area: 'Aluva' },
  { code: 'MEC', area: 'Thrikkakara' },
  { code: 'RCSS', area: 'Kalamassery' },
  { code: 'CUSAT', area: 'Kalamassery' },
  { code: 'BMC', area: 'Thrikkakara' },
  { code: 'RSET', area: 'Kakkanad' },
  { code: "ST. ALBERT'S", area: 'Ernakulam' },
  { code: "ST. XAVIER'S", area: 'Aluva' },
  { code: 'BMCCA', area: 'Choondy' },
] as const;

interface TrailItem {
  id: number;
  x: number;
  y: number;
  rotate: number;
  code: string;
  area: string;
}

export function NotFoundCanvas({
  subtitle,
  homeLabel,
}: {
  subtitle: string;
  homeLabel: string;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const lastPosRef = useRef<{ x: number; y: number } | null>(null);
  const counterRef = useRef(0);
  const reducedMotionRef = useRef(false);
  const [trails, setTrails] = useState<TrailItem[]>([]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    reducedMotionRef.current = window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    ).matches;
  }, []);

  const handlePointerMove = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'mouse' || reducedMotionRef.current) return;
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return;

    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const last = lastPosRef.current;

    if (last) {
      const dist = Math.hypot(x - last.x, y - last.y);
      if (dist < 105) return;
    }

    lastPosRef.current = { x, y };
    const id = ++counterRef.current;
    const stamp = CAMPUS_STAMPS[id % CAMPUS_STAMPS.length];
    const rotate = ((id % 5) - 2) * 3;

    const item: TrailItem = {
      id,
      x,
      y,
      rotate,
      code: stamp.code,
      area: stamp.area,
    };

    setTrails((prev) => [...prev.slice(-7), item]);

    window.setTimeout(() => {
      setTrails((prev) => prev.filter((t) => t.id !== id));
    }, 950);
  }, []);

  return (
    <div
      ref={containerRef}
      onPointerMove={handlePointerMove}
      className="relative flex min-h-[68dvh] flex-col items-center justify-center overflow-hidden px-4 py-16 text-center select-none"
    >
      {/* Subtle Floating Campus Stamp Trail (desktop hover only) */}
      <div className="pointer-events-none absolute inset-0 hidden sm:block" aria-hidden="true">
        {trails.map((item) => (
          <div
            key={item.id}
            style={{
              left: `${item.x}px`,
              top: `${item.y}px`,
              transform: `translate(-50%, -50%) rotate(${item.rotate}deg)`,
            }}
            className="editorial-in absolute rounded-xl border border-[var(--border)] bg-[var(--surface)]/95 px-3.5 py-2 text-left shadow-sm backdrop-blur-xs transition-opacity duration-700"
          >
            <p className="text-xs font-semibold tracking-[0.1em] text-[var(--ink)]">
              {item.code}
            </p>
            <p className="text-[10px] tracking-[0.12em] text-[var(--muted)] uppercase">
              {item.area}
            </p>
          </div>
        ))}
      </div>

      {/* Centered 404 */}
      <div className="relative z-10 flex max-w-lg flex-col items-center">
        <p className="text-[11px] font-semibold tracking-[0.16em] text-[var(--muted)] uppercase">
          Jesus Youth · Ernakulam
        </p>

        <h1 className="mt-2 text-[7rem] leading-none font-semibold tracking-[-0.06em] text-[var(--ink)] sm:text-[10rem]">
          404
        </h1>

        <p className="mt-5 text-[15px] leading-relaxed text-[var(--muted)] sm:text-base">
          {subtitle}
        </p>

        <Link
          href="/"
          className="mt-8 inline-flex min-h-[46px] items-center justify-center rounded-full bg-[var(--accent)] px-6 py-2.5 text-sm font-semibold text-[var(--accent-ink)] transition-opacity hover:opacity-90"
        >
          {homeLabel}
        </Link>
      </div>
    </div>
  );
}
