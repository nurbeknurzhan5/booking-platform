'use client';

import { useCallback, useState, type CSSProperties, type ReactNode } from 'react';
import { ArrowLeft, Star } from 'lucide-react';
import type { AppointmentView, SlotsResponse } from '@/lib/types';
import { pt, type PublicKey } from '@/lib/i18n-public';
import { dateOnly, dateTime, money, timeOnly } from '@/lib/format';
import { errorMessage, newIdempotencyKey } from '@/lib/api';
import { SlotPicker } from './SlotPicker';

export interface AppointmentActions {
  fetchSlots: (date: string) => Promise<SlotsResponse>;
  reschedule: (startAt: string, idempotencyKey: string) => Promise<AppointmentView>;
  cancel: (idempotencyKey: string) => Promise<AppointmentView>;
  review?: (rating: number, text: string) => Promise<unknown>;
}

/** Линия отрыва талона: вырезы по краям на высоте верхней части (h-24 + рамка). */
export const TICKET_CUT = { '--cut': 'calc(6rem + 1px)' } as CSSProperties;

/**
 * Верх талона (бриф §3.5, §6.10): дата mono-меткой и время крупно моноширинным. Фиксированная высота h-24 —
 * на ней стоят вырезы линии отрыва (TICKET_CUT). aside — справа (статус, «окошко»).
 */
export function TicketTop({ iso, tz, lang, testId, aside }: { iso: string; tz: string; lang: string; testId?: string; aside?: ReactNode }) {
  return (
    <div className="flex h-24 items-start justify-between gap-3 px-5 pt-5">
      <div data-testid={testId} className="min-w-0">
        <p className="tpl-label truncate leading-4">{dateOnly(iso, tz, lang)}</p>
        <p className="mt-2 font-mono text-4xl leading-none font-medium tabular-nums">{timeOnly(iso, tz)}</p>
      </div>
      {aside}
    </div>
  );
}

const STATUS_TONE: Record<string, 'ok' | 'bad' | 'wait' | undefined> = {
  confirmed: 'ok',
  completed: 'ok',
  pending_otp: 'wait',
  cancelled_by_client: 'bad',
  cancelled_by_admin: 'bad',
  no_show: 'bad',
  expired_otp: 'bad',
};

