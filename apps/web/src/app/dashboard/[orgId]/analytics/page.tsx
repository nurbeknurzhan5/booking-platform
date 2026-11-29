'use client';

import { useState } from 'react';
import { useOrg } from '@/components/dashboard/OrgContext';
import { useApi } from '@/lib/hooks';
import { useT, type DashKey } from '@/lib/i18n-dashboard';
import { Card, Field, Input, PageHeader, Select, SkeletonRows, Table, Td, cx } from '@/components/ui';
import { addDays, localISODate, money } from '@/lib/format';
import { apiPath } from '@/lib/api-path';

interface Report {
  totals: Record<'pageViews' | 'uniqueVisitors' | 'bookingClicks' | 'bookingStarts' | 'bookingsCreated' | 'cancellations', number> & { conversionVisitorToBooking: number; conversionClickToBooking: number };
  series: Array<{ bucket: string; pageViews: number; uniqueVisitors: number; bookingsCreated: number }>;
  sources: Array<{ source: string; views: number; uniques: number; bookings: number }>;
  popularServices: Array<{ name: string; count: number; revenue: number }>;
  popularSpecialists: Array<{ name: string | null; count: number }>;
  appointmentsByStatus: Record<string, number>;
}

const CHART_PX = 160;

/**
 * «Ведомость» показателей (бриф §7.8): одна карточка, колонки через линии, mono-метки и цифры Literata.
 * На телефоне — по две колонки в строке.
 */
function Ledger({ items, cols }: { items: Array<[string, string | number]>; cols: string }) {
  return (
    <section className={cx('grid grid-cols-2 overflow-hidden rounded-xl border border-line bg-surface', cols)}>
      {items.map(([label, value], i) => (
        <div key={label} className={cx('min-w-0 border-line p-4 sm:p-5', i % 2 === 1 && 'border-l', i >= 2 && 'border-t sm:border-t-0', i > 0 ? 'sm:border-l' : '', items.length % 2 === 1 && i === items.length - 1 && 'col-span-2 sm:col-span-1')}>
          <p className="mono-label text-ink-3">{label}</p>
          <p className="mt-2 font-display-tight text-3xl leading-none tabular-nums whitespace-nowrap text-ink sm:text-4xl">{value}</p>
        </div>
      ))}
    </section>
  );
}

/** Подпись периода: день — «19.11», неделя — «с 17.11», месяц — «11.2026». */
function bucketLabel(bucket: string, gran: 'day' | 'week' | 'month'): string {
  const [y, m, d] = bucket.slice(0, 10).split('-');
  if (gran === 'month') return `${m}.${y}`;
  return gran === 'week' ? `с ${d}.${m}` : `${d}.${m}`;
}

