'use client';

import { ArrowRight, MapPin, PenLine, Phone, Star } from 'lucide-react';
import { DARK_BRANDS, SocialIcon } from './SocialIcon';
import Link from 'next/link';
import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from 'react';
import type { PublicPageData } from '@/lib/types';
import { pt } from '@/lib/i18n-public';
import { money, minutesLabel, weekdayName, formatPhone, shortDate } from '@/lib/format';
import { captureUtm, track } from '@/lib/analytics';
import { themeRoot } from '@/lib/theme';
import { apiPath } from '@/lib/api-path';
import { BrandMark } from '@/components/Brand';
import { MapBlock } from './MapBlock';

type Key = Parameters<typeof pt>[1];
type Lang = PublicPageData['locale'];

const cx = (...c: Array<string | false | null | undefined>) => c.filter(Boolean).join(' ');

/** Форма слова по числу: forms = «услуга|услуги|услуг» (ru); для kk и en — единственное/множественное. */
function plural(n: number, forms: string, lang: Lang): string {
  const [one, few, many] = forms.split('|') as [string, string?, string?];
  if (lang !== 'ru') return n === 1 ? one : (few ?? one);
  const m10 = n % 10;
  const m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return one;
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return few ?? one;
  return many ?? few ?? one;
}

const toMin = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  return (h ?? 0) * 60 + (m ?? 0);
};

/** Звёзды рейтинга: lucide Star, заливка цветом акцента темы; пустые — контур 35 %. */
function Stars({ value, size = 16 }: { value: number; size?: number }) {
  const full = Math.round(value);
  return (
    <span className="tpl-star inline-flex gap-0.5" role="img" aria-label={`${value} / 5`}>
      {Array.from({ length: 5 }, (_, i) => (
        <Star key={i} width={size} height={size} strokeWidth={1.75} fill={i < full ? 'currentColor' : 'none'} className={i < full ? '' : 'opacity-35'} aria-hidden />
      ))}
    </span>
  );
}

type Density = 'air' | 'main' | 'ref';

/** Секция страницы: три плотности (§3.3) — воздушная, основная, справочная. */
function Section({
  id,
  title,
  children,
  density = 'main',
  soft,
  count,
  num,
  center,
}: {
  id: string;
  title: string;
  children: ReactNode;
  density?: Density;
  soft?: boolean;
  count?: string;
  num?: string;
  center?: boolean;
}) {
  const pad = density === 'air' ? 'py-20 sm:py-28' : density === 'ref' ? 'py-10 sm:py-14' : 'py-14 sm:py-20';
  return (
    <section id={id} className={cx('scroll-mt-16 px-4', pad, soft && 'tpl-soft')}>
      <div className={cx('mx-auto max-w-6xl', center && 'tpl-titles-center')}>
        <div className={cx(density === 'ref' ? 'mb-5' : 'mb-8 sm:mb-10', center && 'text-center')}>
          {num && <p className="tpl-label mb-2">{num}</p>}
          <div className={cx('flex flex-wrap items-baseline gap-x-3 gap-y-1', center && 'justify-center')}>
            <h2 className={cx('tpl-heading tpl-section-title', density === 'ref' ? 'text-xl' : 'text-3xl sm:text-4xl')}>{title}</h2>
            {count && <span className="tpl-label tpl-count">{count}</span>}
          </div>
        </div>
        {children}
      </div>
    </section>
  );
}

/** Состояние «сейчас» по часовому поясу филиала — считается только в браузере (без рассинхрона SSR). */
interface Now {
  wd: number; // 1..7, пн = 1
  min: number; // минуты от полуночи
}

function nowIn(timezone: string): Now {
  const parts = new Intl.DateTimeFormat('en-US', { weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: timezone }).formatToParts(new Date());
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? '';
  const wd = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].indexOf(get('weekday')) + 1;
  return { wd, min: Number(get('hour')) * 60 + Number(get('minute')) };
}

