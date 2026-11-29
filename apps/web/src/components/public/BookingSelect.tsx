'use client';

import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { ArrowRight, CalendarX, ChevronLeft, ChevronRight, Minus, Plus, Users } from 'lucide-react';
import type { PublicPageData, SlotsResponse } from '@/lib/types';
import { api, errorMessage } from '@/lib/api';
import { pt, type PublicKey } from '@/lib/i18n-public';
import { addDays, dateTime, dayParts, localISODate, minutesLabel, money, timeOnly } from '@/lib/format';
import { apiPath } from '@/lib/api-path';

type Slot = SlotsResponse['slots'][number];
export interface Overview extends SlotsResponse {
  days: Array<{ date: string; count: number }>;
  specialists: Array<{ id: string; count: number; serviceIds: string[] }>;
}
export interface Quote {
  durationMinutes: number;
  baseTotal: number;
  saleDiscountTotal: number;
  promoDiscountTotal: number;
  totalPrice: number;
}

const DAYS = 14;

const cx = (...c: Array<string | false | null | undefined>) => c.filter(Boolean).join(' ');

/**
 * Края горизонтальной ленты: есть ли что прокручивать влево/вправо (для маски затухания и стрелок).
 * contentKey — меняется, когда меняется содержимое ленты.
 */
function useScrollEdges(el: HTMLElement | null, contentKey: string) {
  const [edges, setEdges] = useState({ l: false, r: false });
  useEffect(() => {
    if (!el) return;
    const update = () => {
      const l = el.scrollLeft > 4;
      const r = el.scrollLeft + el.clientWidth < el.scrollWidth - 4;
      setEdges((p) => (p.l === l && p.r === r ? p : { l, r }));
    };
    update();
    el.addEventListener('scroll', update, { passive: true });
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => {
      el.removeEventListener('scroll', update);
      ro.disconnect();
    };
  }, [el, contentKey]);
  return edges;
}

const fadeClass = (e: { l: boolean; r: boolean }) => (e.l && e.r ? 'tpl-fade-x' : e.r ? 'tpl-fade-r' : e.l ? 'tpl-fade-l' : '');

/** Лента с затуханием краёв и (на десктопе) стрелками прокрутки поверх краёв. */
function Ribbon({ children, contentKey, label, prevLabel, nextLabel, hint, testId, role, className }: {
  children: ReactNode;
  contentKey: string;
  label?: string;
  prevLabel: string;
  nextLabel: string;
  /** Подсказка-шеврон справа, пока есть что прокручивать (без кнопок). */
  hint?: boolean;
  testId?: string;
  role?: string;
  className?: string;
}) {
  const [el, setEl] = useState<HTMLDivElement | null>(null);
  const edges = useScrollEdges(el, contentKey);
  const scroll = (dir: 1 | -1) => el?.scrollBy({ left: dir * el.clientWidth * 0.8, behavior: 'smooth' });
  const arrow = 'tpl-surface tpl-border absolute top-1/2 z-10 hidden size-10 -translate-y-1/2 place-items-center rounded-full border md:grid';
  return (
    <div className="relative">
      <div ref={setEl} className={cx('-mx-1 flex gap-2 overflow-x-auto px-1', fadeClass(edges), className)} data-testid={testId} role={role} aria-label={label}>
        {children}
      </div>
      {!hint && edges.l && (
        <button type="button" onClick={() => scroll(-1)} aria-label={prevLabel} className={cx(arrow, '-left-3')} style={{ boxShadow: '0 4px 14px -6px var(--tpl-shadow)' }}>
          <ChevronLeft className="size-5" strokeWidth={1.75} aria-hidden />
        </button>
      )}
      {!hint && edges.r && (
        <button type="button" onClick={() => scroll(1)} aria-label={nextLabel} className={cx(arrow, '-right-3')} style={{ boxShadow: '0 4px 14px -6px var(--tpl-shadow)' }}>
          <ChevronRight className="size-5" strokeWidth={1.75} aria-hidden />
        </button>
      )}
      {hint && edges.r && (
        // Шеврон на плашке цвета поверхности: не ложится поверх числа крайней даты
        <span
          className="tpl-surface tpl-border tpl-muted pointer-events-none absolute top-1/2 right-0 grid size-8 -translate-y-1/2 place-items-center rounded-full border"
          style={{ boxShadow: '0 4px 14px -6px var(--tpl-shadow)' }}
          aria-hidden
        >
          <ChevronRight className="size-4" strokeWidth={1.75} />
        </span>
      )}
    </div>
  );
}