/** Аналитика публичной страницы и записей (§17). Внутренние просмотры и боты исключены. */
export default function AnalyticsPage() {
  const { base, branch } = useOrg();
  const { t } = useT();
  const today = localISODate(new Date(), branch?.timezone ?? 'Asia/Almaty');
  const [from, setFrom] = useState(addDays(today, -29));
  const [to, setTo] = useState(today);
  const [gran, setGran] = useState<'day' | 'week' | 'month'>('day');
  const { data, loading } = useApi<Report>(branch ? apiPath`${base}/analytics?branchId=${branch.id}&from=${from}&to=${to}&granularity=${gran}` : null);
  const max = Math.max(1, ...(data?.series ?? []).map((s) => s.pageViews));
  // Две ведомости: интерес к странице (4) и записи (3). Значения — как отдаёт API (конверсию не пересчитываем).
  const traffic: Array<[DashKey, string | number]> = data
    ? [
        ['pageViews', data.totals.pageViews],
        ['uniqueVisitors', data.totals.uniqueVisitors],
        ['bookingClicks', data.totals.bookingClicks],
        ['bookingStarts', data.totals.bookingStarts],
      ]
    : [];
  const bookings: Array<[DashKey, string | number]> = data
    ? [
        ['bookingsCreated', data.totals.bookingsCreated],
        ['cancellations', data.totals.cancellations],
        ['conversion', `${data.totals.conversionVisitorToBooking}%`],
      ]
    : [];

  return (
    <div>
      <PageHeader title={t('analytics')} subtitle={branch?.name} />
      <Card className="mb-4">
        <div className="flex flex-wrap gap-3">
          <Field label={t('periodFrom')}><Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></Field>
          <Field label={t('periodTo')}><Input type="date" value={to} onChange={(e) => setTo(e.target.value)} /></Field>
          <Field label={t('period')}>
            <Select value={gran} onChange={(e) => setGran(e.target.value as 'day')}>
              <option value="day">{t('byDay')}</option>
              <option value="week">{t('byWeek')}</option>
              <option value="month">{t('byMonth')}</option>
            </Select>
          </Field>
        </div>
      </Card>
      {loading || !data ? (
        <Card><SkeletonRows rows={4} cols={4} /></Card>
      ) : (
        <div className="space-y-4">
          <Ledger items={traffic.map(([k, v]) => [t(k), v])} cols="sm:grid-cols-4" />
          <Ledger items={bookings.map(([k, v]) => [t(k), v])} cols="sm:grid-cols-3" />
          <Card
            title={`${t('pageViews')} / ${t('bookingsCreated')}`}
            actions={
              <div className="flex gap-3 text-xs text-ink-2">
                <span className="flex items-center gap-1.5"><i className="inline-block size-2.5 rounded-xs bg-ultra-200" />{t('pageViews')}</span>
                <span className="flex items-center gap-1.5"><i className="inline-block size-2.5 rounded-xs bg-ultra-600" />{t('bookingsCreated')}</span>
              </div>
            }
          >
            {!data.series.length ? <p className="text-sm text-ink-2">{t('empty')}</p> : (
              <div className="overflow-x-auto">
                <div className="flex items-end gap-1" style={{ height: CHART_PX + 22, minWidth: data.series.length * 22 }} data-testid="analytics-chart">
                  {data.series.map((s, i) => (
                    <div key={s.bucket} className="flex min-w-[18px] flex-1 flex-col items-center" title={`${bucketLabel(s.bucket, gran)}: ${s.pageViews} / ${s.bookingsCreated}`}>
                      <div className="flex w-full items-end justify-center gap-px" style={{ height: CHART_PX }}>
                        <div className="w-1/2 rounded-t-xs bg-ultra-200" style={{ height: Math.round((s.pageViews / max) * CHART_PX) }} />
                        <div className="w-1/2 rounded-t-xs bg-ultra-600" style={{ height: Math.round((s.bookingsCreated / max) * CHART_PX) }} />
                      </div>
                      {/* подписи через одну-две при большом числе столбцов, чтобы не наезжали */}
                      <span className="mono-time mt-1 h-4 text-2xs whitespace-nowrap text-ink-3">
                        {i % Math.max(1, Math.ceil(data.series.length / 12)) === 0 ? bucketLabel(s.bucket, gran) : ''}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </Card>
          <div className="grid gap-4 lg:grid-cols-2">
            <Card title={t('sources')} className="lg:col-span-2">
              <Table head={['', t('pageViews'), t('uniqueVisitors'), t('bookingsCreated')]} empty={!data.sources.length}>
                {data.sources.map((s) => <tr key={s.source}><Td>{s.source === 'direct' ? t('sourceDirect') : s.source}</Td><Td className="tabular-nums">{s.views}</Td><Td className="tabular-nums">{s.uniques}</Td><Td className="tabular-nums">{s.bookings}</Td></tr>)}
              </Table>
            </Card>
            <Card title={t('popularServices')}>
              <Table head={['', t('bookingsCount'), t('revenue')]} empty={!data.popularServices.length}>
                {data.popularServices.map((s) => <tr key={s.name}><Td>{s.name}</Td><Td className="tabular-nums">{s.count}</Td><Td className="money">{money(s.revenue)}</Td></tr>)}
              </Table>
            </Card>
            <Card title={t('popularSpecialists')}>
              <Table head={['', t('bookingsCount')]} empty={!data.popularSpecialists.length}>
                {data.popularSpecialists.map((s) => <tr key={s.name ?? '-'}><Td>{s.name}</Td><Td className="tabular-nums">{s.count}</Td></tr>)}
              </Table>
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}