/** Быстрый блок «Сегодня» (§6.3): часы сегодня с мини-линейкой, адрес, цены, связь. */
function QuickBlock({ data, now, vertical, hasMap }: { data: PublicPageData; now: Now | null; vertical?: boolean; hasMap: boolean }) {
  const lang = data.locale;
  const t = (k: Key) => pt(lang, k);
  const bookable = data.services.filter((s) => s.onlineBooking);
  const minPrice = bookable.length ? Math.min(...bookable.map((s) => s.price)) : null;

  let status: ReactNode = <span className="tpl-skeleton block h-5 w-36" aria-hidden />;
  let ruler: ReactNode = <span className="tpl-skeleton mt-3 block h-3 w-full" aria-hidden />;
  if (now) {
    const today = data.schedule.find((d) => d.weekday === now.wd)?.intervals ?? [];
    const tomorrow = data.schedule.find((d) => d.weekday === (now.wd % 7) + 1)?.intervals ?? [];
    const current = today.find((i) => toMin(i.start) <= now.min && now.min < toMin(i.end));
    const later = today.find((i) => toMin(i.start) > now.min);
    const open = !!current;
    const text = current
      ? t('openUntil').replace('{t}', current.end)
      : later
        ? t('opensAt').replace('{t}', later.start)
        : !today.length
          ? t('dayOffToday')
          : tomorrow.length
            ? t('opensTomorrow').replace('{t}', tomorrow[0]!.start)
            : t('closedNow');
    status = (
      <span className="flex items-center gap-2">
        <span className={cx('size-2 shrink-0 rounded-full', open ? 'tpl-open-dot' : 'border tpl-border')} aria-hidden />
        {text}
      </span>
    );
    if (today.length) {
      const start = Math.min(...today.map((i) => toMin(i.start)));
      const end = Math.max(...today.map((i) => toMin(i.end)));
      const span = Math.max(60, end - start);
      const pos = (now.min - start) / span;
      ruler = (
        <span className="mt-3 block" aria-hidden>
          <span className="tpl-muted ruler relative block h-3" style={{ '--hours': Math.max(1, Math.round(span / 60)) } as CSSProperties}>
            {pos >= 0 && pos <= 1 && (
              <span
                className="absolute bottom-0 size-2 -translate-x-1/2 translate-y-1/2 rounded-full"
                style={{ left: `${pos * 100}%`, background: 'var(--tpl-accent)', boxShadow: '0 0 0 2px var(--tpl-surface)' }}
              />
            )}
          </span>
          <span className="tpl-label mt-1.5 flex justify-between tabular-nums">
            <span>{today[0]!.start}</span>
            <span>{today[today.length - 1]!.end}</span>
          </span>
        </span>
      );
    } else ruler = null;
  }

  const cells: Array<{ key: string; label: string; body: ReactNode }> = [
    { key: 'today', label: t('today'), body: <>{status}{ruler}</> },
  ];
  if (data.branch.address)
    cells.push({
      key: 'address',
      label: t('address'),
      body: (
        <>
          <span className="line-clamp-2">{data.branch.address}</span>
          {hasMap && <a href="#map" className="tpl-link mt-1 inline-block text-sm font-normal">{t('map')}</a>}
        </>
      ),
    });
  if (minPrice !== null) cells.push({ key: 'prices', label: t('prices'), body: <span className="tpl-price">{t('priceFrom').replace('{p}', money(minPrice))}</span> });
  cells.push({
    key: 'contact',
    label: t('contact'),
    body: data.branch.phone ? (
      <a href={`tel:${data.branch.phone}`} className="tpl-link whitespace-nowrap">{formatPhone(data.branch.phone)}</a>
    ) : (
      <span>
        {bookable.length} {plural(bookable.length, t('svcForms'), lang)}
        {data.specialists.length > 0 && ` · ${data.specialists.length} ${plural(data.specialists.length, t('masterForms'), lang)}`}
      </span>
    ),
  });
  const odd = cells.length % 2 === 1;

  return (
    <div
      className={cx('tpl-card grid gap-px overflow-hidden text-left', vertical ? 'grid-cols-1' : cx('grid-cols-2', MD_COLS[cells.length]))}
      style={{ background: 'var(--tpl-line)' }}
      data-testid="quick-block"
    >
      {cells.map((c, i) => (
        <div key={c.key} className={cx('tpl-surface min-w-0 p-4 sm:p-5', !vertical && odd && i === 0 && 'col-span-2 md:col-span-1')}>
          <p className="tpl-label mb-1.5">{c.label}</p>
          <div className="text-base font-semibold">{c.body}</div>
        </div>
      ))}
    </div>
  );
}

const MD_COLS: Record<number, string> = { 1: 'md:grid-cols-1', 2: 'md:grid-cols-2', 3: 'md:grid-cols-3', 4: 'md:grid-cols-4' };
const REF_SECTIONS = new Set(['schedule', 'contacts', 'map', 'socials']);

/** Сетка мастеров по их числу (5 = «пять и больше»): колонок не больше, чем карточек. */
const SPEC_GRID: Record<number, string> = {
  1: 'max-w-md',
  2: 'grid-cols-2',
  3: 'grid-cols-2 sm:grid-cols-3',
  4: 'grid-cols-2 lg:grid-cols-4',
  5: 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-4',
};

/**
 * Галерея по числу фото: 1 — широкий кадр, 2 — пара 4:3, 4 — строка из четырёх; иначе 2/3 колонки, а первый кадр
 * растягивается на две, если иначе в последнем ряду осталась бы пустая ячейка (на мобиле — при нечётном числе).
 */
function galleryLayout(n: number): { grid: string; first: string; rest: string } {
  if (n === 1) return { grid: 'grid-cols-1', first: 'aspect-[3/2] sm:aspect-[21/9]', rest: '' };
  if (n === 2) return { grid: 'grid-cols-2', first: 'aspect-[4/3]', rest: 'aspect-[4/3]' };
  if (n === 4) return { grid: 'grid-cols-2 lg:grid-cols-4', first: 'aspect-square', rest: 'aspect-square' };
  const mobile = n % 2 === 1 ? 'col-span-2 aspect-[2/1]' : 'aspect-square';
  const desktop = n % 3 === 2 ? 'sm:col-span-2 sm:aspect-[2/1]' : 'sm:col-span-1 sm:aspect-square';
  return { grid: 'grid-cols-2 sm:grid-cols-3', first: cx(mobile, desktop), rest: 'aspect-square' };
}