/** Карточка записи клиента — талон: перенос (без повторного OTP), отмена, отзыв. */
export function AppointmentCard({ initial, lang, actions }: { initial: AppointmentView; lang: string; actions: AppointmentActions }) {
  const t = (k: PublicKey) => pt(lang, k);
  const [a, setA] = useState(initial);
  const [mode, setMode] = useState<'view' | 'reschedule' | 'review'>('view');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [rating, setRating] = useState(5);
  const [text, setText] = useState('');
  const [reviewed, setReviewed] = useState(!!initial.review);
  const items = a.items.map((i) => ({ serviceId: i.serviceId, specialistId: i.specialistId }));
  const fetchSlots = useCallback((date: string) => actions.fetchSlots(date), [actions]);

  async function run(fn: () => Promise<void>) {
    setBusy(true);
    setError(null);
    try {
      await fn();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <article className="tpl-card tpl-border-strong ticket border" style={TICKET_CUT} data-testid="appointment">
      <TicketTop
        iso={a.startAt}
        tz={a.timezone}
        lang={lang}
        testId="appointment-time"
        aside={<span className="tpl-status mt-0.5" data-tone={STATUS_TONE[a.status]} data-testid="appointment-status">{t(`st_${a.status}` as PublicKey)}</span>}
      />
      <div className="tpl-tear mx-5" aria-hidden />
      <div className="px-5 pt-4 pb-5">
        <p className="font-semibold">{a.branch.name}</p>
        {a.branch.address && <p className="tpl-muted text-sm">{a.branch.address}</p>}
        <ul className="mt-3 space-y-1 text-sm">
          {a.items.map((i) => (
            <li key={i.id} className="flex items-baseline gap-2">
              <span className="min-w-0">{i.serviceName}{i.specialistName ? <span className="tpl-muted"> · {i.specialistName}</span> : null}</span>
              <span className="tpl-leader" aria-hidden />
              <span className="tpl-price font-medium">{money(i.finalPrice)}</span>
            </li>
          ))}
        </ul>
        <p className="mt-2 flex items-baseline justify-between gap-2 text-sm">
          <span className="tpl-label">{t('total')}</span>
          <span className="tpl-price text-base">{money(a.price.total)}</span>
        </p>
        {error && <p role="alert" className="tpl-alert mt-3 px-3 py-2 text-sm">{error}</p>}

        {mode === 'view' && (
          <div className="mt-4 flex flex-wrap gap-2">
            {a.canReschedule && (
              <button type="button" onClick={() => setMode('reschedule')} className="tpl-btn-outline tpl-r-sm inline-flex min-h-11 items-center px-4 text-sm font-medium" data-testid="reschedule">
                {t('reschedule')}
              </button>
            )}
            {a.canCancel && (
              <button
                type="button"
                onClick={() => {
                  if (!confirm(t('cancelConfirm'))) return;
                  void run(async () => setA(await actions.cancel(newIdempotencyKey())));
                }}
                disabled={busy}
                aria-busy={busy || undefined}
                className="tpl-btn-danger tpl-r-sm inline-flex min-h-11 items-center px-4 text-sm font-medium"
                data-testid="cancel"
              >
                {t('cancel')}
              </button>
            )}
            {a.canReview && !reviewed && actions.review && (
              <button type="button" onClick={() => setMode('review')} className="tpl-btn-outline tpl-r-sm inline-flex min-h-11 items-center px-4 text-sm font-medium">
                {t('leaveReview')}
              </button>
            )}
            {a.status === 'confirmed' && (
              <p className="tpl-muted w-full pt-1 text-xs">
                {t('rescheduleDeadline')}: {dateTime(a.rescheduleDeadline, a.timezone, lang)} · {t('cancelDeadline')}: {dateTime(a.cancelDeadline, a.timezone, lang)}
              </p>
            )}
            {reviewed && <p className="tpl-muted text-sm">{t('thanksReview')}</p>}
          </div>
        )}

        {mode === 'reschedule' && (
          <div className="mt-5">
            <h3 className="mb-3 font-semibold">{t('chooseNewTime')}</h3>
            <SlotPicker
              lang={lang}
              timezone={a.timezone}
              fetchSlots={fetchSlots}
              onSelect={(slot) => {
                if (items.length === 0) return;
                void run(async () => {
                  setA(await actions.reschedule(slot.startAt, newIdempotencyKey()));
                  setMode('view');
                });
              }}
            />
            <button type="button" onClick={() => setMode('view')} className="tpl-link mt-3 inline-flex min-h-11 items-center gap-1.5 text-sm">
              <ArrowLeft className="size-4" strokeWidth={1.75} aria-hidden />
              {t('back')}
            </button>
          </div>
        )}

        {mode === 'review' && actions.review && (
          <form
            className="mt-5 space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              void run(async () => {
                await actions.review!(rating, text);
                setReviewed(true);
                setMode('view');
              });
            }}
          >
            <div className="flex gap-1" role="radiogroup">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  aria-label={String(n)}
                  onClick={() => setRating(n)}
                  className={`tpl-r-sm inline-flex size-11 items-center justify-center transition-transform duration-(--dur-1) active:scale-90 ${n <= rating ? 'tpl-star' : 'opacity-35'}`}
                >
                  <Star className="size-7" strokeWidth={1.75} fill={n <= rating ? 'currentColor' : 'none'} aria-hidden />
                </button>
              ))}
            </div>
            <textarea value={text} onChange={(e) => setText(e.target.value)} maxLength={2000} rows={3} className="tpl-input text-sm" />
            <button disabled={busy} aria-busy={busy || undefined} className="tpl-btn tpl-r-sm inline-flex min-h-11 items-center px-5 text-sm font-semibold">
              {t('sendReview')}
            </button>
          </form>
        )}
      </div>
    </article>
  );
}