/**
 * Запись на одной странице: услуги, специалист, дата и время видны сразу и влияют друг на друга.
 * Выбор услуги сужает список мастеров и пересчитывает дни и время; выбор мастера — его услуги, дни и время;
 * выбор даты — показывает, у кого из мастеров есть окна в этот день. Всё считает один запрос к серверу.
 */
export function BookingSelect({
  data,
  selected,
  onSelectedChange,
  specialist,
  onSpecialistChange,
  slot,
  onSlotChange,
  date: dateProp,
  onDateChange,
  items,
  seats,
  onSeatsChange,
  together,
  onTogetherChange,
  reloadToken,
  quote,
  onContinue,
  onWaitlist,
}: {
  data: PublicPageData;
  selected: string[];
  onSelectedChange: (ids: string[]) => void;
  specialist: string | null;
  onSpecialistChange: (id: string | null) => void;
  slot: Slot | null;
  onSlotChange: (s: Slot | null) => void;
  /** Дата хранится в форме записи: при возврате с шага «Ваши данные» выбор не теряется. */
  date: string | null;
  onDateChange: (d: string) => void;
  /** Позиции запроса (собираются в форме записи: мастер и число мест). */
  items: Array<{ serviceId: string; specialistId: string | null; seats?: number; together?: boolean }>;
  seats: number;
  onSeatsChange: (n: number) => void;
  together: boolean;
  onTogetherChange: (v: boolean) => void;
  reloadToken: number;
  quote: Quote | null;
  onContinue: () => void;
  onWaitlist?: () => void;
}) {
  const lang = data.locale;
  const t = (k: PublicKey) => pt(lang, k);
  const tz = data.branch.timezone;
  const today = localISODate(new Date(), tz);
  const dates = useMemo(() => Array.from({ length: DAYS }, (_, i) => addDays(today, i)), [today]);
  const date = dateProp ?? today;
  const setDate = onDateChange;
  const [overview, setOverview] = useState<Overview | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showAll, setShowAll] = useState(false);
  const datePicked = useRef(dateProp !== null);

  const bookable = data.services.filter((s) => s.onlineBooking);
  const sp = (id: string | null) => (id ? data.specialists.find((x) => x.id === id) ?? null : null);
  const chosen = sp(specialist);
  const does = (spId: string, serviceId: string) => !!sp(spId)?.serviceIds.includes(serviceId);

  const itemsKey = JSON.stringify(items);

  useEffect(() => {
    if (!items.length) {
      setOverview(null);
      return;
    }
    let alive = true;
    setLoading(true);
    setError(null);
    api<Overview>(apiPath`/public/branches/${data.slug}/availability/overview`, { method: 'POST', body: { date, items } })
      .then((r) => {
        if (!alive) return;
        setOverview(r);
        // первый показ: если сегодня мест нет — сразу ближайший день со свободным временем
        if (!datePicked.current && r.slots.length === 0) {
          const first = r.days.find((d) => d.count > 0);
          if (first && first.date !== date) {
            datePicked.current = true;
            setDate(first.date);
          }
        }
      })
      .catch((e) => alive && setError(errorMessage(e)))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [itemsKey, date, reloadToken, data.slug]);

  // выбранное время остаётся, если оно всё ещё свободно при новом наборе; иначе сбрасывается
  useEffect(() => {
    if (!slot || !overview) return;
    const same = overview.slots.find((s) => s.startAt === slot.startAt);
    if (!same) onSlotChange(null);
    else if (JSON.stringify(same.items) !== JSON.stringify(slot.items)) onSlotChange(same);
  }, [overview]);

  // мастер, который не делает ни одной из выбранных услуг, сбрасывается на «любой свободный»
  useEffect(() => {
    if (specialist && selected.length && !selected.some((sid) => does(specialist, sid))) onSpecialistChange(null);
  }, [selected, specialist]);

  // Несколько мест — только если все выбранные услуги без мастера и для каждой есть хотя бы два места (D-41)
  const capacity = (serviceId: string) => data.resources.filter((r) => r.serviceIds.includes(serviceId)).length;
  const seatCapacity = selected.length && selected.every((sid) => !data.specialists.some((x) => x.serviceIds.includes(sid))) ? Math.min(10, ...selected.map(capacity)) : 1;
  useEffect(() => {
    if (seats > Math.max(1, seatCapacity)) onSeatsChange(Math.max(1, seatCapacity));
  }, [seatCapacity, seats]);

  function toggleService(id: string) {
    onSelectedChange(selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id]);
  }
  function pickDate(d: string) {
    datePicked.current = true;
    setDate(d);
    if (slot && localISODate(new Date(slot.startAt), tz) !== d) onSlotChange(null);
  }
  function pickSpecialist(id: string | null) {
    onSpecialistChange(id);
    if (id) setShowAll(false);
  }

  // услуги: при выбранном мастере — только его (и уже выбранные), остальные — по кнопке «Все услуги»
  const visibleServices = chosen && !showAll ? bookable.filter((s) => does(chosen.id, s.id) || selected.includes(s.id)) : bookable;
  const hiddenCount = bookable.length - visibleServices.length;
  const byCategory = new Map<string, { name: string | null; list: typeof bookable }>();
  for (const s of visibleServices) {
    const key = s.category?.id ?? '_';
    if (!byCategory.has(key)) byCategory.set(key, { name: s.category?.name ?? null, list: [] });
    byCategory.get(key)!.list.push(s);
  }

  // мастера: без услуг — все; с услугами — те, кто оказывает хотя бы одну из выбранных
  const relevantSpecialists = selected.length ? data.specialists.filter((x) => selected.some((sid) => x.serviceIds.includes(sid))) : data.specialists.filter((x) => bookable.some((s) => x.serviceIds.includes(s.id)));
  const spCount = (id: string) => overview?.specialists.find((x) => x.id === id)?.count;
  const dayCount = (d: string) => overview?.days.find((x) => x.date === d)?.count;
  const nearest = overview && overview.slots.length === 0 ? overview.days.find((d) => d.count > 0 && d.date !== date) : undefined;

  const assigned = slot ? [...new Set(slot.items.map((i) => i.specialistName).filter(Boolean))].join(', ') : null;

  // Слоты по времени суток (порядок не меняется: они уже отсортированы); подзаголовки — если слотов больше 8
  const slotGroups = (list: Slot[]): Array<{ key: string; label: string | null; list: Slot[] }> => {
    if (list.length <= 8) return [{ key: 'all', label: null, list }];
    const hour = (s: Slot) => Number(timeOnly(s.startAt, tz).slice(0, 2));
    return [
      { key: 'morning', label: t('morning'), list: list.filter((s) => hour(s) < 12) },
      { key: 'afternoon', label: t('afternoon'), list: list.filter((s) => hour(s) >= 12 && hour(s) < 17) },
      { key: 'evening', label: t('evening'), list: list.filter((s) => hour(s) >= 17) },
    ].filter((g) => g.list.length);
  };

  const notChosen = <span className="tpl-muted font-normal italic">{t('notChosen')}</span>;
  const discount = quote && quote.saleDiscountTotal + quote.promoDiscountTotal > 0;

  const continueBtn = (
    <button disabled={!slot} onClick={onContinue} className="tpl-btn tpl-r h-12 min-w-28 px-5 font-semibold lg:w-full" data-testid="next">
      {t('next')}
    </button>
  );

  return (
    <div className="grid animate-step grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start">
      <div className="min-w-0 space-y-10">
        <h1 className="tpl-heading text-3xl">{t('bookTitle')}</h1>

        {/* 1. Услуги */}
        <section aria-labelledby="sec-services">
          <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
            <h2 id="sec-services" className="text-lg font-semibold">{t('secServices')}</h2>
            {chosen && (
              <button type="button" onClick={() => setShowAll(!showAll)} className="tpl-link min-h-11 text-sm sm:min-h-0">
                {showAll ? `${t('onlySpecialistServices')}: ${chosen.name}` : `${t('showAllServices')}${hiddenCount ? ` (+${hiddenCount})` : ''}`}
              </button>
            )}
          </div>
          <div className="space-y-5">
            {[...byCategory.values()].map((g) => (
              <div key={g.name ?? '_'}>
                {g.name && byCategory.size > 1 && <h3 className="tpl-label tpl-label-primary mb-2">{g.name}</h3>}
                <ul className="grid gap-2 sm:grid-cols-2">
                  {g.list.map((s) => {
                    const on = selected.includes(s.id);
                    const other = chosen && !does(chosen.id, s.id);
                    return (
                      <li key={s.id}>
                        <label className="tpl-option flex h-full min-h-16 cursor-pointer items-center gap-3 px-4 py-3">
                          <input type="checkbox" checked={on} onChange={() => toggleService(s.id)} className="tpl-check" data-testid={`service-${s.id}`} />
                          <span className="min-w-0 flex-1">
                            <span className="block leading-snug font-semibold">{s.name}</span>
                            <span className="tpl-label mt-0.5 block">
                              {minutesLabel(s.durationMinutes, lang)}
                              {other && ` · ${t('autoSpecialist')}`}
                            </span>
                          </span>
                          <span className="tpl-price shrink-0">{money(s.price)}</span>
                        </label>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>
        </section>

        {/* Групповая бронь мест */}
        {seatCapacity > 1 && (
          <section aria-labelledby="sec-seats" className="tpl-soft tpl-r p-4 sm:p-5" data-testid="seats-block">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 id="sec-seats" className="font-semibold">{t('seatsTitle')}</h2>
                <p className="tpl-muted text-sm">{t('seatsHint')}</p>
              </div>
              <div className="flex items-center gap-2">
                <button type="button" onClick={() => onSeatsChange(Math.max(1, seats - 1))} disabled={seats <= 1} className="tpl-btn-outline tpl-r-sm grid size-11 place-items-center" aria-label="−" data-testid="seats-minus">
                  <Minus className="size-5" strokeWidth={1.75} aria-hidden />
                </button>
                <span className="w-12 text-center text-2xl font-semibold tabular-nums" data-testid="seats-value">{seats}</span>
                <button type="button" onClick={() => onSeatsChange(Math.min(seatCapacity, seats + 1))} disabled={seats >= seatCapacity} className="tpl-btn-outline tpl-r-sm grid size-11 place-items-center" aria-label="+" data-testid="seats-plus">
                  <Plus className="size-5" strokeWidth={1.75} aria-hidden />
                </button>
              </div>
            </div>
            {seats > 1 && (
              <label className="mt-4 flex cursor-pointer items-start gap-3 text-sm">
                <input type="checkbox" checked={together} onChange={(e) => onTogetherChange(e.target.checked)} className="tpl-check" data-testid="seats-together" />
                <span>
                  <b>{t('seatsTogether')}</b> <span className="tpl-muted">— {t('seatsTogetherHint')}</span>
                </span>
              </label>
            )}
          </section>
        )}

        {/* 2. Специалист */}
        {relevantSpecialists.length > 0 && (
          <section aria-labelledby="sec-specialist">
            <h2 id="sec-specialist" className="mb-4 text-lg font-semibold">{t('secSpecialist')}</h2>
            <Ribbon contentKey={relevantSpecialists.map((x) => x.id).join()} prevLabel={t('scrollPrev')} nextLabel={t('scrollNext')} testId="specialists-row" className="pb-2">
              {[{ id: null as string | null, name: t('anySpecialist'), specialization: null as string | null, photo: null as Record<string, string> | null }, ...relevantSpecialists].map((x) => {
                const on = specialist === x.id;
                const count = x.id ? spCount(x.id) : overview?.slots.length;
                const none = selected.length > 0 && count === 0;
                const doesN = x.id && selected.length > 1 ? selected.filter((sid) => does(x.id!, sid)).length : null;
                return (
                  <button
                    key={x.id ?? 'any'}
                    type="button"
                    onClick={() => pickSpecialist(x.id)}
                    data-testid={`specialist-${x.id ?? 'any'}`}
                    aria-pressed={on}
                    className={cx('tpl-option flex min-h-32 shrink-0 flex-col items-center gap-1.5 px-2 py-3 text-center text-sm', x.id ? 'w-30' : 'w-36', none && !on && 'opacity-60')}
                  >
                    <span className="tpl-avatar size-12 shrink-0 overflow-hidden text-lg">
                      {x.photo?.thumb ? (
                        <img src={x.photo.thumb} alt="" className="h-full w-full object-cover" />
                      ) : x.id ? (
                        <span className="tpl-heading">{x.name.charAt(0).toUpperCase()}</span>
                      ) : (
                        <Users className="size-5" strokeWidth={1.75} aria-hidden />
                      )}
                    </span>
                    {/* «Любой свободный специалист» — до трёх строк без многоточия; имена мастеров — две */}
                    <span className={cx('leading-tight font-semibold text-balance', x.id ? 'line-clamp-2' : 'line-clamp-3')}>{x.name}</span>
                    {x.specialization && <span className="tpl-muted line-clamp-2 text-xs leading-snug break-words">{x.specialization}</span>}
                    {selected.length > 0 && count !== undefined && (
                      <span className={cx('tpl-label tpl-pill mt-auto px-2 py-0.5', count > 0 && 'tpl-chip tpl-label-primary')} data-testid={`spcount-${x.id ?? 'any'}`}>
                        {count > 0 ? `${count} ${t('windows')}` : t('noWindows')}
                      </span>
                    )}
                    {doesN !== null && doesN < selected.length && <span className="tpl-muted text-xs">{t('doesServices')} {doesN}/{selected.length}</span>}
                  </button>
                );
              })}
            </Ribbon>
          </section>
        )}

        {/* 3. Дата и время */}
        <section aria-labelledby="sec-time">
          <h2 id="sec-time" className="mb-4 text-lg font-semibold">{t('secTime')}</h2>
          <div className="mb-5">
            <Ribbon contentKey={dates.join()} prevLabel={t('scrollPrev')} nextLabel={t('scrollNext')} hint role="listbox" label="date" className="pt-1 pb-2">
              {dates.map((d, i) => {
                const p = dayParts(d, lang);
                const active = d === date;
                const c = selected.length ? dayCount(d) : undefined;
                return (
                  <button
                    key={d}
                    type="button"
                    onClick={() => pickDate(d)}
                    aria-selected={active}
                    data-testid={`date-${d}`}
                    className={cx('tpl-option tpl-date relative flex h-18 w-14 shrink-0 flex-col items-center justify-center gap-0.5 px-1', i === 0 && 'is-today', c === 0 && !active && 'opacity-55')}
                  >
                    <span className="tpl-label">{p.weekday}</span>
                    <span className="text-xl leading-none font-semibold tabular-nums">{p.day}</span>
                    <span className="text-xs leading-none">{p.month}</span>
                    {c !== undefined && (
                      <span
                        className={cx('mt-1 size-1.5 rounded-full', c > 0 ? (active ? 'bg-current' : 'tpl-dot') : 'tpl-border-strong border')}
                        aria-label={c > 0 ? `${c} ${t('windows')}` : t('notWorking')}
                      />
                    )}
                  </button>
                );
              })}
            </Ribbon>
          </div>

          {!selected.length ? (
            <p className="tpl-soft tpl-r px-4 py-6 text-center text-sm" data-testid="pick-service-first">{t('pickServiceFirst')}</p>
          ) : error ? (
            <p className="tpl-alert px-4 py-3 text-sm" role="alert">{error}</p>
          ) : !overview || overview.date !== date ? (
            <div className="grid grid-cols-4 gap-2 sm:grid-cols-5 lg:grid-cols-6" role="status" aria-label={t('loading')}>
              {Array.from({ length: 12 }, (_, i) => (
                <span key={i} className="tpl-skeleton block h-11" />
              ))}
            </div>
          ) : overview.slots.length === 0 ? (
            <div className="tpl-soft tpl-r flex flex-col items-center px-4 py-8 text-center">
              <span className="arch tpl-surface tpl-border-strong mb-3 grid h-16 w-14 place-items-center border" aria-hidden>
                <CalendarX className="tpl-muted size-6" strokeWidth={1.75} />
              </span>
              <p className="font-semibold">{t('dayFull')}</p>
              {nearest && (
                <button
                  type="button"
                  onClick={() => pickDate(nearest.date)}
                  className="tpl-btn-outline tpl-pill mt-4 inline-flex min-h-11 items-center gap-2 px-5 text-sm font-semibold transition-[background-color,border-color] duration-(--dur-1)"
                  data-testid="nearest-day"
                >
                  {t('nearestFree')}: {dayParts(nearest.date, lang).weekday}, {dayParts(nearest.date, lang).day} {dayParts(nearest.date, lang).month}
                  <ArrowRight className="size-4 shrink-0" strokeWidth={1.75} aria-hidden />
                </button>
              )}
            </div>
          ) : (
            <div className={cx('animate-appear space-y-4 transition-opacity duration-(--dur-2)', loading && 'opacity-60')} data-testid="slots">
              {slotGroups(overview.slots).map((g) => (
                <div key={g.key}>
                  {g.label && <p className="tpl-label mb-2">{g.label}</p>}
                  <div className="grid grid-cols-4 gap-2 sm:grid-cols-5 lg:grid-cols-6">
                    {g.list.map((s) => {
                      const active = slot?.startAt === s.startAt;
                      return (
                        <button key={s.startAt} type="button" onClick={() => onSlotChange(s)} disabled={loading} data-testid="slot" aria-pressed={active} className="tpl-slot px-1">
                          {timeOnly(s.startAt, tz)}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
          {onWaitlist && selected.length > 0 && (
            <button type="button" onClick={onWaitlist} className="tpl-link mt-5 block min-h-11 text-left text-sm sm:min-h-0" data-testid="waitlist-open">
              {t('waitlistJoin')}
            </button>
          )}
        </section>
      </div>

      {/* Итог: справа на компьютере — талон; снизу на телефоне — липкая панель */}
      <aside className="tpl-summary tpl-dock tpl-surface tpl-border sticky bottom-0 z-10 -mx-4 flex items-center gap-3 border-t px-4 pt-3 lg:top-6 lg:bottom-auto lg:mx-0 lg:block lg:p-0" data-testid="booking-summary">
        <div className="hidden lg:block lg:px-5 lg:pt-5">
          <p className="tpl-label mb-4">{t('yourBooking')}</p>
          <dl className="space-y-3 text-sm">
            <div>
              <dt className="tpl-label">{t('secServices')}</dt>
              <dd className="mt-0.5 font-semibold">{selected.length ? selected.map((sid) => <div key={sid}>{data.services.find((s) => s.id === sid)?.name}{seats > 1 ? ` × ${seats}` : ''}</div>) : notChosen}</dd>
            </div>
            {relevantSpecialists.length > 0 && (
              <div>
                <dt className="tpl-label">{t('secSpecialist')}</dt>
                <dd className="mt-0.5 font-semibold">{assigned || chosen?.name || <span className="tpl-muted font-normal italic">{t('autoSpecialist')}</span>}</dd>
              </div>
            )}
            <div>
              <dt className="tpl-label">{t('secTime')}</dt>
              <dd className="mt-0.5 font-semibold">{slot ? dateTime(slot.startAt, tz, lang) : notChosen}</dd>
            </div>
          </dl>
          <div className="tpl-tear mt-5" aria-hidden />
        </div>
        {/* телефон: время или «Выберите время» и сумма */}
        <div className="min-w-0 flex-1 lg:hidden">
          <p className={slot ? 'mono-time text-base' : 'tpl-muted text-sm'}>{slot ? timeOnly(slot.startAt, tz) : t('pickTime')}</p>
          <p className="text-sm">
            {quote && discount && <s className="tpl-muted mr-1.5">{money(quote.baseTotal)}</s>}
            <span className="tpl-price">{t('total')}: {money(quote?.totalPrice ?? 0)}</span>
          </p>
        </div>
        <div className="shrink-0 lg:px-5 lg:pt-4">
          <div className="hidden items-baseline justify-between gap-3 lg:flex">
            <span className="tpl-label">
              {t('total')}
              {quote ? ` · ${minutesLabel(quote.durationMinutes, lang)}` : ''}
            </span>
            <span className="text-right">
              {quote && discount && <s className="tpl-muted mr-2 text-sm">{money(quote.baseTotal)}</s>}
              <span className="tpl-price text-2xl">{money(quote?.totalPrice ?? 0)}</span>
            </span>
          </div>
          <p className={cx('tpl-muted mt-1 hidden text-xs lg:block', slot && 'invisible')}>{t('pickTime')}</p>
          <div className="lg:mt-3">{continueBtn}</div>
        </div>
      </aside>
    </div>
  );
}
