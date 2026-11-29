'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { api, ApiError, errorMessage } from '@/lib/api';
import { useApi } from '@/lib/hooks';
import { pt, type PublicKey } from '@/lib/i18n-public';
import { dateTime, minutesLabel, money } from '@/lib/format';
import { apiPath } from '@/lib/api-path';
import { TICKET_CUT, TicketTop } from '@/components/public/AppointmentCard';

interface OfferView {
  status: 'pending' | 'accepted' | 'declined' | 'expired' | 'cancelled' | 'lost';
  startAt: string;
  endAt: string;
  expiresAt: string;
  branch: { id: string; name: string; slug: string; timezone: string };
  services: Array<{ id: string; name: string; durationMinutes: number }>;
  specialist: { id: string; name: string } | null;
  totalPrice: number | null;
}

const STATUS_TEXT: Record<Exclude<OfferView['status'], 'pending'>, PublicKey> = {
  accepted: 'offerAccepted',
  declined: 'offerDeclined',
  expired: 'offerExpired',
  cancelled: 'offerClosed',
  lost: 'offerClosed',
};

/** Предложение освободившегося времени из листа ожидания (§9): записаться или отказаться. */
export function WaitlistOfferClient({ token, lang }: { token: string; lang: string }) {
  const t = (k: PublicKey) => pt(lang, k);
  const router = useRouter();
  const { data, setData, error: loadError, loading } = useApi<OfferView>(apiPath`/public/waitlist-offers/${token}`);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [left, setLeft] = useState(false);

  async function accept() {
    setError(null);
    setBusy(true);
    try {
      const r = await api<{ manageToken: string }>(apiPath`/public/waitlist-offers/${token}/accept`, { method: 'POST', body: {} });
      router.push(`/${lang}/manage/${r.manageToken}`);
    } catch (e) {
      setError(errorMessage(e));
      if (e instanceof ApiError && ['WAITLIST_OFFER_CLOSED', 'WAITLIST_OFFER_EXPIRED', 'SLOT_UNAVAILABLE'].includes(e.code)) {
        setData(await api<OfferView>(apiPath`/public/waitlist-offers/${token}`).catch(() => data));
      }
      setBusy(false);
    }
  }

  async function decline(leaveWaitlist: boolean) {
    setError(null);
    setBusy(true);
    try {
      setData(await api<OfferView>(apiPath`/public/waitlist-offers/${token}/decline`, { method: 'POST', body: { leaveWaitlist } }));
      if (leaveWaitlist) setLeft(true);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="tpl flex min-h-dvh items-start justify-center px-4 py-10 sm:items-center">
      <div className="w-full max-w-md">
        <h1 className="tpl-heading font-display text-2xl">{t('offerTitle')}</h1>
        {loading && (
          <div role="status" aria-label={t('loading')} className="tpl-card tpl-border mt-5 border p-5">
            <span className="tpl-skeleton block h-3 w-32" />
            <span className="tpl-skeleton mt-3 block h-9 w-28" />
            <span className="tpl-skeleton mt-6 block h-3 w-3/4" />
          </div>
        )}
        {loadError && <p role="alert" className="tpl-alert mt-5 px-3 py-2 text-sm">{loadError}</p>}
        {error && <div role="alert" className="tpl-alert mt-5 px-3 py-2 text-sm">{error}</div>}
        {data && (
          <>
            {data.status === 'pending' && <p className="tpl-muted mt-2 text-sm">{t('offerText')}</p>}
            <div className="tpl-card tpl-border-strong ticket mt-5 border text-sm" style={TICKET_CUT} data-testid="offer-card">
              {/* «окошко» цвета акцента темы: освободилось время */}
              <TicketTop iso={data.startAt} tz={data.branch.timezone} lang={lang} aside={<span className="tpl-window mt-0.5 block h-9 w-7 shrink-0" aria-hidden />} />
              <div className="tpl-tear mx-5" aria-hidden />
              <div className="px-5 pt-4 pb-5">
                <p className="text-base font-semibold">{data.branch.name}</p>
                <ul className="mt-2 space-y-0.5">
                  {data.services.map((s) => (
                    <li key={s.id}>
                      {s.name} <span className="tpl-muted">· {minutesLabel(s.durationMinutes, lang)}</span>
                    </li>
                  ))}
                </ul>
                {data.specialist && <p className="tpl-muted">{data.specialist.name}</p>}
                {data.totalPrice !== null && (
                  <p className="mt-3 flex items-baseline justify-between gap-2">
                    <span className="tpl-label">{t('total')}</span>
                    <span className="tpl-price text-base">{money(data.totalPrice)}</span>
                  </p>
                )}
                {data.status === 'pending' && (
                  <p className="tpl-accent-bar mt-3 pl-2.5 text-xs">
                    {t('offerValidUntil')}: <span className="font-semibold whitespace-nowrap">{dateTime(data.expiresAt, data.branch.timezone, lang)}</span>
                  </p>
                )}
              </div>
            </div>

            {data.status === 'pending' ? (
              <div className="mt-5 space-y-2">
                <button type="button" disabled={busy} aria-busy={busy || undefined} onClick={() => void accept()} className="tpl-btn tpl-r h-12 w-full font-semibold" data-testid="offer-accept">
                  {t('offerAccept')}
                </button>
                <button type="button" disabled={busy} onClick={() => void decline(false)} className="tpl-btn-outline tpl-r h-12 w-full font-medium" data-testid="offer-decline">
                  {t('offerDecline')}
                </button>
              </div>
            ) : (
              <p className="mt-5" data-testid="offer-status">{left ? t('waitlistLeft') : t(STATUS_TEXT[data.status])}</p>
            )}
            <div className="mt-6 flex flex-col items-start text-sm">
              {!left && data.status !== 'accepted' && (
                <button type="button" disabled={busy} onClick={() => void decline(true)} className="tpl-link inline-flex min-h-11 items-center">
                  {t('waitlistLeave')}
                </button>
              )}
              <Link href={`/${lang}/b/${data.branch.slug}`} className="tpl-link inline-flex min-h-11 items-center">{data.branch.name}</Link>
            </div>
          </>
        )}
      </div>
    </main>
  );
}
