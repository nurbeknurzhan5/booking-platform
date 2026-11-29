'use client';

import { useMemo } from 'react';
import { api } from '@/lib/api';
import { useApi } from '@/lib/hooks';
import type { AppointmentView, SlotsResponse } from '@/lib/types';
import { pt } from '@/lib/i18n-public';
import { AppointmentCard, type AppointmentActions } from '@/components/public/AppointmentCard';
import { apiPath } from '@/lib/api-path';

/** Управление гостевой записью по секретной ссылке (решение D-11). */
export function ManageClient({ token, lang }: { token: string; lang: string }) {
  const base = useMemo(() => apiPath`/public/manage/${token}`, [token]);
  const { data, error, loading } = useApi<AppointmentView>(base);
  const actions = useMemo<AppointmentActions>(
    () => ({
      fetchSlots: (date) =>
        api<SlotsResponse>(apiPath`${base}/availability`, {
          method: 'POST',
          body: { date, items: (data?.items ?? []).map((i) => ({ serviceId: i.serviceId, specialistId: i.specialistId })) },
        }),
      reschedule: (startAt, key) => api<AppointmentView>(apiPath`${base}/reschedule`, { method: 'POST', body: { startAt }, idempotencyKey: key }),
      cancel: (key) => api<AppointmentView>(apiPath`${base}/cancel`, { method: 'POST', body: {}, idempotencyKey: key }),
      review: (rating, text) => api(apiPath`${base}/review`, { method: 'POST', body: { rating, text: text || undefined } }),
    }),
    [base, data],
  );
  return (
    <main className="tpl flex min-h-dvh items-start justify-center px-4 py-10 sm:items-center">
      <div className="w-full max-w-md">
        <h1 className="tpl-heading font-display mb-5 text-2xl">{pt(lang, 'yourBooking')}</h1>
        {loading && (
          <div role="status" aria-label={pt(lang, 'loading')} className="tpl-card tpl-border border p-5">
            <span className="tpl-skeleton block h-3 w-32" />
            <span className="tpl-skeleton mt-3 block h-9 w-28" />
            <span className="tpl-skeleton mt-6 block h-3 w-3/4" />
            <span className="tpl-skeleton mt-2 block h-3 w-1/2" />
          </div>
        )}
        {error && <p role="alert" className="tpl-alert px-3 py-2 text-sm">{error}</p>}
        {data && <AppointmentCard initial={data} lang={lang} actions={actions} />}
      </div>
    </main>
  );
}
