'use client';
// A black-and-white photo that reveals its real colours under the pointer:
// - Desktop mouse: smooth hover-follow spotlight without React re-renders.
// - Mobile touch/pen: colour blooms under the finger on touch/drag (without blocking vertical scroll),
//   and a quick tap toggles full-colour view (unless inside a button/link like the ContactSheet lightbox).
import { useEffect, useRef, useState, type PointerEvent } from 'react';
import s from './photo.module.css';

export function ColorSpot({
  src,
  alt,
  loading,
  fetchPriority,
  sizes,
}: {
  src: string;
  alt: string;
  loading: 'eager' | 'lazy';
  fetchPriority?: 'high' | 'low' | 'auto';
  sizes?: string;
}) {
  const spotRef = useRef<HTMLDivElement>(null);
  const layerRef = useRef<HTMLImageElement>(null);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const fadeTimerRef = useRef<number | null>(null);

  const [touchActive, setTouchActive] = useState(false);
  const [fullColor, setFullColor] = useState(false);

  useEffect(() => {
    return () => {
      if (fadeTimerRef.current !== null) {
        window.clearTimeout(fadeTimerRef.current);
      }
    };
  }, []);

  const clearFadeTimer = () => {
    if (fadeTimerRef.current !== null) {
      window.clearTimeout(fadeTimerRef.current);
      fadeTimerRef.current = null;
    }
  };

  const setSpotCoords = (e: PointerEvent<HTMLDivElement>) => {
    const layer = layerRef.current;
    const box = spotRef.current;
    if (!layer || !box) return;

    if (e.pointerType === 'mouse') {
      // offsetX/Y are in the photo's own space, so tilted photos stay lined up with the mouse.
      layer.style.setProperty('--x', `${e.nativeEvent.offsetX}px`);
      layer.style.setProperty('--y', `${e.nativeEvent.offsetY}px`);
      return;
    }

    const rect = box.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const relX = Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100));
    const relY = Math.max(0, Math.min(100, ((e.clientY - rect.top) / rect.height) * 100));
    layer.style.setProperty('--x', `${relX.toFixed(2)}%`);
    layer.style.setProperty('--y', `${relY.toFixed(2)}%`);
  };

  const handlePointerEnter = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'mouse') return;
    setSpotCoords(e);
  };

  const handlePointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse') return;
    clearFadeTimer();
    setSpotCoords(e);
    touchStartRef.current = { x: e.clientX, y: e.clientY };
    setTouchActive(true);
  };

  const handlePointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse') {
      setSpotCoords(e);
      return;
    }
    if (touchStartRef.current) {
      setSpotCoords(e);
    }
  };

  const handlePointerUp = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse') return;
    const start = touchStartRef.current;
    touchStartRef.current = null;

    const moved = start ? Math.hypot(e.clientX - start.x, e.clientY - start.y) : Infinity;
    const isInteractiveAncestor = Boolean(e.currentTarget.closest('button, a'));

    if (moved < 12 && !isInteractiveAncestor) {
      clearFadeTimer();
      setTouchActive(false);
      setFullColor((prev) => !prev);
      return;
    }

    clearFadeTimer();
    fadeTimerRef.current = window.setTimeout(() => {
      setTouchActive(false);
      fadeTimerRef.current = null;
    }, 700);
  };

  const handlePointerCancel = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse') return;
    touchStartRef.current = null;
    clearFadeTimer();
    setTouchActive(false);
  };

  const spotClasses = [
    s.spot,
    touchActive ? s.spotActive : '',
    fullColor ? s.spotFull : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div
      ref={spotRef}
      className={spotClasses}
      data-spot-active={touchActive ? 'true' : undefined}
      data-spot-full={fullColor ? 'true' : undefined}
      onPointerEnter={handlePointerEnter}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerCancel}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        className={s.img}
        src={src}
        alt={alt}
        loading={loading}
        decoding="async"
        fetchPriority={fetchPriority}
        sizes={sizes}
      />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        ref={layerRef}
        className={`${s.imgColor} ${s.spotColor}`}
        src={src}
        alt=""
        loading={loading}
        decoding="async"
        sizes={sizes}
      />
    </div>
  );
}
