'use client';
// Pin/unpin toggle button for a single campus detail page (/campuses/[code]).

import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { CheckIcon } from '@/components/Icons';
import {
  getPinnedCampusCode,
  setPinnedCampusCode,
  subscribePinnedCampus,
} from './pinned-campus';

export function PinCampusButton({ campusCode }: { campusCode: string }) {
  const tCampuses = useTranslations('campuses');
  const [pinnedCode, setPinnedCode] = useState<string | null>(null);

  useEffect(() => {
    setPinnedCode(getPinnedCampusCode());
    return subscribePinnedCampus((next) => setPinnedCode(next));
  }, []);

  const isPinned =
    pinnedCode !== null && pinnedCode.toLowerCase() === campusCode.toLowerCase();

  function handleToggle() {
    setPinnedCampusCode(isPinned ? null : campusCode);
  }

  return (
    <button
      type="button"
      onClick={handleToggle}
      aria-pressed={isPinned}
      className={isPinned ? 'btn w-full justify-center' : 'btn btn-ghost w-full justify-center'}
    >
      {isPinned && <CheckIcon className="h-4 w-4 shrink-0" />}
      <span>{isPinned ? tCampuses('pinnedAsMine') : tCampuses('pinThisCampus')}</span>
    </button>
  );
}
