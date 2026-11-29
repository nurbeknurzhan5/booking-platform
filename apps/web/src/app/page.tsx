import Link from 'next/link';
import type { CSSProperties } from 'react';
import {
  ArrowRight, BarChart3, CalendarCheck2, CalendarDays, Hourglass, MessageCircle, RefreshCcw, ShieldCheck,
  type LucideIcon,
} from 'lucide-react';
import { BrandMark, Wordmark } from '@/components/Brand';
import { ARROW_NUDGE, BrowserFrame, linkButton } from '@/components/Marketing';
import { RevealOnScroll } from '@/components/RevealOnScroll';

/*
 * Лендинг «Окошко» (бриф §7.1). Функции рассказаны как «один день» на линейке времени, шаги — деления шкалы.
 * Названия и описания функций — прежние (факты не меняются); время и ситуации в «дне» — иллюстрация.
 */

/** [время, ситуация, иконка, название функции, описание функции] */
const DAY: Array<[string, string, LucideIcon, string, string]> = [
  ['07:40', 'Клиент записался, пока вы спали', CalendarCheck2, 'Онлайн-запись 24/7', 'Клиент выбирает услугу, мастера или место и время, подтверждает номер кодом. Двойная запись на одно время невозможна.'],
  ['10:15', 'Клиент перенёс визит сам, без звонка', RefreshCcw, 'Перенос и отмена', 'Клиент сам переносит или отменяет запись по ссылке из сообщения или в личном кабинете — в пределах ваших правил.'],
  ['12:30', 'Кто-то отменил — освободившееся время уже предложено очереди', Hourglass, 'Лист ожидания', 'Когда кто-то отменяет запись, освободившееся время автоматически предлагается клиентам из очереди.'],
  ['18:00', 'Клиентам на завтра ушли напоминания', MessageCircle, 'Уведомления в WhatsApp', 'Подтверждения, напоминания, переносы и запросы отзывов через официальный WhatsApp Business Platform.'],
  ['20:00', 'Видно, кто работает завтра', CalendarDays, 'График смен', 'Кто работает завтра и на месяц вперёд. Убираете мастера со смены — система сразу покажет его записи.'],
  ['Пн 09:00', 'Неделя в цифрах: записи, источники, популярные услуги', BarChart3, 'Статистика', 'Просмотры, записи, конверсия, источники трафика по UTM-меткам, популярные услуги и мастера.'],
];

const CATEGORIES = ['Салоны красоты', 'Барбершопы', 'Массаж', 'Косметология', 'Бани и сауны', 'Компьютерные клубы', 'Автомойки', 'Детейлинг', 'Автосервисы'];

/** [картинка, тема, описание, цвета схем из сида] */
const SHOWCASE: Array<[string, string, string, [string, string, string]]> = [
  ['/landing/salon-desktop.webp', 'Модерн', 'Салон красоты: услуги, мастера, акции и запись в два касания.', ['#4338ca', '#be185d', '#111827']],
  ['/landing/club-desktop.webp', 'Неон', 'Компьютерный клуб: залы, ПК и PlayStation с ценами за час.', ['#22d3ee', '#a3e635', '#f472b6']],
  ['/landing/sauna-desktop.webp', 'Тепло', 'Банный комплекс: сауна, баня и хаммам — бронь зала онлайн.', ['#b45309', '#7c2d12', '#3f6b4f']],
];

const STEPS: Array<[string, string]> = [
  ['Подключение', 'Администратор платформы создаёт вашу организацию, филиалы и доступ владельца.'],
  ['Настройка', 'Вы добавляете услуги, мастеров, залы или места, график смен и правила записи.'],
  ['Оформление', 'Выбираете тему в магазине оформлений, загружаете фото и публикуете страницу.'],
  ['Запись', 'Делитесь ссылкой в Instagram, WhatsApp и 2GIS — клиенты записываются сами.'],
];

