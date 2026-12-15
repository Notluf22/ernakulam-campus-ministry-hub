import { getRequestConfig } from 'next-intl/server';
import enMessages from '../../messages/en.json';
import { DEFAULT_LOCALE } from './locale';

export default getRequestConfig(async () => {
  return {
    locale: DEFAULT_LOCALE,
    messages: enMessages,
    timeZone: 'Asia/Kolkata',
  };
});
