'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react';
import { useOrg } from '@/components/dashboard/OrgContext';
import { dayLabel, useNow } from '@/components/dashboard/now';
import { ArchMonogram } from '@/components/Brand';
import { useApi } from '@/lib/hooks';
import { useT } from '@/lib/i18n-dashboard';
import { Badge, Button, EmptyState, Input, PageHeader, Segmented, Select, SkeletonRows, Table, Td, cx, statusTone } from '@/components/ui';
import { AppointmentActionsDialog, NewAppointmentDialog, type ApptRow } from '@/components/dashboard/AppointmentDialogs';
import { addDays, localISODate, money, timeOnly, zonedStartOfDay } from '@/lib/format';
import { apiPath, apiQuery } from '@/lib/api-path';

const STATUSES = ['', 'pending_otp', 'confirmed', 'completed', 'no_show', 'cancelled_by_client', 'cancelled_by_admin', 'expired_otp'];

/** Запись-блок в сетке: тинт и полоса слева по statusTone (бриф §7.6). */
const BLOCK: Record<ReturnType<typeof statusTone>, string> = {
  green: 'border-success bg-success-tint',
  amber: 'border-warning bg-warning-tint',
  red: 'border-danger bg-danger-tint',
  blue: 'border-info bg-info-tint',
  slate: 'border-ink-3 bg-paper-2',
};

