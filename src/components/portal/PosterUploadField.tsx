'use client';

import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';
import { AlertIcon, CheckIcon, XIcon } from '@/components/Icons';

const ALLOWED_POSTER_MIME_TYPES = ['image/webp', 'image/jpeg', 'image/png'];
const MAX_POSTER_INPUT_BYTES = 5 * 1024 * 1024;

export interface PosterUploadFieldProps {
  existingPosterUrl?: string | null;
  onFileChange: (file: File | null, removeExisting: boolean) => void;
}

export function PosterUploadField({
  existingPosterUrl = null,
  onFileChange,
}: PosterUploadFieldProps) {
  const tCoord = useTranslations('coordinator');
  const tCommon = useTranslations('common');
  const tErrors = useTranslations('errors');

  const inputRef = useRef<HTMLInputElement | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(existingPosterUrl);
  const [objectUrl, setObjectUrl] = useState<string | null>(null);
  const [compressing, setCompressing] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [metaText, setMetaText] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setPreviewUrl(existingPosterUrl);
  }, [existingPosterUrl]);

  useEffect(() => {
    return () => {
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }
    };
  }, [objectUrl]);

  async function processFile(selected: File) {
    setError(null);
    if (!ALLOWED_POSTER_MIME_TYPES.includes(selected.type)) {
      setError(tErrors('invalidImageType'));
      if (inputRef.current) inputRef.current.value = '';
      return;
    }
    if (selected.size > MAX_POSTER_INPUT_BYTES) {
      setError(tErrors('imageTooLarge'));
      if (inputRef.current) inputRef.current.value = '';
      return;
    }

    setCompressing(true);
    try {
      const { compressPosterImage } = await import('@/lib/image-compress');
      const result = await compressPosterImage(selected);
      if (objectUrl) URL.revokeObjectURL(objectUrl);
      const nextUrl = URL.createObjectURL(result.blob);
      setObjectUrl(nextUrl);
      setPreviewUrl(nextUrl);
      const kb = Math.max(1, Math.round(result.sizeBytes / 1024));
      setMetaText(`${kb} KB · ${result.width}×${result.height} · WebP`);
      onFileChange(result.file, false);
    } catch (err) {
      setError(err instanceof Error ? err.message : tErrors('generic'));
      if (inputRef.current) inputRef.current.value = '';
    } finally {
      setCompressing(false);
    }
  }

  function handleSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const selected = e.target.files?.[0];
    if (selected) {
      void processFile(selected);
    }
  }

  function handleDrop(e: React.DragEvent<HTMLButtonElement>) {
    e.preventDefault();
    setDragging(false);
    const dropped = e.dataTransfer.files?.[0];
    if (dropped) {
      void processFile(dropped);
    }
  }

  function handleRemove() {
    if (objectUrl) {
      URL.revokeObjectURL(objectUrl);
      setObjectUrl(null);
    }
    setPreviewUrl(null);
    setMetaText(null);
    setError(null);
    if (inputRef.current) inputRef.current.value = '';
    onFileChange(null, true);
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label
          htmlFor="poster-upload-input"
          className="text-sm font-semibold text-[var(--ink)]"
        >
          Event Poster{' '}
          <span className="font-normal text-[var(--muted)]">
            ({tCommon('optional')})
          </span>
        </label>
        {metaText && (
          <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
            <CheckIcon className="h-3 w-3" />
            {metaText}
          </span>
        )}
      </div>

      <p className="text-xs leading-relaxed text-[var(--muted)]">
        Upload event poster (auto-optimized to WebP ≤ 200 KB for fast mobile viewing).
      </p>

      <input
        ref={inputRef}
        id="poster-upload-input"
        type="file"
        accept="image/webp,image/jpeg,image/png"
        onChange={handleSelect}
        disabled={compressing}
        className="sr-only"
      />

      {previewUrl ? (
        <div className="overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={previewUrl}
            alt="Event poster preview"
            className="max-h-64 w-full object-contain bg-black/5 dark:bg-black/30"
          />
          <div className="flex items-center justify-between gap-2 border-t border-[var(--border)] bg-[var(--surface)] px-4 py-2.5">
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              disabled={compressing}
              className="inline-flex min-h-[38px] items-center rounded-full border border-[var(--border)] bg-[var(--surface-muted)] px-4 text-xs font-medium text-[var(--ink)] transition-colors hover:border-[var(--accent)]"
            >
              {compressing ? tCoord('formPosterCompressing') : 'Change'}
            </button>
            <button
              type="button"
              onClick={handleRemove}
              disabled={compressing}
              className="inline-flex min-h-[38px] items-center gap-1 rounded-full border border-rose-500/25 px-4 text-xs font-medium text-rose-700 transition-colors hover:bg-rose-500/10 dark:text-rose-300"
            >
              <XIcon className="h-3.5 w-3.5" />
              Remove
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={handleDrop}
          disabled={compressing}
          className={`flex min-h-[132px] w-full flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed px-4 py-6 text-center transition-colors ${
            dragging
              ? 'border-[var(--accent)] bg-[var(--surface-muted)]'
              : 'border-[var(--border)] bg-[var(--surface-muted)]/60 hover:border-[var(--accent)] hover:bg-[var(--surface-muted)]'
          }`}
        >
          <span className="flex h-11 w-11 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface)] text-[var(--ink)] shadow-xs">
            <svg
              className="h-5 w-5"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <rect x="3" y="4" width="18" height="16" rx="2.5" />
              <circle cx="8.5" cy="9.5" r="1.5" />
              <path d="m21 15-4.5-4.5a2 2 0 0 0-2.8 0L6 18" />
            </svg>
          </span>
          <span className="text-sm font-semibold text-[var(--ink)]">
            {compressing
              ? tCoord('formPosterCompressing')
              : 'Tap or drop an event poster image'}
          </span>
          <span className="text-xs text-[var(--muted)]">
            JPG, PNG, or WebP · Max 5 MB
          </span>
        </button>
      )}

      {error && (
        <p
          role="alert"
          className="flex items-center gap-2 rounded-xl border border-rose-500/25 bg-rose-500/10 px-3.5 py-2.5 text-xs font-medium text-rose-700 dark:text-rose-300"
        >
          <AlertIcon className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </p>
      )}
    </div>
  );
}