/** Публичная страница филиала (§13) в выбранной теме (макет + стиль + цветовая схема). */
export function PublicPageView({ data, preview = false, device }: { data: PublicPageData; preview?: boolean; device?: 'mobile' | 'desktop' }) {
  const lang = data.locale;
  const t = (k: Key) => pt(lang, k);
  const { style, className, theme } = themeRoot(data.template);
  const layout = data.template.layout;
  const bookingOpen = data.availability.bookingEnabled && data.availability.mode === 'open';
  const bookHref = `/${lang}/b/${data.slug}/book`;
  const pos = data.template.bookingButtonPosition;
  const centered = theme.hero === 'centered' || layout === 'luxe';
  const centerTitles = layout === 'classic' || layout === 'luxe';
  const [canEdit, setCanEdit] = useState<{ canEdit: boolean; organizationId?: string; branchId?: string } | null>(null);
  // День недели и время по часовому поясу филиала — только в браузере, чтобы разметка сервера и клиента совпадала.
  const [now, setNow] = useState<Now | null>(null);
  const todayWd = now?.wd ?? null;
  // Плавающая кнопка записи появляется, когда кнопка в hero ушла из вида.
  const heroBtnRef = useRef<HTMLAnchorElement>(null);
  const [showFloat, setShowFloat] = useState(false);

  useEffect(() => {
    setNow(nowIn(data.branch.timezone));
    const id = setInterval(() => setNow(nowIn(data.branch.timezone)), 60_000);
    if (preview) return () => clearInterval(id);
    const utm = captureUtm(new URLSearchParams(location.search));
    track(data.slug, 'page_view', { utm });
    fetch(`/api/v1${apiPath`/public/pages/${data.slug}/can-edit`}`, { credentials: 'same-origin' })
      .then((r) => r.json())
      .then(setCanEdit)
      .catch(() => undefined);
    return () => clearInterval(id);
  }, [data.slug, data.branch.timezone, preview]);

  useEffect(() => {
    if (!bookingOpen || pos !== 'floating') return;
    const el = heroBtnRef.current;
    if (!el) {
      setShowFloat(true);
      return;
    }
    const io = new IntersectionObserver((e) => setShowFloat(!e.some((x) => x.isIntersecting)));
    io.observe(el);
    return () => io.disconnect();
  }, [bookingOpen, pos]);

  const onBookClick = () => {
    if (!preview) track(data.slug, 'booking_click');
  };

  /** Кнопка записи. Текст «Записаться онлайн» всегда первый, стрелка — после (e2e). Функция, а не компонент: ссылка не пересоздаётся. */
  const bookButton = (kind: 'big' | 'small' | 'bar', ref?: RefObject<HTMLAnchorElement | null>) =>
    bookingOpen ? (
      <Link
        ref={ref}
        href={preview ? '#' : bookHref}
        onClick={onBookClick}
        className={cx(
          'tpl-btn tpl-pill inline-flex items-center justify-center gap-2 font-semibold whitespace-nowrap',
          kind === 'big' && 'h-14 px-7 text-base',
          kind === 'small' && 'h-9 px-4 text-sm',
          kind === 'bar' && 'h-12 w-full px-6 text-base md:w-auto',
        )}
        data-testid="book-button"
      >
        {t('book')}
        <ArrowRight className={cx('shrink-0', kind === 'small' ? 'size-4' : 'size-5')} strokeWidth={2} aria-hidden />
      </Link>
    ) : null;

  const byCategory = useMemo(() => {
    const groups = new Map<string, typeof data.services>();
    for (const s of data.services) {
      const k = s.category?.name ?? '';
      groups.set(k, [...(groups.get(k) ?? []), s]);
    }
    return [...groups.entries()];
  }, [data.services]);

  // Одинаковые места (ПК 1…6 с одним описанием и фото) показываются одной карточкой «ПК · 6 мест».
  const resourceGroups = useMemo(() => {
    const groups = new Map<string, { r: (typeof data.resources)[number]; count: number; name: string }>();
    for (const r of data.resources ?? []) {
      const key = [r.type, r.description ?? '', r.photo?.medium ?? '', [...r.serviceIds].sort().join(',')].join('|');
      const g = groups.get(key);
      if (g) g.count++;
      else groups.set(key, { r, count: 1, name: r.name });
    }
    return [...groups.values()].map((g) => ({ ...g, name: g.count > 1 ? g.name.replace(/\s*№?\d+$/, '') : g.name }));
  }, [data.resources]);

  const order = data.template.sectionOrder;
  const has = (s: string) => order.includes(s);
  const hasMap = has('map') && !!data.branch.map;
  const nav = (
    [
      ['services', 'services'],
      ['resources', 'resourcesTitle'],
      ['specialists', 'specialists'],
      ['reviews', 'reviews'],
      ['contacts', 'contacts'],
    ] as Array<[string, Key]>
  ).filter(([s]) => has(s) && (s !== 'resources' || !!data.resources?.length) && (s !== 'specialists' || data.specialists.length > 0));

  const cover = data.content.cover;
  const shortAbout = !!data.content.about && data.content.about.length <= 240 && !data.content.about.includes('\n');
  const galleryGrid = galleryLayout(data.content.gallery.length);
  const quick =<QuickBlock data={data} now={now} hasMap={hasMap} />;

  const heroInfo = (light: boolean) => (
    <>
      {data.content.logo && <img src={data.content.logo.thumb} alt="" className={cx('tpl-r mb-6 size-16 object-cover', centered && 'mx-auto')} />}
      <h1 className={cx('tpl-heading leading-[1.05]', theme.hero === 'minimal' ? 'text-5xl sm:text-7xl' : 'text-4xl sm:text-6xl')}>{data.content.title}</h1>
      {data.content.tagline && <p className={cx('mt-4 max-w-2xl text-lg sm:text-xl', light ? 'text-white/85' : 'tpl-muted', centered && 'mx-auto')}>{data.content.tagline}</p>}
      <div className={cx('mt-5 flex flex-wrap gap-2 text-sm', centered && 'justify-center')}>
        {data.branch.address && (
          <span className={cx('tpl-pill inline-flex items-center gap-1.5 px-3 py-1', light ? 'border border-white/20 bg-black/40 text-white' : 'tpl-chip')}>
            <MapPin className="size-3.5 shrink-0" strokeWidth={1.75} aria-hidden />
            {data.branch.address}
          </span>
        )}
        {data.reviews.average !== null && (
          <span className={cx('tpl-pill inline-flex items-center gap-1.5 px-3 py-1', light ? 'border border-white/20 bg-black/40 text-white' : 'tpl-chip')}>
            <Star className="size-3.5 shrink-0" strokeWidth={1.75} fill="currentColor" aria-hidden />
            {data.reviews.average} · {data.reviews.count} {t('reviews').toLowerCase()}
          </span>
        )}
      </div>
      <div className={cx('mt-8 flex flex-wrap items-center gap-3', centered && 'justify-center')}>
        {bookButton('big', heroBtnRef)}
        {has('services') && (
          <a
            href="#services"
            className={cx(
              'tpl-pill inline-flex h-14 items-center px-6 text-base font-semibold transition-[background-color,border-color] duration-(--dur-1)',
              light ? 'border-2 border-white/50 text-white hover:bg-white/10' : 'tpl-btn-outline',
            )}
          >
            {t('seePrices')}
          </a>
        )}
      </div>
    </>
  );

  const hero = (): ReactNode => {
    if (theme.hero === 'cover') {
      return (
        <div key="hero">
          <header className="relative isolate overflow-hidden">
            {cover ? (
              <img src={cover.large ?? cover.medium} alt="" className="absolute inset-0 -z-10 h-full w-full object-cover" />
            ) : (
              <div className="absolute inset-0 -z-10" style={{ background: 'color-mix(in srgb, var(--tpl-primary) 80%, black)' }} />
            )}
            <div className="absolute inset-0 -z-10 bg-gradient-to-t from-black/80 via-black/40 to-black/10" />
            <div className={cx('mx-auto flex min-h-[min(64vh,680px)] max-w-6xl flex-col justify-end px-4 pt-24 pb-14 text-white md:pb-20', centered && 'items-center text-center')}>
              {heroInfo(true)}
            </div>
          </header>
          <div className="relative z-10 px-4 pt-6 md:-mt-10 md:pt-0">
            <div className="mx-auto max-w-6xl">{quick}</div>
          </div>
        </div>
      );
    }
    if (theme.hero === 'split') {
      return (
        <div key="hero">
          <header className="overflow-x-clip px-4 pt-14 pb-10 sm:pt-20 sm:pb-14">
            <div className="mx-auto grid max-w-6xl items-center gap-10 md:grid-cols-[1.1fr_1fr]">
              <div>{heroInfo(false)}</div>
              {cover && (
                <div className="tpl-offset-plate mr-4 mb-4">
                  <img src={cover.medium} alt="" className="tpl-r aspect-[4/3] w-full object-cover" />
                </div>
              )}
            </div>
          </header>
          <div className="px-4">
            <div className="mx-auto max-w-6xl">{quick}</div>
          </div>
        </div>
      );
    }
    if (theme.hero === 'centered') {
      return (
        <header
          key="hero"
          className="px-4 py-20 text-center sm:py-28"
          style={cover ? { backgroundImage: `linear-gradient(color-mix(in srgb, var(--tpl-bg) 84%, transparent), var(--tpl-bg)), url(${cover.large ?? cover.medium})`, backgroundSize: 'cover', backgroundPosition: 'center' } : undefined}
        >
          <div className="mx-auto max-w-4xl">{heroInfo(false)}</div>
          <div className="mx-auto mt-12 max-w-5xl">{quick}</div>
        </header>
      );
    }
    return (
      <header key="hero" className="px-4 pt-14 pb-8 sm:pt-20">
        <div className="mx-auto grid max-w-6xl items-end gap-10 md:grid-cols-[1fr_18rem]">
          <div>{heroInfo(false)}</div>
          <QuickBlock data={data} now={now} hasMap={hasMap} vertical />
        </div>
      </header>
    );
  };

  /* — Справочные блоки: часы, контакты, карта, соцсети. Внутри полосы «Как нас найти» — колонки с прежними id. — */
  const refTitle = (title: string, inBand: boolean) =>
    inBand ? <h3 className="tpl-heading mb-4 text-xl">{title}</h3> : null;

  const refBody: Record<string, (inBand: boolean) => ReactNode> = {
    schedule: (inBand) => (
      <>
        {refTitle(t('schedule'), inBand)}
        <ul className={cx('tpl-card max-w-lg p-1.5 text-sm', centerTitles && !inBand && 'mx-auto')}>
          {data.schedule.map((d) => {
            const today = d.weekday === todayWd;
            return (
              <li key={d.weekday} className={cx('flex items-center justify-between gap-4 px-3 py-2.5', today && 'tpl-soft tpl-r-sm font-semibold')}>
                <span className="flex items-center gap-2">
                  {weekdayName(d.weekday, lang)}
                  {today && <span className="tpl-label">{t('today')}</span>}
                </span>
                <span className={cx('tabular-nums', !d.intervals.length && 'tpl-muted')}>{d.intervals.length ? d.intervals.map((i) => `${i.start}–${i.end}`).join(', ') : t('dayOff')}</span>
              </li>
            );
          })}
        </ul>
      </>
    ),
    contacts: (inBand) => (
      <>
        {refTitle(t('contacts'), inBand)}
        <div className={cx('flex flex-col gap-3 text-base', centerTitles && !inBand && 'items-center')}>
          {data.branch.address && (
            <p className="flex items-start gap-2.5">
              <MapPin className="tpl-primary mt-0.5 size-5 shrink-0" strokeWidth={1.75} aria-hidden />
              {data.branch.address}
            </p>
          )}
          {data.branch.phone && (
            <a className="flex items-center gap-2.5 font-semibold" href={`tel:${data.branch.phone}`}>
              <Phone className="tpl-primary size-5 shrink-0" strokeWidth={1.75} aria-hidden />
              <span className="tpl-link whitespace-nowrap">{formatPhone(data.branch.phone)}</span>
            </a>
          )}
        </div>
      </>
    ),
    map: (inBand) =>
      data.branch.map ? (
        <>
          {refTitle(t('map'), inBand)}
          <MapBlock map={data.branch.map} label={t('openIn2gis')} routeLabel={t('route2gis')} title={data.branch.name} address={data.branch.address} />
        </>
      ) : null,
    socials: (inBand) =>
      data.content.socials.length ? (
        <>
          {refTitle(t('socials'), inBand)}
          <ul className={cx('flex flex-wrap gap-2', centerTitles && !inBand && 'justify-center')}>
            {data.content.socials.map((s) => (
              <li key={s.url}>
                <a
                  href={s.url}
                  target="_blank"
                  rel="noopener noreferrer nofollow"
                  className="tpl-btn-outline tpl-pill inline-flex min-h-11 items-center gap-2 px-4 text-sm font-medium transition-[background-color,border-color] duration-(--dur-1)"
                >
                  <span className={DARK_BRANDS.has(s.platform) ? 'tpl-brand-dark' : ''}>
                    <SocialIcon platform={s.platform} />
                  </span>
                  {s.label}
                </a>
              </li>
            ))}
          </ul>
        </>
      ) : null,
  };
  const refTitles: Record<string, Key> = { schedule: 'schedule', contacts: 'contacts', map: 'map', socials: 'socials' };

  const sections: Record<string, (num?: string, density?: Density) => ReactNode> = {
    hero,
    about: (num, density = 'air') => {
      if (!data.content.about) return null;
      // В макетах с засечками первая фраза — курсивом шрифта темы.
      const m = theme.font === 'serif' ? /^(.+?[.!?…])(\s+[\s\S]*)?$/.exec(data.content.about) : null;
      // Короткий текст (пара строк) — крупной типографикой в основной плотности, а не две строки в воздушной полосе.
      const short = shortAbout;
      return (
        <Section key="about" id="about" title={t('about')} density={density} num={num} center={centerTitles}>
          <p
            className={cx(
              'whitespace-pre-line',
              short ? 'max-w-4xl text-2xl leading-snug font-medium text-balance sm:text-3xl' : 'max-w-3xl text-lg leading-relaxed sm:text-xl',
              centerTitles && 'mx-auto text-center',
            )}
          >
            {m ? (
              <>
                <em className="tpl-heading font-normal">{m[1]}</em>
                {m[2]}
              </>
            ) : (
              data.content.about
            )}
          </p>
        </Section>
      );
    },
    gallery: (num) =>
      data.content.gallery.length ? (
        <Section key="gallery" id="gallery" title={t('gallery')} num={num} center={centerTitles}>
          <div className={cx('tpl-gallery grid gap-3', galleryGrid.grid)}>
            {data.content.gallery.map((g, i) => (
              <img key={i} src={g.medium} alt="" loading="lazy" className={cx('tpl-r w-full object-cover', i === 0 ? galleryGrid.first : galleryGrid.rest)} />
            ))}
          </div>
        </Section>
      ) : null,
    services: (num) => {
      const rows = theme.cards === 'flat' || theme.cards === 'outline';
      const bookable = data.services.length;
      const chip = (s: (typeof data.services)[number]) =>
        bookingOpen && s.onlineBooking ? (
          <Link
            href={preview ? '#' : `${bookHref}?service=${s.id}`}
            onClick={onBookClick}
            className="tpl-chip tpl-pill inline-flex min-h-11 shrink-0 items-center px-4 text-xs font-semibold whitespace-nowrap sm:min-h-9"
            data-testid="book-service"
          >
            {t('bookThis')}
          </Link>
        ) : null;
      return (
        <Section key="services" id="services" title={t('services')} soft count={`${bookable} ${plural(bookable, t('svcForms'), lang)}`} num={num} center={centerTitles}>
          {byCategory.map(([cat, list]) => (
            <div key={cat} className="mb-10 last:mb-0">
              {cat && (
                <div className="mb-3 flex items-center gap-3">
                  <h3 className="tpl-label tpl-label-primary shrink-0">{cat}</h3>
                  <span className="tpl-border h-0 flex-1 border-t" aria-hidden />
                </div>
              )}
              {rows ? (
                <ul className={cx(theme.cards === 'outline' && 'tpl-card px-5 sm:px-6')}>
                  {list.map((s) => (
                    <li key={s.id} className="tpl-border flex gap-4 border-b py-4 last:border-b-0">
                      {s.photo && theme.cards !== 'flat' && <img src={s.photo.thumb} alt="" loading="lazy" className="tpl-r-sm size-14 flex-none object-cover" />}
                      <div className="min-w-0 flex-1">
                        <div className="flex items-baseline gap-2">
                          <span className="min-w-0 font-semibold">{s.name}</span>
                          <span className="tpl-leader" aria-hidden />
                          <span className="tpl-price tpl-price-tag shrink-0 text-lg">{money(s.price)}</span>
                        </div>
                        <div className="mt-1 flex items-start justify-between gap-4">
                          <div className="min-w-0">
                            <p className="tpl-label">{minutesLabel(s.durationMinutes, lang)}</p>
                            {s.description && <p className="tpl-muted mt-1 text-sm">{s.description}</p>}
                          </div>
                          {chip(s)}
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <ul className="grid gap-3 md:grid-cols-2">
                  {list.map((s, i) => (
                    <li key={s.id} className={cx('tpl-card flex items-start gap-4 p-5', list.length % 2 === 1 && i === list.length - 1 && 'md:col-span-2')}>
                      {s.photo && <img src={s.photo.thumb} alt="" loading="lazy" className="tpl-r-sm size-16 flex-none object-cover" />}
                      <div className="min-w-0 flex-1">
                        <div className="font-semibold">{s.name}</div>
                        <p className="tpl-label mt-1">{minutesLabel(s.durationMinutes, lang)}</p>
                        {s.description && <p className="tpl-muted mt-1.5 text-sm">{s.description}</p>}
                      </div>
                      <div className="flex flex-none flex-col items-end gap-2">
                        <div className="tpl-price tpl-price-tag text-lg">{money(s.price)}</div>
                        {chip(s)}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ))}
          {pos === 'after_services' && <div className="mt-10 text-center">{bookButton('big')}</div>}
        </Section>
      );
    },
    resources: (num) =>
      data.resources?.length ? (
        <Section key="resources" id="resources" title={t('resourcesTitle')} num={num} center={centerTitles}>
          <ul
            className={cx(
              'grid gap-5',
              resourceGroups.length === 1 ? 'max-w-xl' : resourceGroups.length === 2 || resourceGroups.length === 4 ? 'sm:grid-cols-2' : 'sm:grid-cols-2 lg:grid-cols-3',
              resourceGroups.length === 1 && centerTitles && 'mx-auto',
            )}
            data-testid="public-resources"
          >
            {resourceGroups.map(({ r, count, name }) => {
              const tariffs = data.services.filter((s) => r.serviceIds.includes(s.id));
              return (
                <li key={r.id} className="tpl-card overflow-hidden">
                  {r.photo && <img src={r.photo.medium} alt="" loading="lazy" className="aspect-[3/2] w-full object-cover" />}
                  <div className="p-5">
                    <div className="tpl-label">
                      {t(`rt_${r.type}` as Key)}
                      {count > 1 && ` · ${count} ${t('placesCount')}`}
                    </div>
                    <div className="tpl-heading mt-1.5 text-xl">{name}</div>
                    {r.description && <p className="tpl-muted mt-2 text-sm whitespace-pre-line">{r.description}</p>}
                    {tariffs.length > 0 && (
                      <ul className="tpl-border mt-4 space-y-2 border-t pt-3 text-sm">
                        {tariffs.map((s) => (
                          <li key={s.id} className="flex items-baseline gap-2">
                            <span className="min-w-0">{s.name}</span>
                            <span className="tpl-leader" aria-hidden />
                            <b className="tpl-price shrink-0">{money(s.price)}</b>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </Section>
      ) : null,
    specialists: (num) =>
      data.specialists.length ? (
        <Section
          key="specialists"
          id="specialists"
          title={t('specialists')}
          count={`${data.specialists.length} ${plural(data.specialists.length, t('masterForms'), lang)}`}
          num={num}
          center={centerTitles}
        >
          {/* Сетка по числу мастеров: 1 — горизонтальная карточка, 2–4 — столько же колонок, без пустых мест */}
          <ul className={cx('grid gap-4', SPEC_GRID[Math.min(data.specialists.length, 5)], centerTitles && 'mx-auto')}>
            {data.specialists.map((s, i) => {
              const count = data.specialists.length;
              const solo = count === 1;
              // Нечётный последний мастер на мобиле (2 колонки) — во всю ширину, горизонтально, без пустой ячейки рядом.
              const lastWide = count > 1 && count % 2 === 1 && i === count - 1;
              return (
                <li
                  key={s.id}
                  className={cx(
                    'tpl-card flex p-5',
                    solo
                      ? 'items-center gap-5 text-left sm:p-6'
                      : lastWide
                        ? 'col-span-2 items-center gap-5 text-left sm:col-span-1 sm:flex-col sm:gap-0 sm:text-center'
                        : 'flex-col items-center text-center',
                  )}
                >
                  <span className={cx('tpl-avatar tpl-avatar-tall size-24 flex-none overflow-hidden text-3xl', !solo && (lastWide ? 'sm:mb-3' : 'mb-3'))}>
                    {s.photo ? <img src={s.photo.medium} alt="" loading="lazy" className="h-full w-full object-cover" /> : <span className="tpl-heading">{s.name.slice(0, 1)}</span>}
                  </span>
                  <div className={cx('flex min-w-0 flex-col', solo ? 'items-start' : lastWide ? 'items-start sm:items-center' : 'items-center')}>
                    <div className="font-semibold">{s.name}</div>
                    {s.specialization && <div className="tpl-muted text-sm">{s.specialization}</div>}
                    {s.description && <p className="tpl-muted mt-2 line-clamp-3 text-xs">{s.description}</p>}
                    {data.availability.bookingEnabled && (
                      <Link
                        href={preview ? '#' : `${bookHref}?specialist=${s.id}`}
                        onClick={onBookClick}
                        className="tpl-chip tpl-pill mt-3 inline-flex min-h-11 items-center px-4 text-xs font-semibold whitespace-nowrap sm:min-h-9"
                        data-testid="book-specialist"
                      >
                        {t('bookThis')}
                      </Link>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </Section>
      ) : null,
    promotions: (num) =>
      data.promotions.length ? (
        <Section key="promotions" id="promotions" title={t('promotions')} num={num} center={centerTitles}>
          {/* Одна акция — широкий «купон» в строку (скидка · условия · промокод), несколько — сетка по числу */}
          <ul className={cx('grid gap-4', data.promotions.length > 1 && 'sm:grid-cols-2', data.promotions.length > 2 && data.promotions.length !== 4 && 'lg:grid-cols-3')}>
            {data.promotions.map((p) => {
              const wide = data.promotions.length === 1;
              return (
                <li key={p.id} className={cx('tpl-card tpl-accent-bar p-5 sm:p-6', wide && 'sm:flex sm:items-center sm:gap-10 sm:px-8 sm:py-7')}>
                  <div className={cx('tpl-heading tpl-accent text-4xl whitespace-nowrap', wide && 'sm:shrink-0 sm:text-6xl')}>
                    −{p.discountType === 'percent' ? `${p.discountValue}%` : money(p.discountValue)}
                  </div>
                  <div className={cx(wide && 'sm:min-w-0 sm:flex-1')}>
                    <div className={cx('mt-2 font-semibold', wide && 'sm:mt-0 sm:text-lg')}>{p.name}</div>
                    {p.description && <p className="tpl-muted mt-1 text-sm">{p.description}</p>}
                  </div>
                  {(p.code || p.endsAt) && (
                    <div className={cx(wide && 'tpl-border sm:flex sm:shrink-0 sm:flex-col sm:justify-center sm:self-stretch sm:border-l sm:border-dashed sm:pl-8')}>
                      {p.code && (
                        <p className={cx('mt-4 flex flex-wrap items-center gap-2 text-sm', wide && 'sm:mt-0')}>
                          <span className="tpl-label">{t('promoCode')}</span>
                          <code className="tpl-dashed tpl-r-sm px-2.5 py-1 font-mono font-semibold tracking-wider">{p.code}</code>
                        </p>
                      )}
                      {p.endsAt && <p className="tpl-label mt-3">{t('until')} {shortDate(p.endsAt, lang)}</p>}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </Section>
      ) : null,
    reviews: (num, density = 'air') => (
      <Section key="reviews" id="reviews" title={t('reviews')} density={density} num={num} center={centerTitles}>
        {data.reviews.average !== null && (
          <div className={cx('mb-8 flex items-center gap-4', centerTitles && 'justify-center')}>
            <span className="tpl-heading text-6xl leading-none tabular-nums">{data.reviews.average}</span>
            <div>
              <Stars value={data.reviews.average} size={18} />
              <div className="tpl-label mt-1">{data.reviews.count} {t('reviews').toLowerCase()}</div>
            </div>
          </div>
        )}
        {data.reviews.items.length === 0 ? (
          // Пусто — одна строка справочной плотности: пустой контур звезды и пояснение (без воздушной полосы).
          <p className={cx('tpl-muted flex items-center gap-3 text-base', centerTitles && 'justify-center')}>
            <span className="tpl-border tpl-pill grid size-10 flex-none place-items-center border border-dashed" aria-hidden>
              <Star className="size-4" strokeWidth={1.75} />
            </span>
            {t('noReviews')}
          </p>
        ) : (
          <ul className={cx('grid gap-4', data.reviews.items.length > 1 ? 'md:grid-cols-2' : 'max-w-3xl', data.reviews.items.length === 1 && centerTitles && 'mx-auto')}>
            {data.reviews.items.map((r) => (
              <li key={r.id} className="tpl-card p-5 sm:p-6">
                <Stars value={r.rating} />
                {r.text && <p className="mt-3 text-base">{r.text}</p>}
                <p className="tpl-label mt-4">{r.authorName} · {shortDate(r.createdAt, lang)}</p>
                {r.reply && <p className="tpl-muted tpl-border mt-3 border-l-2 pl-3 text-sm">{r.reply}</p>}
              </li>
            ))}
          </ul>
        )}
      </Section>
    ),
  };

  // Блоки страницы по sectionOrder: справочные секции, идущие подряд, собираются в полосу «Как нас найти».
  const presence: Record<string, boolean> = {
    hero: true,
    about: !!data.content.about,
    gallery: data.content.gallery.length > 0,
    services: true,
    resources: !!data.resources?.length,
    specialists: data.specialists.length > 0,
    promotions: data.promotions.length > 0,
    reviews: true,
    schedule: true,
    contacts: true,
    map: !!data.branch.map,
    socials: data.content.socials.length > 0,
  };
  const present = (s: string) => presence[s] ?? false;
  type Block = { kind: 'one'; id: string } | { kind: 'band'; ids: string[] };
  const blocks: Block[] = [];
  for (const s of order) {
    if (!present(s)) continue;
    const last = blocks[blocks.length - 1];
    if (REF_SECTIONS.has(s) && last?.kind === 'band') last.ids.push(s);
    else if (REF_SECTIONS.has(s)) blocks.push({ kind: 'band', ids: [s] });
    else blocks.push({ kind: 'one', id: s });
  }
  let n = 0;
  const numFor = () => (layout === 'minimal' ? String(++n).padStart(2, '0') : undefined);

  // Плотность по содержимому: «о нас» и отзывы воздушные, только когда им есть что заполнить; короткое «о нас» —
  // основная (крупный текст), пустые отзывы — справочная строка. Две «воздушные» подряд не ставим: вторая — основная.
  const natural = (id: string): Density =>
    id === 'about' ? (shortAbout ? 'main' : 'air') : id === 'reviews' ? (data.reviews.items.length ? 'air' : 'ref') : 'main';
  const renderBlock = (b: Block, i: number): ReactNode => {
    if (b.kind === 'one') {
      if (b.id === 'hero') return hero();
      const prev = blocks[i - 1];
      const own = natural(b.id);
      const density: Density = own === 'air' && prev?.kind === 'one' && natural(prev.id) === 'air' ? 'main' : own;
      return sections[b.id]?.(numFor(), density);
    }
    if (b.ids.length === 1) {
      const id = b.ids[0]!;
      return (
        <Section key={id} id={id} title={t(refTitles[id]!)} density="ref" num={numFor()} center={centerTitles}>
          {refBody[id]!(false)}
        </Section>
      );
    }
    // Полоса «Как нас найти»: слева часы, контакты, соцсети; справа карта.
    const withMap = b.ids.includes('map');
    const left = b.ids.filter((id) => id !== 'map');
    const num = numFor();
    return (
      <section key={`band-${b.ids.join('-')}`} className="tpl-soft px-4 py-10 sm:py-14">
        <div className={cx('mx-auto max-w-6xl', centerTitles && 'tpl-titles-center')}>
          <div className={cx('mb-8', centerTitles && 'text-center')}>
            {num && <p className="tpl-label mb-2">{num}</p>}
            <h2 className="tpl-heading tpl-section-title text-2xl sm:text-3xl">{t('findUs')}</h2>
          </div>
          <div className={cx('grid gap-10', withMap ? 'md:grid-cols-[1fr_1.4fr]' : 'md:grid-cols-2')}>
            <div className="min-w-0 space-y-10">
              {left.map((id) => (
                <div key={id} id={id} className="scroll-mt-16">
                  {refBody[id]!(true)}
                </div>
              ))}
            </div>
            {withMap && (
              <div id="map" className="min-w-0 scroll-mt-16">
                {refBody.map!(true)}
              </div>
            )}
          </div>
        </div>
      </section>
    );
  };

  const floating = bookingOpen && (pos === 'floating' || pos === 'bottom');

  return (
    <div className={cx(className, preview && 'tpl-static', 'min-h-screen', device === 'mobile' && 'mx-auto max-w-[390px] border-x tpl-border')} style={style} lang={lang}>
      <div className="tpl-header sticky top-0 z-30">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-3 px-4">
          <a href="#top" className="flex min-w-0 items-center gap-2">
            {data.content.logo && <img src={data.content.logo.thumb} alt="" className="tpl-r-sm size-8 flex-none object-cover" />}
            <span className="tpl-heading truncate text-sm sm:text-base">{data.branch.name}</span>
          </a>
          <nav className="hidden items-center gap-6 text-sm md:flex" aria-label="sections">
            {nav.map(([id, label]) => (
              <a key={id} href={`#${id}`} className="tpl-navlink">
                {t(label)}
              </a>
            ))}
          </nav>
          <div className="flex shrink-0 items-center gap-2">
            <nav aria-label="language" className="tpl-border tpl-pill flex border p-0.5">
              {data.availableLocales.map((l) => (
                <Link
                  key={l}
                  href={preview ? '#' : `/${l}/b/${data.slug}`}
                  aria-current={l === lang ? 'true' : undefined}
                  className={cx('tpl-label tpl-pill inline-flex h-8 min-w-9 items-center justify-center px-2', l === lang && 'tpl-btn')}
                >
                  {l}
                </Link>
              ))}
            </nav>
            {pos === 'header' && bookButton('small')}
          </div>
        </div>
      </div>
      <span id="top" />

      {preview && <div className="bg-saffron-tint px-4 py-1.5 text-center text-xs text-ink">Предпросмотр черновика — посетители видят опубликованную версию</div>}
      {canEdit?.canEdit && (
        <div className="fixed top-16 left-3 z-40">
          <Link
            href={`/dashboard/${canEdit.organizationId}/branches/${canEdit.branchId}/page-editor`}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-ink px-3 text-xs font-medium text-evening-text shadow-lg transition-colors duration-(--dur-1) hover:bg-evening-3"
          >
            <PenLine className="size-3.5" strokeWidth={1.75} aria-hidden />
            {t('editPage')}
          </Link>
        </div>
      )}
      {(data.autoTranslated || data.missingTranslation) && (
        <div className="tpl-soft px-4 py-2 text-center text-xs" role="note">
          {data.autoTranslated ? t('autoTranslated') : t('missingTranslation')}
        </div>
      )}
      {data.availability.mode === 'closed_notice' && (
        <div className="px-4 pt-6">
          <div className="tpl-card tpl-accent-bar mx-auto max-w-5xl p-5 text-center sm:p-6" data-testid="closed-notice">
            <h2 className="tpl-heading text-xl">{t('closedTitle')}</h2>
            <p className="tpl-muted mt-2">{data.content.closedMessage ?? t('closedText')}</p>
            {data.branch.phone && <a className="tpl-link mt-2 inline-block font-semibold" href={`tel:${data.branch.phone}`}>{formatPhone(data.branch.phone)}</a>}
          </div>
        </div>
      )}

      <main>{blocks.map(renderBlock)}</main>

      {/* Запас под плавающую кнопку — внутри подвала (а не пустой полосой перед ним): на мобиле полоса во всю ширину,
          на десктопе таблетка «floating» справа не перекрывает центрированный подвал, запас нужен только для «bottom». */}
      <footer className={cx('tpl-muted tpl-border border-t px-4 pt-8 text-center text-xs', !floating ? 'pb-10' : pos === 'bottom' ? 'pb-28' : 'pb-28 md:pb-10')}>
        <div className="font-medium">{data.branch.organizationName}</div>
        <Link href="/" className="mt-2 inline-flex items-center gap-1.5 opacity-80 transition-opacity duration-(--dur-1) hover:opacity-100">
          <BrandMark size={16} tone="mono" />
          {t('poweredBy')}
        </Link>
      </footer>

      {floating && (
        <div
          className={cx(
            'tpl-float-bar fixed inset-x-0 bottom-0 z-40 transition-[opacity,transform,visibility] duration-(--dur-3) ease-out',
            pos === 'floating' && 'is-floating md:inset-x-auto md:right-6 md:bottom-6',
            pos === 'floating' && !showFloat && 'pointer-events-none invisible translate-y-4 opacity-0',
          )}
        >
          <div className={cx(pos === 'bottom' && 'mx-auto flex max-w-5xl justify-center')}>{bookButton('bar')}</div>
        </div>
      )}
    </div>
  );
}
