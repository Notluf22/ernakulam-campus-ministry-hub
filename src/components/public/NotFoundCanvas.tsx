'use client';
// 404 page: moving the pointer leaves a trail of campus tickets behind it.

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
  kicker,
  subtitle,
  homeLabel,
}: {
  kicker: string;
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
            className="absolute border border-[var(--film)] bg-[var(--print)] px-3.5 py-2 text-left text-[var(--film)] shadow-[0_6px_14px_rgba(0,0,0,0.18)] transition-opacity duration-700"
          >
            <p className="display text-xl">
              {item.code}
            </p>
            <p className="text-xs opacity-70">
              {item.area}
            </p>
          </div>
        ))}
      </div>

      {/* Centered 404 */}
      <div className="relative z-10 flex max-w-lg flex-col items-center">
        <p className="text-[15px] font-semibold text-[var(--muted)]">
          {kicker}
        </p>

        <h1 className="display mt-2 text-[clamp(140px,26vw,280px)]">
          4<span className="text-[var(--red)]">0</span>4
        </h1>

        <p className="slab mt-5 text-2xl leading-snug sm:text-3xl">
          {subtitle}
        </p>

        <Link
          href="/events"
          className="btn mt-8"
        >
          {homeLabel}
        </Link>
      </div>
    </div>
  );
}