/** Календарь и список записей филиала (§18.2). */
export default function AppointmentsPage() {
  const { base, branch, can } = useOrg();
  const { t, st, lang } = useT();
  const tz = branch?.timezone ?? 'Asia/Almaty';
  const [date, setDate] = useState(localISODate(new Date(), tz));
  const [status, setStatus] = useState('');
  const [view, setView] = useState<'calendar' | 'list'>('calendar');
  const [newOpen, setNewOpen] = useState(false);
  const [selected, setSelected] = useState<ApptRow | null>(null);

  const from = zonedStartOfDay(date, tz);
  const to = zonedStartOfDay(addDays(date, 1), tz);
  const q = branch ? apiPath`${base}/appointments${apiQuery({ branchId: branch.id, from, to, pageSize: 200, status })}` : null;
  const { data, loading, reload } = useApi<{ items: ApptRow[] }>(q);
  const specialists = useApi<Array<{ id: string; name: string }>>(branch ? apiPath`${base}/branches/${branch.id}/specialists` : null);
  const canManage = can('appointments.manage', branch?.id);
  const now = useNow(tz);

  const columns = useMemo(() => {
    const cols = (specialists.data ?? []).map((s) => ({ id: s.id as string | null, name: s.name }));
    if ((data?.items ?? []).some((a) => a.items.some((i) => !i.specialistId))) cols.push({ id: null, name: '—' });
    return cols;
  }, [specialists.data, data]);

  const HOUR_START = 8;
  const HOURS = 15;
  const PX = 56;
  const minutesFrom = (iso: string) => {
    const [h, m] = timeOnly(iso, tz).split(':').map(Number);
    return (h! - HOUR_START) * 60 + m!;
  };
  const items = data?.items ?? [];
  const nowTop = now && now.date === date ? ((now.minutes - HOUR_START * 60) / 60) * PX : null;
  const showNow = nowTop !== null && nowTop >= 0 && nowTop <= HOURS * PX;

  // Справа есть ещё колонки — край ленты растворяется (третий специалист не обрезается молча)
  const scroller = useRef<HTMLDivElement>(null);
  const [more, setMore] = useState(false);
  const updateMore = useCallback(() => {
    const el = scroller.current;
    setMore(!!el && el.scrollLeft + el.clientWidth < el.scrollWidth - 1);
  }, []);
  useEffect(() => {
    updateMore();
    window.addEventListener('resize', updateMore);
    return () => window.removeEventListener('resize', updateMore);
  }, [updateMore, columns.length, view, loading]);

  const calendar = (
    <div className="relative">
      <div ref={scroller} onScroll={updateMore} className={cx('snap-x scroll-pl-14 overflow-x-auto overscroll-x-contain', more && 'fade-r')}>
        <div className="cal-cols relative grid w-max min-w-full" style={{ gridTemplateColumns: `3.5rem repeat(${Math.max(columns.length, 1)}, minmax(var(--cal-col), 1fr))` }}>
          <div className="sticky left-0 z-20 border-b border-line-strong bg-surface" style={{ gridRow: 1, gridColumn: 1 }} />
          {columns.map((c, ci) => (
            <div key={c.id ?? 'none'} className="flex min-w-0 snap-start items-center gap-2 border-b border-l border-line-strong border-l-line px-3 py-2.5" style={{ gridRow: 1, gridColumn: ci + 2 }}>
              <ArchMonogram name={c.name} size="sm" />
              <span className="min-w-0 flex-1 truncate text-sm font-medium text-ink">{c.name}</span>
              <span className="mono-time text-xs text-ink-3">{items.filter((a) => a.items.some((i) => (i.specialistId ?? null) === c.id)).length}</span>
            </div>
          ))}
          {/* Колонка часов липкая: при листании колонок время остаётся слева. Колонки заданы явно (gridColumn):
              иначе линия «сейчас» (1 / -1 в той же строке) выталкивает их в неявные столбцы нулевой ширины. */}
          <div className="sticky left-0 z-20 bg-surface" style={{ gridRow: 2, gridColumn: 1, height: HOURS * PX }}>
            {Array.from({ length: HOURS }, (_, i) => (
              <div key={i} className="mono-label absolute right-2 text-ink-3" style={{ top: i * PX + 4 }}>
                {String(HOUR_START + i).padStart(2, '0')}:00
              </div>
            ))}
          </div>
          {columns.map((c, ci) => (
            <div key={c.id ?? 'none'} className="relative border-l border-line" style={{ gridRow: 2, gridColumn: ci + 2, height: HOURS * PX }}>
              {Array.from({ length: HOURS }, (_, i) => (
                <div key={i} aria-hidden>
                  {i > 0 && <div className="absolute inset-x-0 border-t border-line" style={{ top: i * PX }} />}
                  <div className="absolute inset-x-0 border-t border-dashed border-line/60" style={{ top: i * PX + PX / 2 }} />
                </div>
              ))}
              {items.flatMap((a) =>
                a.items
                  .filter((i) => (i.specialistId ?? null) === c.id)
                  .map((i, k) => {
                    const top = (minutesFrom(i.startAt) / 60) * PX;
                    const height = Math.max(22, ((new Date(i.endAt).getTime() - new Date(i.startAt).getTime()) / 3600_000) * PX - 2);
                    const tone = statusTone(a.status);
                    return (
                      <button
                        key={`${a.id}-${k}`}
                        onClick={() => setSelected(a)}
                        className={cx(
                          'focus-ring absolute inset-x-1 z-10 cursor-pointer overflow-hidden rounded-sm border-l-3 px-2 py-1 text-left text-ink',
                          'transition-shadow duration-(--dur-2) ease-out hover:z-20 hover:shadow-md',
                          BLOCK[tone],
                        )}
                        style={{ top, height }}
                      >
                        <span className="flex items-baseline gap-1.5">
                          <span className={cx('mono-time text-xs', tone === 'red' && 'line-through')}>{timeOnly(i.startAt, tz)}</span>
                          <span className="min-w-0 truncate text-sm font-semibold">{a.client.name}</span>
                        </span>
                        <span className="block truncate text-xs text-ink-2">{i.serviceNameSnapshot}</span>
                      </button>
                    );
                  }),
              )}
            </div>
          ))}
          {/* «Сейчас»: шафрановая линия через все колонки, время — на плашке у колонки часов */}
          {showNow && (
            <div aria-hidden data-testid="cal-now" className="pointer-events-none relative z-30 h-0 self-start" style={{ gridColumn: '1 / -1', gridRow: 2, marginTop: nowTop }}>
              <div className="absolute inset-x-0 h-0.5 -translate-y-1/2 bg-saffron" />
              <div className="absolute left-14 size-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-saffron" />
              <span className="mono-label sticky left-0 inline-block -translate-y-1/2 rounded-xs bg-saffron px-1.5 text-ink">{now?.label}</span>
            </div>
          )}
        </div>
      </div>
      {items.length === 0 && (
        <div className="pointer-events-none absolute inset-x-0 top-12 flex justify-center px-4 pt-10">
          <EmptyState icon={CalendarDays} title={t('calendarEmpty')} className="max-w-sm rounded-xl bg-surface/95 py-6" />
        </div>
      )}
    </div>
  );

  return (
    <div>
      <PageHeader
        title={t('appointments')}
        actions={canManage && <Button onClick={() => setNewOpen(true)} data-testid="new-appointment">+ {t('newAppointment')}</Button>}
      />
      <div className="mb-4 flex flex-wrap items-center gap-x-3 gap-y-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <Button variant="secondary" size="sm" onClick={() => setDate(addDays(date, -1))} aria-label={t('prevDay')} className="px-2">
            <ChevronLeft className="size-4" strokeWidth={1.75} aria-hidden />
          </Button>
          <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="w-auto" />
          <Button variant="secondary" size="sm" onClick={() => setDate(addDays(date, 1))} aria-label={t('nextDay')} className="px-2">
            <ChevronRight className="size-4" strokeWidth={1.75} aria-hidden />
          </Button>
          <Button variant="ghost" size="sm" onClick={() => setDate(localISODate(new Date(), tz))}>{t('today')}</Button>
        </div>
        <Segmented value={view} onChange={setView} label={t('viewMode')} items={[{ value: 'calendar', label: t('calendar') }, { value: 'list', label: t('appointments') }]} />
        <Select value={status} onChange={(e) => setStatus(e.target.value)} className="w-auto">
          {STATUSES.map((s) => <option key={s} value={s}>{s ? st(s) : `${t('status')}: —`}</option>)}
        </Select>
      </div>
      <section className="min-w-0 overflow-hidden rounded-xl border border-line bg-surface">
        <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-2.5">
          <p className="mono-label text-ink-2">{dayLabel(date, lang)}</p>
        </div>
        {loading ? (
          <div className="px-4 py-2">
            <SkeletonRows rows={6} cols={3} />
          </div>
        ) : view === 'calendar' ? (
          calendar
        ) : (
          <div className="px-4 pt-1 pb-2">
            <Table head={[t('time'), t('client'), t('services'), t('specialist'), t('total'), t('status')]} empty={!items.length}>
              {items.map((a) => (
                <tr key={a.id} className="cursor-pointer" onClick={() => setSelected(a)}>
                  <Td className="mono-time whitespace-nowrap">{timeOnly(a.startAt, tz)}–{timeOnly(a.endAt, tz)}</Td>
                  <Td>{a.client.name}<div className="text-xs text-ink-3">{a.client.phone}</div></Td>
                  <Td>{a.items.map((i) => i.serviceNameSnapshot).join(', ')}</Td>
                  <Td>{[...new Set(a.items.map((i) => i.specialistNameSnapshot).filter(Boolean))].join(', ')}</Td>
                  <Td className="money">{money(a.totalPrice)}</Td>
                  <Td><Badge tone={statusTone(a.status)}>{st(a.status)}</Badge></Td>
                </tr>
              ))}
            </Table>
          </div>
        )}
      </section>
      <NewAppointmentDialog open={newOpen} onClose={() => setNewOpen(false)} onCreated={reload} />
      {selected && canManage && <AppointmentActionsDialog appt={selected} onClose={() => setSelected(null)} onChanged={reload} />}
    </div>
  );
}
