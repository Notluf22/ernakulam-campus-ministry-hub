// Not found: the 404 canvas with friendly copy and a way back to the events.
import { getTranslations } from 'next-intl/server';
import { NotFoundCanvas } from '@/components/public/NotFoundCanvas';

export default async function NotFound() {
  const tErrors = await getTranslations('errors');

  return (
    <NotFoundCanvas
      kicker={tErrors('notFoundKicker')}
      subtitle={tErrors('notFoundTitle')}
      homeLabel={tErrors('notFoundAction')}
    />
  );
}
