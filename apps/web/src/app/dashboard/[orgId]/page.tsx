'use client';

import Link from 'next/link';
import type { CSSProperties, ReactNode } from 'react';
import { ArrowRight, ArrowUpRight, CalendarClock, CalendarDays, ChevronRight, Palette, PenLine, Scissors, Users, type LucideIcon } from 'lucide-react';
import { useOrg } from '@/components/dashboard/OrgContext';
import { dayLabel, useNow } from '@/components/dashboard/now';
import { useApi } from '@/lib/hooks';
import { useT } from '@/lib/i18n-dashboard';
import { Alert, Badge, Card, EmptyState, PageHeader, Skeleton, SkeletonRows, cx, statusTone } from '@/components/ui';
import { BrowserFrame, linkButton } from '@/components/Marketing';
import type { ApptRow } from '@/components/dashboard/AppointmentDialogs';
import { addDays, localISODate, money, timeOnly, zonedStartOfDay } from '@/lib/format';
import { apiPath } from '@/lib/api-path';

/** Колонка «ведомости»: mono-метка, крупное число Literata, сумма под ним. */
function LedgerCell({ label, value, hint, loading, className, small }: { label: string; value: ReactNode; hint?: ReactNode; loading: boolean; className?: string; small?: boolean }) {
  return (
    <div className={cx('min-w-0 px-3 py-4 max-xs:px-2 sm:p-6', className)}>
      <p className="mono-label text-ink-3">{label}</p>
      {loading ? (
        <Skeleton className="mt-3 h-8 w-20 sm:h-11" />
      ) : (
        <p className={cx('mt-2 font-display-tight leading-none tabular-nums whitespace-nowrap text-ink sm:text-5xl', small ? 'pt-3.5 text-base max-xs:text-xs sm:pt-0' : 'text-3xl')}>{value}</p>
      )}
      {hint !== undefined && <p className="money mt-2 text-sm text-ink-2 max-xs:text-xs">{loading ? <Skeleton className="h-3.5 w-16" /> : hint}</p>}
    </div>
  );
}

/** Минуты от полуночи в часовом поясе филиала. */
const minutesOf = (iso: string, tz: string) => {
  const [h, m] = timeOnly(iso, tz).split(':').map(Number);
  return h! * 60 + m!;
};

/**
 * Линейка дня (бриф §7.5): записи — блоки ultra на шкале часов, линия «сейчас» шафраном. Дублирует список под ней,
 * поэтому скрыта от чтения с экрана. Часы работы филиала в контексте кабинета не загружаются — шкала 08:00–22:00,
 * расширяется, если записи выходят за неё.
 */
function DayRuler({ items, tz, nowMinutes }: { items: ApptRow[]; tz: string; nowMinutes: number | null }) {
  const starts = items.map((a) => minutesOf(a.startAt, tz));
  const ends = items.map((a) => minutesOf(a.endAt, tz) || 24 * 60);
  const start = Math.min(8 * 60, ...starts.map((m) => Math.floor(m / 60) * 60));
  const end = Math.max(22 * 60, ...ends.map((m) => Math.ceil(m / 60) * 60));
  const span = end - start;
  const pct = (m: number) => `${((m - start) / span) * 100}%`;
  const labels: number[] = [];
  for (let m = start; m <= end; m += 180) labels.push(m);
  return (
    <div aria-hidden className="mb-5">
      <div className="relative h-11 rounded-sm bg-paper">
        {items.map((a, i) => (
          <span
            key={a.id}
            className="absolute inset-y-1 overflow-hidden rounded-xs border-l-2 border-ultra-600 bg-ultra-100 px-1 pt-0.5 text-ultra-800"
            style={{ left: pct(starts[i]!), width: pct(start + Math.max(15, ends[i]! - starts[i]!)) }}
          >
            <span className="mono-time block truncate text-2xs">{timeOnly(a.startAt, tz)}</span>
            <span className="block truncate text-2xs">{a.client.name}</span>
          </span>
        ))}
        {nowMinutes !== null && nowMinutes >= start && nowMinutes <= end && (
          <span className="absolute -inset-y-1 w-0.5 -translate-x-1/2 bg-saffron" style={{ left: pct(nowMinutes) }}>
            <span className="absolute -top-1 left-1/2 size-2 -translate-x-1/2 rounded-full bg-saffron" />
          </span>
        )}
      </div>
      <div className="ruler mt-1 h-3 text-ink-3" style={{ '--hours': span / 60 } as CSSProperties} />
      <div className="relative mt-1 h-4">
        {labels.map((m, i) => (
          <span
            key={m}
            className={cx('mono-label absolute top-0 text-ink-3', i === 0 ? '' : m === end ? '-translate-x-full' : '-translate-x-1/2')}
            style={{ left: pct(m) }}
          >
            {String(Math.floor(m / 60)).padStart(2, '0')}:00
          </span>
        ))}
      </div>
    </div>
  );
}

