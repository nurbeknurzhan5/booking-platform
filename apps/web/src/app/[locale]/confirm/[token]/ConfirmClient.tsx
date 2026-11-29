'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Check, CircleX } from 'lucide-react';
import { api, ApiError } from '@/lib/api';
import { pt, type PublicKey } from '@/lib/i18n-public';
import { money } from '@/lib/format';
import type { AppointmentView } from '@/lib/types';
import { apiPath } from '@/lib/api-path';
import { TICKET_CUT, TicketTop } from '@/components/public/AppointmentCard';

type State = { kind: 'loading' } | { kind: 'ok'; appointment: AppointmentView; manageToken: string } | { kind: 'error'; message: PublicKey; slug?: string };

/**
 * Подтверждение записи по ссылке из сообщения (D-42). Запрос отправляется скриптом после открытия страницы,
 * а не самим GET-запросом: предпросмотр ссылок в мессенджерах не подтвердит запись за клиента.
 */
export function ConfirmClient({ token, lang }: { token: string; lang: string }) {
  const t = (k: PublicKey) => pt(lang, k);
  const [state, setState] = useState<State>({ kind: 'loading' });
  const sent = useRef(false);

  useEffect(() => {
    if (sent.current) return;
    sent.current = true;
    api<{ appointment: AppointmentView; manageToken: string }>(apiPath`/public/bookings/confirm-link`, { method: 'POST', body: { token } })
      .then((r) => setState({ kind: 'ok', ...r }))
      .catch((e) => {
        const code = e instanceof ApiError ? e.code : '';
        const message: PublicKey = code === 'HOLD_EXPIRED' || code === 'OTP_EXPIRED' ? 'linkExpired' : code === 'OTP_USED' || code === 'CONFLICT' ? 'linkUsed' : 'linkInvalid';
        setState({ kind: 'error', message });
      });
  }, [token]);

  return (
    <main className="tpl flex min-h-dvh items-center justify-center px-4 py-10">
      <div className="w-full max-w-md text-center" data-testid="confirm-page">
        {state.kind === 'loading' && (
          <div role="status" aria-busy="true">
            {/* спиннер-«часы»: вращается стрелка */}
            <svg viewBox="0 0 20 20" fill="none" aria-hidden className="tpl-primary mx-auto mb-4 size-10">
              <circle cx="10" cy="10" r="8.25" strokeWidth="1.25" stroke="currentColor" opacity="0.35" />
              <g className="origin-center animate-tick">
                <path d="M10 10V4.5" strokeWidth="1.75" strokeLinecap="round" stroke="currentColor" />
              </g>
            </svg>
            <h1 className="tpl-heading font-display text-xl">{t('confirmingTitle')}</h1>
          </div>
        )}
        {state.kind === 'ok' && (
          <div data-testid="confirm-ok" className="animate-rise">
            <span className="tpl-primary mx-auto mb-4 flex size-16 items-center justify-center rounded-full" style={{ background: 'var(--tpl-tint-strong)' }} aria-hidden>
              <Check className="size-8" strokeWidth={2} />
            </span>
            <h1 className="tpl-heading font-display text-2xl">{t('confirmedTitle')}</h1>
            <div className="tpl-card tpl-border-strong ticket mt-6 border text-left" style={TICKET_CUT}>
              <TicketTop iso={state.appointment.startAt} tz={state.appointment.timezone} lang={lang} />
              <div className="tpl-tear mx-5" aria-hidden />
              <div className="px-5 pt-4 pb-5 text-sm">
                <p className="text-base font-semibold">{state.appointment.branch.name}</p>
                {state.appointment.branch.address && <p className="tpl-muted">{state.appointment.branch.address}</p>}
                <ul className="mt-3 space-y-1">
                  {state.appointment.items.map((i) => (
                    <li key={i.id}>
                      {i.serviceName}
                      {i.seats && i.seats > 1 ? ` × ${i.seats}` : ''}
                      <span className="tpl-muted">
                        {i.specialistName ? ` · ${i.specialistName}` : ''}
                        {i.places?.length ? ` · ${i.places.join(', ')}` : ''}
                      </span>
                    </li>
                  ))}
                </ul>
                <p className="mt-3 flex items-baseline justify-between gap-2">
                  <span className="tpl-label">{t('total')}</span>
                  <span className="tpl-price text-base">{money(state.appointment.price.total)}</span>
                </p>
              </div>
            </div>
            <Link href={`/${lang}/manage/${state.manageToken}`} className="tpl-btn tpl-r mt-6 inline-flex h-12 items-center px-6 font-semibold" data-testid="manage-link">
              {t('manageLink')}
            </Link>
          </div>
        )}
        {state.kind === 'error' && (
          <div data-testid="confirm-error" className="flex flex-col items-center">
            <span className="tpl-soft tpl-border-strong arch mb-5 flex h-20 w-16 items-start justify-center border pt-5" aria-hidden>
              <CircleX className="tpl-error size-6" strokeWidth={1.75} />
            </span>
            <p className="max-w-sm">{t(state.message)}</p>
            <Link href="/" className="tpl-link mt-5 inline-flex min-h-11 items-center gap-1.5 text-sm">
              <ArrowLeft className="size-4" strokeWidth={1.75} aria-hidden />
              {t('back')}
            </Link>
          </div>
        )}
      </div>
    </main>
  );
}
