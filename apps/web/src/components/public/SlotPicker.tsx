'use client';

import { useEffect, useState } from 'react';
import type { SlotsResponse } from '@/lib/types';
import { addDays, localISODate, timeOnly } from '@/lib/format';
import { pt } from '@/lib/i18n-public';
import { errorMessage } from '@/lib/api';

type Slot = SlotsResponse['slots'][number];

/** Выбор даты (лента на 14 дней) и свободного времени. Радиусы — из темы (tpl-option, tpl-slot). */
export function SlotPicker({
  lang,
  timezone,
  fetchSlots,
  onSelect,
  selected,
  reloadToken = 0,
  days = 14,
}: {
  lang: string;
  timezone: string;
  fetchSlots: (date: string) => Promise<SlotsResponse>;
  onSelect: (slot: Slot) => void;
  selected?: string | null;
  reloadToken?: number;
  days?: number;
}) {
  const today = localISODate(new Date(), timezone);
  const [date, setDate] = useState(today);
  const [slots, setSlots] = useState<Slot[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const intl = lang === 'kk' ? 'kk-KZ' : lang === 'en' ? 'en-GB' : 'ru-RU';

  useEffect(() => {
    let alive = true;
    setSlots(null);
    setError(null);
    fetchSlots(date)
      .then((r) => alive && setSlots(r.slots))
      .catch((e) => alive && setError(errorMessage(e)));
    return () => {
      alive = false;
    };
  }, [date, fetchSlots, reloadToken]);

  const dates = Array.from({ length: days }, (_, i) => addDays(today, i));
  return (
    <div>
      <div className="tpl-fade-r -mx-1 mb-4 flex gap-2 overflow-x-auto px-1 pt-1 pb-2" role="listbox" aria-label="date">
        {dates.map((d, i) => {
          const dt = new Date(`${d}T12:00:00Z`);
          const active = d === date;
          return (
            <button
              key={d}
              type="button"
              onClick={() => setDate(d)}
              aria-selected={active}
              data-testid={`date-${d}`}
              className={`tpl-option tpl-date relative flex h-18 w-14 shrink-0 flex-col items-center justify-center gap-0.5 px-1 ${i === 0 ? 'is-today' : ''}`}
            >
              <span className="tpl-label">{new Intl.DateTimeFormat(intl, { weekday: 'short', timeZone: 'UTC' }).format(dt)}</span>
              <span className="text-xl leading-none font-semibold tabular-nums">{dt.getUTCDate()}</span>
              <span className="text-xs leading-none">{new Intl.DateTimeFormat(intl, { month: 'short', timeZone: 'UTC' }).format(dt)}</span>
            </button>
          );
        })}
      </div>
      {error && <p className="tpl-alert px-4 py-3 text-sm" role="alert">{error}</p>}
      {!slots && !error && (
        <div className="grid grid-cols-4 gap-2 sm:grid-cols-5" role="status" aria-label={pt(lang, 'loading')}>
          {Array.from({ length: 10 }, (_, i) => (
            <span key={i} className="tpl-skeleton block h-11" />
          ))}
        </div>
      )}
      {slots && slots.length === 0 && <p className="tpl-soft tpl-r px-4 py-5 text-center text-sm">{pt(lang, 'noSlots')}</p>}
      {slots && slots.length > 0 && (
        <div className="grid grid-cols-4 gap-2 sm:grid-cols-5">
          {slots.map((s) => {
            const active = selected === s.startAt;
            return (
              <button key={s.startAt} type="button" onClick={() => onSelect(s)} aria-pressed={active} data-testid="slot" className="tpl-slot px-1">
                {timeOnly(s.startAt, timezone)}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
