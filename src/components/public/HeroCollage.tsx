'use client';
// Interactive Home Hero photo collage: tapping/clicking the torn hero photo brings it cleanly on top of the stamp;
// tapping the hero photo again or tapping the stamp brings the stamp back on top.

import { useState, type CSSProperties, type KeyboardEvent } from 'react';
import type { PhotoSpot } from '@/lib/photos';
import { Stamp } from '@/components/photo/Stamp';
import { TornPhoto } from '@/components/photo/TornPhoto';

interface HeroCollageProps {
  heroSpot: PhotoSpot;
  selfieSpot: PhotoSpot;
  stampRing: string;
  heroNote: string;
}

export function HeroCollage({
  heroSpot,
  selfieSpot,
  stampRing,
  heroNote,
}: HeroCollageProps) {
  const [frontPhoto, setFrontPhoto] = useState<'stamp' | 'hero'>('stamp');
  const heroOnTop = frontPhoto === 'hero';

  const toggleHero = () => {
    setFrontPhoto((prev) => (prev === 'hero' ? 'stamp' : 'hero'));
  };

  const handleHeroKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      toggleHero();
    }
  };

  return (
    <div className="relative h-[270px] min-w-0 sm:h-[520px] lg:h-[560px]">
      {/* Torn hero photo layer */}
      <div
        className={`hero-drop pointer-events-none absolute inset-0 ${
          heroOnTop ? 'z-30' : 'z-10'
        }`}
        style={{ '--d': '150ms' } as CSSProperties}
      >
        <div
          role="button"
          tabIndex={0}
          aria-pressed={heroOnTop}
          aria-label={
            heroOnTop
              ? `${heroSpot.label} — tap to send behind stamp`
              : `${heroSpot.label} — tap to bring photo to front`
          }
          data-hero-front={heroOnTop ? 'true' : 'false'}
          onClick={toggleHero}
          onKeyDown={handleHeroKeyDown}
          style={{ top: 18, right: 0, width: '92%', aspectRatio: '16 / 10' }}
          className={`pointer-events-auto absolute cursor-pointer transition-[transform,filter] duration-300 ease-[var(--ease-editorial)] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--red)] ${
            heroOnTop ? 'scale-[1.02] drop-shadow-[0_18px_28px_rgba(0,0,0,0.3)]' : ''
          }`}
        >
          <TornPhoto
            spot={heroSpot}
            seed={7}
            rotate={heroOnTop ? 0.5 : 2.5}
            priority
            style={{ inset: 0, width: '100%', height: '100%' }}
          />
        </div>
      </div>

      {/* Circular stamp layer */}
      <div
        className={`pointer-events-none absolute inset-0 max-sm:origin-bottom-left max-sm:scale-[0.65] ${
          heroOnTop ? 'z-20' : 'z-20'
        }`}
      >
        <div
          className="hero-slap pointer-events-none absolute inset-0"
          style={{ '--d': '750ms', '--origin': '95px calc(100% - 95px)' } as CSSProperties}
        >
          <button
            type="button"
            onClick={() => setFrontPhoto('stamp')}
            aria-pressed={!heroOnTop}
            aria-label={`${selfieSpot.label} — bring stamp to front`}
            className="pointer-events-auto absolute bottom-0 left-0 h-[190px] w-[190px] cursor-pointer rounded-full border-0 bg-transparent p-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--red)]"
          >
            <Stamp
              spot={selfieSpot}
              ring={stampRing}
              size={190}
              style={{ left: 0, bottom: 0 }}
            />
          </button>
        </div>
      </div>

      {/* Handwritten hero note */}
      <p
        aria-hidden="true"
        className="hand hero-write pointer-events-none absolute right-2 bottom-2 z-10 m-0 -rotate-6 text-[24px] sm:bottom-4 sm:text-[34px]"
        style={{ '--d': '1250ms' } as CSSProperties}
      >
        {heroNote}
      </p>
    </div>
  );
}
