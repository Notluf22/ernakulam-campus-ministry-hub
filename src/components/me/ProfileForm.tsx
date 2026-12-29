'use client';
// Edit your own profile: photo, name, phone (and whether it is on WhatsApp), short bio.
// Role, campus and email are shown read-only; only an admin can change them.

import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { useTranslations } from 'next-intl';
import { updateOwnProfileAction } from '@/app/actions';
import { Avatar } from './Avatar';

const BIO_MAX = 280;

export interface ProfileFormValues {
  full_name: string;
  phone: string | null;
  phone_is_whatsapp: boolean;
  bio: string | null;
  photoUrl: string | null;
}

export function ProfileForm({ initial }: { initial: ProfileFormValues }) {
  const t = useTranslations('profile');
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [name, setName] = useState(initial.full_name);
  const [bio, setBio] = useState(initial.bio ?? '');
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(initial.photoUrl);
  const [removePhoto, setRemovePhoto] = useState(false);
  const [compressing, setCompressing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [saved, setSaved] = useState(false);

  async function pickPhoto(file: File | undefined) {
    if (!file) return;
    setError(null);
    setCompressing(true);
    try {
      const { compressPosterImage } = await import('@/lib/image-compress');
      const result = await compressPosterImage(file);
      setPhotoFile(result.file);
      setPhotoPreview(URL.createObjectURL(result.blob));
      setRemovePhoto(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : t('photoError'));
    } finally {
      setCompressing(false);
    }
  }

  function submit(form: HTMLFormElement) {
    const data = new FormData(form);
    data.delete('photo_picker');
    if (photoFile) data.set('photo', photoFile);
    if (removePhoto) data.set('remove_photo', 'on');
    setSaved(false);
    startTransition(async () => {
      const result = await updateOwnProfileAction(data);
      if (!result.ok) {
        setError(result.error ?? t('saveError'));
        setFieldErrors(result.fieldErrors ?? {});
        return;
      }
      setError(null);
      setFieldErrors({});
      setPhotoFile(null);
      setSaved(true);
      router.refresh();
    });
  }

  const fieldError = (key: string) =>
    fieldErrors[key]?.[0] ? (
      <p id={`${key}-error`} className="mt-1.5 text-sm font-semibold text-[var(--red)]">
        {fieldErrors[key][0]}
      </p>
    ) : null;

  const shownPhoto = removePhoto ? null : photoPreview;

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        submit(e.currentTarget);
      }}
      className="space-y-10"
      noValidate
    >
      <div className="flex flex-wrap items-center gap-6">
        <Avatar name={name || initial.full_name} src={shownPhoto} size={112} />
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
          <label className="btn btn-ghost cursor-pointer">
            {compressing ? t('photoCompressing') : shownPhoto ? t('changePhoto') : t('addPhoto')}
            <input
              type="file"
              name="photo_picker"
              accept="image/jpeg,image/png,image/webp"
              className="sr-only"
              disabled={compressing || pending}
              onChange={(e) => pickPhoto(e.target.files?.[0])}
            />
          </label>
          {shownPhoto && (
            <button
              type="button"
              className="link text-[var(--red)]"
              onClick={() => {
                setRemovePhoto(true);
                setPhotoFile(null);
              }}
            >
              {t('removePhoto')}
            </button>
          )}
        </div>
      </div>

      <div className="grid gap-8 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label htmlFor="full_name" className="text-sm font-bold">
            {t('name')}
          </label>
          <input
            id="full_name"
            name="full_name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            autoComplete="name"
            required
            aria-invalid={Boolean(fieldErrors.full_name)}
            aria-describedby={fieldErrors.full_name ? 'full_name-error' : undefined}
            className="mt-1 min-h-[52px] w-full border-0 border-b border-[var(--ink)] bg-transparent text-xl font-semibold focus:border-[var(--red)] focus:outline-none"
          />
          {fieldError('full_name')}
        </div>

        <div>
          <label htmlFor="phone" className="text-sm font-bold">
            {t('phone')}
          </label>
          <input
            id="phone"
            name="phone"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            defaultValue={initial.phone ?? ''}
            placeholder="+91 98470 12345"
            aria-invalid={Boolean(fieldErrors.phone)}
            aria-describedby={fieldErrors.phone ? 'phone-error' : 'phone-hint'}
            className="mt-1 min-h-[52px] w-full border-0 border-b border-[var(--ink)] bg-transparent text-lg focus:border-[var(--red)] focus:outline-none"
          />
          {fieldError('phone') ?? (
            <p id="phone-hint" className="mt-1.5 text-sm text-[var(--muted)]">
              {t('phoneHint')}
            </p>
          )}
        </div>

        <label className="flex min-h-[52px] cursor-pointer items-center gap-3 self-end text-[15px] font-semibold">
          <input
            type="checkbox"
            name="phone_is_whatsapp"
            defaultChecked={initial.phone_is_whatsapp}
            className="h-5 w-5 accent-[var(--red)]"
          />
          {t('onWhatsapp')}
        </label>

        <div className="sm:col-span-2">
          <div className="flex items-baseline justify-between">
            <label htmlFor="bio" className="text-sm font-bold">
              {t('bio')}
            </label>
            <span className={`text-sm ${bio.length > BIO_MAX ? 'text-[var(--red)]' : 'text-[var(--muted)]'}`}>
              {bio.length}/{BIO_MAX}
            </span>
          </div>
          <textarea
            id="bio"
            name="bio"
            rows={3}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            placeholder={t('bioPlaceholder')}
            aria-invalid={Boolean(fieldErrors.bio)}
            className="mt-1 w-full resize-none border-0 border-b border-[var(--ink)] bg-transparent py-2 text-lg leading-relaxed focus:border-[var(--red)] focus:outline-none"
          />
          {fieldError('bio')}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-x-6 gap-y-3 border-t border-[var(--ink)] pt-6">
        <button type="submit" className="btn" disabled={pending || compressing}>
          {pending ? t('saving') : t('save')}
        </button>
        <p role="status" aria-live="polite" className="text-[15px] font-semibold">
          {error ? (
            <span className="text-[var(--red)]">{error}</span>
          ) : saved ? (
            <span>
              <span className="text-[var(--red)]">{'//'}</span> {t('saved')}
            </span>
          ) : null}
        </p>
      </div>
    </form>
  );
}