/** Строка «быстрого действия»: иконка 18, текст, шеврон. */
function ActionRow({ href, icon: Icon, children }: { href: string; icon: LucideIcon; children: ReactNode }) {
  return (
    <li>
      <Link
        href={href}
        className="focus-ring group -mx-2 flex min-h-11 items-center gap-3 rounded-lg px-2 text-sm font-medium text-ink transition-colors duration-(--dur-1) hover:bg-paper active:bg-paper-2"
      >
        <Icon className="size-4.5 shrink-0 text-ink-3 transition-colors duration-(--dur-1) group-hover:text-ultra-600" strokeWidth={1.75} aria-hidden />
        <span className="min-w-0 flex-1 truncate">{children}</span>
        <ChevronRight className="size-4 shrink-0 text-ink-3 transition-transform duration-(--dur-2) ease-out group-hover:translate-x-0.5" strokeWidth={1.75} aria-hidden />
      </Link>
    </li>
  );
}

/** Главная панель: ведомость показателей, линейка и записи на сегодня, завтра, превью страницы филиала и быстрые действия. */
export default function OverviewPage() {
  const { base, branch, org, can } = useOrg();
  const { t, st, lang } = useT();
  const tz = branch?.timezone ?? 'Asia/Almaty';
  const today = localISODate(new Date(), tz);
  const from = zonedStartOfDay(today, tz);
  const to = zonedStartOfDay(addDays(today, 2), tz);
  const allowed = branch && can('appointments.view', branch.id);
  const { data, loading } = useApi<{ items: ApptRow[]; total: number }>(
    allowed ? apiPath`${base}/appointments?branchId=${branch.id}&from=${from}&to=${to}&status=pending_otp,confirmed,completed&pageSize=200` : null,
  );
  // Предупреждения графика смен (задача 21): завтра не заполнено, записи вне смен
  const shifts = useApi<{ mode: string; tomorrow: null | { filled: boolean }; conflicts: Array<{ appointmentId: string }> }>(branch ? apiPath`${base}/branches/${branch.id}/shifts/status` : null);
  const now = useNow(tz);
  const items = data?.items ?? [];
  const byDay = (d: string) => items.filter((a) => localISODate(new Date(a.startAt), tz) === d);
  const revenue = (d: string) => byDay(d).filter((a) => a.status !== 'pending_otp').reduce((s, a) => s + a.totalPrice, 0);
  const tomorrow = addDays(today, 1);
  const pending = loading;

  const rows = (d: string) => (
    <ul className="divide-y divide-line">
      {byDay(d).map((a) => (
        <li key={a.id} className="grid grid-cols-[3.25rem_1fr] items-start gap-x-3 gap-y-1 py-2.5 sm:grid-cols-[3.5rem_1fr_auto] sm:items-center">
          <span className="mono-time pt-px text-sm text-ink">{timeOnly(a.startAt, tz)}</span>
          <span className="min-w-0">
            <span className="block truncate text-sm font-semibold text-ink">{a.client.name}</span>
            <span className="block truncate text-xs text-ink-2">{a.items.map((i) => i.serviceNameSnapshot).join(', ')}</span>
          </span>
          <span className="col-start-2 sm:col-start-auto">
            <Badge tone={statusTone(a.status)}>{st(a.status)}</Badge>
          </span>
        </li>
      ))}
    </ul>
  );

  const pageHref = branch ? `/ru/b/${branch.slug}` : '';

  return (
    <div>
      <PageHeader
        eyebrow={dayLabel(today, lang)}
        title={org.name}
        subtitle={branch ? `${branch.name}${branch.address ? ` · ${branch.address}` : ''}` : undefined}
      />
      {!branch && (
        <Card>
          <p className="text-sm text-ink-2">
            {t('empty')} — <Link className="focus-ring rounded-xs text-ultra-600 underline underline-offset-3 hover:text-ultra-700" href={`/dashboard/${org.id}/branches`}>{t('branches')}</Link>
          </p>
        </Card>
      )}
      {shifts.data?.tomorrow && !shifts.data.tomorrow.filled && (
        <div className="mb-4">
          <Alert tone="amber">
            {t('tomorrowNotFilled')} <Link className="font-medium underline underline-offset-3" href={`/dashboard/${org.id}/schedule`}>{t('resourcesSchedule')}</Link>
          </Alert>
        </div>
      )}
      {!!shifts.data?.conflicts.length && (
        <div className="mb-4">
          <Alert tone="amber">
            {t('appointmentsOutsideShifts')} {shifts.data.conflicts.length}. <Link className="font-medium underline underline-offset-3" href={`/dashboard/${org.id}/schedule`}>{t('resourcesSchedule')}</Link>
          </Alert>
        </div>
      )}
      {branch && (
        <div className="space-y-6">
          {/* Ведомость: одна карточка, три колонки через линии (§7.5), и на телефоне тоже; сумма на телефоне мелко. */}
          <section aria-label={t('overview')} className="grid grid-cols-3 overflow-hidden rounded-xl border border-line bg-surface">
            <LedgerCell label={t('today')} value={byDay(today).length} hint={money(revenue(today))} loading={pending} />
            <LedgerCell label={t('tomorrow')} value={byDay(tomorrow).length} hint={money(revenue(tomorrow))} loading={pending} className="border-l border-line" />
            <LedgerCell
              label={t('revenueTwoDays')}
              value={<span className="money">{money(revenue(today) + revenue(tomorrow))}</span>}
              loading={pending}
              small
              className="border-l border-line"
            />
          </section>

          <div className="grid gap-6 lg:grid-cols-3">
            <div className="min-w-0 space-y-6 lg:col-span-2">
              <Card
                title={t('dashboardHint')}
                actions={
                  <Link className="focus-ring group inline-flex min-h-11 items-center gap-1.5 rounded-lg px-1 text-sm font-medium text-ultra-600 hover:text-ultra-700 sm:min-h-0" href={`/dashboard/${org.id}/appointments`}>
                    {t('appointments')}
                    <ArrowRight className="size-4 transition-transform duration-(--dur-2) ease-out group-hover:translate-x-0.5" strokeWidth={1.75} aria-hidden />
                  </Link>
                }
              >
                {pending ? (
                  <SkeletonRows rows={3} cols={3} />
                ) : byDay(today).length === 0 ? (
                  <EmptyState
                    icon={CalendarDays}
                    title={t('emptyToday')}
                    className="py-6"
                    action={
                      <a href={pageHref} target="_blank" rel="noreferrer" className={linkButton('secondary')}>
                        {t('openPage')} <ArrowUpRight className="size-4" strokeWidth={1.75} aria-hidden />
                      </a>
                    }
                  />
                ) : (
                  <>
                    <DayRuler items={byDay(today)} tz={tz} nowMinutes={now && now.date === today ? now.minutes : null} />
                    {rows(today)}
                  </>
                )}
              </Card>
              <Card title={t('tomorrowAppointments')}>
                {pending ? <SkeletonRows rows={2} cols={3} /> : byDay(tomorrow).length === 0 ? <p className="text-sm text-ink-2">{t('emptyTomorrow')}</p> : rows(tomorrow)}
              </Card>
            </div>

            <div className="min-w-0 space-y-6">
              <section className="rounded-xl border border-line bg-surface p-3">
                <a href={pageHref} target="_blank" rel="noreferrer" aria-label={t('openPage')} className="focus-ring group block rounded-lg">
                  <BrowserFrame className="rounded-lg transition-shadow duration-(--dur-2) group-hover:shadow-md">
                    {/* Живое превью: страница рендерится в 4 раза шире рамки и уменьшается до неё */}
                    <div className="relative aspect-video overflow-hidden bg-paper-2">
                      <iframe title="page" src={pageHref} loading="lazy" tabIndex={-1} className="pointer-events-none absolute top-0 left-0 h-[400%] w-[400%] origin-top-left scale-25" />
                    </div>
                  </BrowserFrame>
                </a>
                <div className="space-y-3 px-2 pt-4 pb-2">
                  <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                    <h2 className="text-base font-semibold text-ink">{t('yourPage')}</h2>
                    <a className="focus-ring group inline-flex min-h-11 items-center gap-1 rounded-lg text-sm font-medium text-ultra-600 hover:text-ultra-700 sm:min-h-0" href={pageHref} target="_blank" rel="noreferrer">
                      {t('openPage')}
                      <ArrowUpRight className="size-4 transition-transform duration-(--dur-2) ease-out group-hover:-translate-y-px group-hover:translate-x-px" strokeWidth={1.75} aria-hidden />
                    </a>
                  </div>
                  <p className="font-mono text-xs break-all text-ink-2">{pageHref}</p>
                  {can('pages.edit', branch.id) && (
                    <div className="grid grid-cols-1 gap-2 xs:grid-cols-2 lg:grid-cols-1">
                      <Link href={`/dashboard/${org.id}/themes`} className={linkButton('secondary', 'md', 'px-3')}>
                        <Palette className="size-4 shrink-0 text-ink-3 max-sm:hidden" strokeWidth={1.75} aria-hidden />
                        {t('themesTitle')}
                      </Link>
                      <Link href={`/dashboard/${org.id}/branches/${branch.id}/page-editor`} className={linkButton('secondary', 'md', 'px-3')}>
                        <PenLine className="size-4 shrink-0 text-ink-3 max-sm:hidden" strokeWidth={1.75} aria-hidden />
                        {t('editPage')}
                      </Link>
                    </div>
                  )}
                </div>
              </section>
              <Card title={t('quickActions')}>
                <ul className="-my-1">
                  {can('appointments.view', branch.id) && <ActionRow href={`/dashboard/${org.id}/appointments`} icon={CalendarDays}>{t('appointments')}</ActionRow>}
                  <ActionRow href={`/dashboard/${org.id}/schedule`} icon={CalendarClock}>{t('resourcesSchedule')}</ActionRow>
                  <ActionRow href={`/dashboard/${org.id}/services`} icon={Scissors}>{t('services')}</ActionRow>
                  <ActionRow href={`/dashboard/${org.id}/specialists`} icon={Users}>{t('specialists')}</ActionRow>
                </ul>
              </Card>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
