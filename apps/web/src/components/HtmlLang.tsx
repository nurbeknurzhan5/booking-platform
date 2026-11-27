'use client';

import { useEffect } from 'react';

const LANGS = new Set(['ru', 'kk', 'en']);

/**
 * Язык документа для страниц с локалью в адресе (/kk/…, /en/…). Корневой layout отдаёт <html lang="ru">,
 * поэтому язык выставляется после монтирования: скринридеры, переносы и подбор глифов читают живой DOM.
 * При уходе со страницы возвращается прежнее значение.
 */
export function HtmlLang({ lang }: { lang: string }) {
  useEffect(() => {
    if (!LANGS.has(lang)) return;
    const el = document.documentElement;
    const prev = el.lang;
    el.lang = lang;
    return () => {
      el.lang = prev;
    };
  }, [lang]);
  return null;
}
