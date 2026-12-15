import { NextResponse, type NextRequest } from 'next/server';
import { isValidLocale, LOCALE_COOKIE_NAME } from '@/i18n/locale';

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as { locale?: string };
    if (!isValidLocale(body?.locale)) {
      return NextResponse.json(
        { error: 'Invalid locale. Expected "en" or "ml".' },
        { status: 400 },
      );
    }

    const response = NextResponse.json({ ok: true, locale: body.locale });
    response.cookies.set(LOCALE_COOKIE_NAME, body.locale, {
      path: '/',
      maxAge: 60 * 60 * 24 * 365,
      sameSite: 'lax',
    });
    return response;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }
}
