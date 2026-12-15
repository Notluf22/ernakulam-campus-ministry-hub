import { getTranslations } from 'next-intl/server';
import { NotFoundCanvas } from '@/components/public/NotFoundCanvas';

export default async function NotFound() {
  const tErrors = await getTranslations('errors');

  return <NotFoundCanvas subtitle={tErrors('notFound')} homeLabel="Go home" />;
}