/* Пример дня на линейке 10:00–21:00: занятые блоки (чернила) и два свободных «окошка» (шафран). Минуты от 10:00. */
const DAY_SPAN = 11 * 60;
const BUSY: Array<[number, number]> = [[0, 90], [120, 240], [345, 405], [510, 630]];
const FREE: Array<[number, number, string]> = [[270, 330, '14:30'], [420, 480, '17:00']];
const RULER_LABELS: Array<[number, string]> = [[0, '10:00'], [180, '13:00'], [360, '16:00'], [660, '21:00']];
const pct = (m: number) => `${(m / DAY_SPAN) * 100}%`;

/** Карточка «линейка дня» в ядре hero (декор, aria-hidden). */
function DayRulerCard({ className }: { className?: string }) {
  return (
    <div aria-hidden className={`rounded-xl border border-line bg-surface p-4 shadow-md ${className ?? ''}`}>
      <p className="mono-label text-ink-3">Суббота · Барбершоп · Пример</p>
      {/* Движение (globals.css hero-*): занятые блоки ложатся на шкалу по очереди, затем окошки зажигаются; один раз ≤ 900 мс */}
      <div className="relative mt-7 h-7">
        {BUSY.map(([a, b], i) => (
          <span key={a} className="hero-busy absolute inset-y-0 rounded-xs bg-ink" style={{ left: pct(a), width: pct(b - a), '--i': i } as CSSProperties} />
        ))}
        {FREE.map(([a, b, label], i) => (
          <span key={a} className="absolute inset-y-0" style={{ left: pct(a), width: pct(b - a) }}>
            {/* тёмное окно под светом: видно, пока окошко ещё не зажглось */}
            <span className="absolute inset-0 rounded-xs border border-line-strong bg-paper-2" />
            <span className="hero-window absolute inset-0 rounded-xs bg-saffron" style={{ '--i': i } as CSSProperties} />
            <span className="hero-window-label mono-time absolute bottom-full left-1/2 mb-1 -translate-x-1/2 text-xs text-ink" style={{ '--i': i } as CSSProperties}>{label}</span>
          </span>
        ))}
      </div>
      <div className="ruler mt-1.5 h-3 text-ink-3" style={{ '--hours': 11 } as CSSProperties} />
      <div className="relative mt-1.5 h-4">
        {RULER_LABELS.map(([m, label], i) => (
          <span
            key={m}
            className={`mono-label absolute top-0 text-ink-3 ${i === 0 ? '' : i === RULER_LABELS.length - 1 ? '-translate-x-full' : '-translate-x-1/2'}`}
            style={{ left: pct(m) }}
          >
            {label}
          </span>
        ))}
      </div>
    </div>
  );
}

