'use client';

import { useEffect, useState } from 'react';
import { kkDayLabel, localISODate, timeOnly } from '@/lib/format';

/**
 * «Сейчас» в часовом поясе филиала для линии на линейке дня и в календаре (бриф §3.6: обновляется раз в минуту,
 * без анимации). До монтирования — null: время не рендерится на сервере, нет расхождения при гидратации.
 */
export function useNow(tz: string): { date: string; minutes: number; label: string } | null {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    setNow(new Date());
    const id = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(id);
  }, []);
  if (!now) return null;
  const label = timeOnly(now.toISOString(), tz);
  const [h, m] = label.split(':').map(Number);
  return { date: localISODate(now, tz), minutes: h! * 60 + m!, label };
}

/** «ПТ · 27 НОЯБРЯ» для mono-метки (регистр задаёт mono-label). isoDate — YYYY-MM-DD. */
export function dayLabel(isoDate: string, lang: string): string {
  if (lang === 'kk') return kkDayLabel(isoDate);
  const parts = new Intl.DateTimeFormat('ru-RU', { timeZone: 'UTC', weekday: 'short', day: 'numeric', month: 'long' }).formatToParts(
    new Date(`${isoDate}T12:00:00Z`),
  );
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? '';
  return `${get('weekday').replace('.', '')} · ${get('day')} ${get('month')}`;
}
