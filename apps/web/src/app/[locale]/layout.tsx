import type { ReactNode } from 'react';
import { HtmlLang } from '@/components/HtmlLang';

/** Страницы с языком в адресе: публичная страница, запись, подтверждение, управление, кабинет клиента. */
export default async function LocaleLayout({ children, params }: { children: ReactNode; params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  return (
    <>
      <HtmlLang lang={locale} />
      {children}
    </>
  );
}