/** Главная страница платформы. Публичной регистрации организаций нет (ТЗ §2.2): подключение — через администратора. */
export default function Home() {
  return (
    <main className="min-h-screen overflow-x-clip bg-paper text-ink">
      <RevealOnScroll />
      {/* 1. Шапка: липкая, сплошной фон, граница появляется при прокрутке */}
      <header className="scroll-edge sticky top-0 z-30 bg-paper/96">
        <div className="mx-auto flex max-w-site items-center justify-between gap-3 px-5 py-3 sm:px-8">
          <Link href="/" aria-label="Онлайн-запись" className="focus-ring -m-1 inline-flex min-h-11 items-center rounded-lg p-1">
            <BrandMark size={30} className="sm:hidden" />
            <Wordmark markSize={30} className="max-sm:hidden" />
          </Link>
          <nav className="flex items-center gap-1 sm:gap-2">
            <Link href="/ru/cabinet" className={linkButton('ghost', 'md', 'px-3 max-xs:hidden')}>Мои записи</Link>
            <Link href="/login" className={linkButton('ink', 'md', 'px-3 sm:px-4')}>Вход для бизнеса</Link>
          </nav>
        </div>
      </header>

      {/* 2. Hero: асимметрия 5/7, справа «ядро» — скриншот, телефон и линейка дня */}
      <section className="relative">
        <div aria-hidden className="dot-grid pointer-events-none absolute inset-y-0 left-0 w-full lg:w-3/5" />
        <div className="relative mx-auto grid max-w-site gap-x-12 px-5 pt-10 pb-20 sm:px-8 sm:pt-14 lg:grid-cols-12 lg:pt-16 lg:pb-32">
          {/* Заголовок на всю ширину: крупный кегль display не помещается в 5 колонок */}
          <div className="min-w-0 lg:col-span-11">
            <p className="mono-label text-ink-3">Онлайн-запись для салонов, бань, клубов и автомоек · Казахстан</p>
            <h1 className="mt-5 font-display text-display font-semibold max-xs:text-display-sm tracking-display text-ink">
              Клиент сам находит <em className="font-medium">окошко</em> и&nbsp;записывается
            </h1>
          </div>
          <div className="mt-6 min-w-0 lg:col-span-5 lg:mt-12">
            <p className="max-w-xl text-lg text-ink-2">
              Страница вашего заведения со свободным временем, запись без звонков, напоминания в WhatsApp и кабинет, где видно весь день.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/login" className={linkButton('accent', 'lg')}>
                Войти в кабинет бизнеса <ArrowRight className={ARROW_NUDGE} strokeWidth={1.75} aria-hidden />
              </Link>
              <Link href="/ru/cabinet" className={linkButton('secondary', 'lg')}>Личный кабинет клиента</Link>
            </div>
            <p className="mt-8 max-w-xl text-sm text-ink-3">
              {CATEGORIES.map((c, i) => (
                <span key={c}>
                  <span className="whitespace-nowrap">{i < CATEGORIES.length - 1 ? `${c} ·` : c}</span>{' '}
                </span>
              ))}
            </p>
          </div>

          <div className="relative mt-14 lg:col-span-7 lg:mt-12 lg:-mr-8">
            <div className="relative pb-6 lg:pb-0">
              <BrowserFrame className="rotate-[0.8deg] shadow-lg">
                <img src="/landing/club-desktop.webp" alt="Страница компьютерного клуба в теме «Неон»" width={1280} height={800} className="block h-auto w-full" />
              </BrowserFrame>
              <div className="absolute right-2 -bottom-2 w-[30%] max-w-45 -rotate-2 overflow-hidden rounded-3xl border-6 border-ink bg-surface shadow-lg sm:right-6 lg:-right-2 lg:-bottom-24">
                <img src="/landing/sauna-mobile-book.webp" alt="Онлайн-запись с телефона" width={412} height={839} className="block h-auto w-full" />
              </div>
            </div>
            <DayRulerCard className="mt-8 w-full sm:max-w-85 lg:absolute lg:-bottom-16 lg:-left-10 lg:mt-0 lg:w-85" />
          </div>
        </div>
      </section>

      {/* 3. Один день: слева липкий заголовок, справа вертикальная линейка */}
      <section className="border-t border-line">
        <div className="mx-auto grid max-w-site gap-x-12 gap-y-10 px-5 py-14 sm:px-8 sm:py-20 lg:grid-cols-12">
          <div className="lg:col-span-4">
            <div className="lg:sticky lg:top-24">
              <h2 className="font-display-tight text-3xl text-ink sm:text-4xl">Один день с Онлайн-записью</h2>
              <p className="mt-3 text-lg text-ink-2">Что происходит, пока вы заняты клиентом</p>
            </div>
          </div>
          <div className="lg:col-span-8">
            {/* reveal-x / reveal (globals.css): события дня ложатся на линейку при прокрутке; без JS — сразу видны */}
            <p className="mono-label mb-6 text-ink-3">Пример дня</p>
            <ol className="relative">
              {DAY.map(([time, situation, Icon, feature, text], i) => (
                <li key={feature} className="reveal-x grid sm:grid-cols-[5.5rem_1fr] sm:gap-x-6">
                  {/* На телефоне колонка времени съедала ширину — время уходит меткой над заголовком */}
                  <span className="mono-time hidden pt-0.5 text-right text-base whitespace-nowrap text-ink-2 sm:block">{time}</span>
                  <div className={`relative border-l border-line-strong pl-6 sm:pl-8 ${i === DAY.length - 1 ? 'pb-0' : 'pb-10 sm:pb-12'}`}>
                    <span aria-hidden className="absolute top-2 -left-[5px] size-2.5 rounded-full border-2 border-paper bg-ink" />
                    <span className="mono-time mb-1 block text-sm whitespace-nowrap text-ink-2 sm:hidden">{time}</span>
                    <h3 className="text-lg leading-snug font-semibold text-ink sm:text-xl">{situation}</h3>
                    <p className="mt-2 flex items-center gap-2 text-ink-2">
                      <Icon className="size-5 shrink-0" strokeWidth={1.75} aria-hidden />
                      <span className="mono-label">{feature}</span>
                    </p>
                    <p className="mt-2 max-w-xl text-ink-2">{text}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </section>

      {/* 4. Оформление: полоса paper-2 с краями-линейками, средний скриншот поднят */}
      <section className="bg-paper-2">
        <div aria-hidden className="ruler h-3 -scale-y-100 text-line-strong" style={{ '--hours': 48 } as CSSProperties} />
        <div className="mx-auto max-w-site px-5 py-14 sm:px-8 sm:py-20">
          <div className="grid gap-x-12 gap-y-3 lg:grid-cols-12 lg:items-end">
            <h2 className="font-display-tight text-3xl text-ink sm:text-4xl lg:col-span-5">Оформление под ваш бизнес</h2>
            <p className="max-w-2xl text-ink-2 lg:col-span-7">
              Магазин оформлений: выберите тему и цветовую схему, посмотрите свою страницу в ней и примените в один клик.
            </p>
          </div>
          <div className="mt-12 grid gap-10 md:mt-16 md:grid-cols-3 md:gap-6 lg:gap-8">
            {SHOWCASE.map(([src, name, text, colors], i) => (
              <figure key={src} className={i === 1 ? 'reveal md:-translate-y-8' : 'reveal'}>
                <BrowserFrame className="shadow-md">
                  <img src={src} alt={`Тема «${name}»`} width={1280} height={800} className="block h-auto w-full" />
                </BrowserFrame>
                <figcaption className="mt-5">
                  <span className="flex items-center justify-between gap-3">
                    <span className="font-display text-xl font-semibold tracking-snug text-ink">{name}</span>
                    <span className="flex gap-1.5" aria-hidden>
                      {colors.map((c) => (
                        <span key={c} className="size-3.5 rounded-full ring-1 ring-ink/15" style={{ background: c }} />
                      ))}
                    </span>
                  </span>
                  <p className="mt-1.5 text-sm text-ink-2">{text}</p>
                </figcaption>
              </figure>
            ))}
          </div>
        </div>
        <div aria-hidden className="ruler h-3 text-line-strong" style={{ '--hours': 48 } as CSSProperties} />
      </section>

      {/* 5. Как начать: справочная плотность, шаги — деления шкалы (на телефоне шкала вертикальная) */}
      <section className="mx-auto max-w-site px-5 py-8 sm:px-8 sm:py-10 lg:py-14">
        <p className="mono-label text-ink-3">4 шага</p>
        <h2 className="mt-2 text-xl font-semibold text-ink">Как начать</h2>
        <ol className="mt-8 lg:grid lg:grid-cols-4">
          {STEPS.map(([title, text], i) => (
            <li
              key={title}
              className={`relative border-l border-ink/30 pl-6 lg:border-l-0 lg:pl-0 ${i === STEPS.length - 1 ? 'pb-0' : 'pb-8 lg:pb-0'}`}
            >
              <span aria-hidden className="absolute top-2 left-0 h-px w-3 bg-ink/60 lg:hidden" />
              <span className="mono-label block text-ink-3">0{i + 1}</span>
              <span
                aria-hidden
                className={`ruler relative mt-2 hidden h-3 text-ink lg:block ${i === STEPS.length - 1 ? 'after:absolute after:right-0 after:bottom-0 after:h-3 after:w-px after:bg-current/60' : ''}`}
                style={{ '--hours': 3 } as CSSProperties}
              />
              <h3 className="mt-2 font-semibold text-ink lg:mt-5 lg:pr-8">{title}</h3>
              <p className="mt-1.5 text-sm text-ink-2 lg:pr-8">{text}</p>
            </li>
          ))}
        </ol>
        <p className="mt-8 flex items-start gap-2 text-sm text-ink-2">
          <ShieldCheck className="mt-0.5 size-4 shrink-0" strokeWidth={1.75} aria-hidden />
          Самостоятельной регистрации организаций нет: чтобы подключить бизнес, обратитесь к администратору платформы. Оплата подписки — вне сайта.
        </p>
      </section>

      {/* 6. Для клиентов: «вечерняя» панель и талон-пример */}
      <section className="mx-auto max-w-site px-5 pt-6 pb-20 sm:px-8 sm:pb-28">
        <div className="reveal evening-focus grid items-center gap-10 rounded-3xl bg-evening p-8 text-evening-text sm:p-12 md:grid-cols-[1fr_auto] lg:gap-16 lg:p-16">
          <div>
            <h2 className="font-display-tight text-3xl sm:text-4xl">Записывались по ссылке заведения?</h2>
            <p className="mt-4 max-w-xl text-lg text-evening-muted">Все ваши записи — в одном месте. Вход по номеру телефона, без пароля.</p>
          </div>
          <div className="flex flex-col items-start gap-6 md:items-stretch">
            <div aria-hidden className="ticket w-full rounded-xl bg-paper text-ink sm:w-72" style={{ '--cut': '64%' } as CSSProperties}>
              <div className="px-6 pt-5 pb-4">
                <p className="mono-label text-ink-3">Пример</p>
                <p className="mt-3 font-mono text-5xl leading-none font-medium tabular-nums">14:30</p>
                <p className="mono-label mt-2 text-ink-2">Пт 27 ноя</p>
              </div>
              <div className="mx-5 border-t-[1.5px] border-dashed border-line-strong" />
              <div className="px-6 pt-4 pb-5 text-sm">
                <p className="font-semibold">Мужская стрижка</p>
                <p className="text-ink-2">Барбершоп</p>
              </div>
            </div>
            <Link href="/ru/cabinet" className={linkButton('accent', 'lg', 'focus-visible:outline-evening-text')}>
              Открыть мои записи <ArrowRight className={ARROW_NUDGE} strokeWidth={1.75} aria-hidden />
            </Link>
          </div>
        </div>
      </section>

      {/* 7. Подвал */}
      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-site flex-col gap-4 px-5 py-8 sm:px-8 md:flex-row md:items-center md:justify-between">
          <Wordmark markSize={24} />
          <nav aria-label="Документы" className="flex flex-col text-sm text-ink-3 sm:flex-row sm:flex-wrap sm:gap-x-6">
            <Link href="/legal/privacy" className="focus-ring inline-flex min-h-11 items-center rounded-sm underline underline-offset-3 hover:text-ink sm:min-h-0">Политика конфиденциальности</Link>
            <Link href="/legal/terms" className="focus-ring inline-flex min-h-11 items-center rounded-sm underline underline-offset-3 hover:text-ink sm:min-h-0">Пользовательское соглашение</Link>
            <Link href="/legal/processing" className="focus-ring inline-flex min-h-11 items-center rounded-sm underline underline-offset-3 hover:text-ink sm:min-h-0">Обработка персональных данных</Link>
          </nav>
        </div>
      </footer>
    </main>
  );
}
