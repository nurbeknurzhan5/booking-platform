// Без 'use client': знак можно рендерить и в серверных компонентах.
const cx = (...c: Array<string | false | null | undefined>) => c.filter(Boolean).join(' ');

/**
 * Знак платформы «Окошко» (бриф §3.5): арка-окно цвета чернил, нижняя створка горит шафраном,
 * в верхней — стрелка часов. Тон `evening` — для тёмного «вечернего» фона (сайдбар, тёмные панели);
 * `mono` — одноцветный (currentColor), например в подвале страниц заведений, где цвета задаёт тема владельца.
 * Тот же знак лежит в app/icon.svg (favicon).
 */
export type BrandTone = 'light' | 'evening' | 'mono';

export function BrandMark({ size = 32, tone = 'light', className }: { size?: number; tone?: BrandTone; className?: string }) {
  return (
    <svg viewBox="0 0 32 32" width={size} height={size} aria-hidden="true" focusable="false" className={cx('shrink-0', className)}>
      <path
        d="M6 29V14a10 10 0 0 1 20 0v15z"
        className={tone === 'evening' ? 'fill-evening-text/12 stroke-evening-text' : tone === 'mono' ? 'fill-none stroke-current' : 'fill-ink'}
        strokeWidth={tone === 'light' ? undefined : 1.5}
      />
      <rect x="9.5" y="19.5" width="13" height="6.5" rx="1.5" className={tone === 'mono' ? 'fill-current' : 'fill-saffron'} />
      <path d="M16 9.5V14l3 2" className={tone === 'mono' ? 'stroke-current' : 'stroke-saffron'} strokeWidth={2} fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** Первая буква названия без кавычек — для монограмм. */
export function initialOf(name: string): string {
  return name.replace(/[«»"'„“]/g, '').trim().charAt(0).toUpperCase();
}

const MONOGRAM_SIZE = {
  sm: 'size-7 text-xs', // 28: заголовки колонок календаря
  md: 'size-10 text-base', // 40: сайдбар, списки
  lg: 'size-14 text-2xl', // 56: карточки
  xl: 'size-24 text-5xl', // 96: крупные места
} as const;

/** Аватар-монограмма в форме окна-арки (бриф §3.5). Без градиента. */
export function ArchMonogram({
  name,
  size = 'md',
  tone = 'light',
  className,
}: {
  name: string;
  size?: keyof typeof MONOGRAM_SIZE;
  tone?: BrandTone;
  className?: string;
}) {
  return (
    <span
      aria-hidden="true"
      className={cx(
        'arch inline-grid shrink-0 place-items-center pt-0.5 font-display leading-none font-semibold',
        MONOGRAM_SIZE[size],
        tone === 'evening' ? 'bg-evening-3 text-saffron' : tone === 'mono' ? 'bg-current/10 text-current' : 'bg-ultra-100 text-ultra-700',
        className,
      )}
    >
      {initialOf(name)}
    </span>
  );
}

/** Знак + название продукта «Онлайн-запись» (Literata 600, 18 px). Название продукта не меняется. */
export function Wordmark({ tone = 'light', markSize = 28, className }: { tone?: BrandTone; markSize?: number; className?: string }) {
  return (
    <span className={cx('inline-flex items-center gap-2', className)}>
      <BrandMark size={markSize} tone={tone} />
      <span
        className={cx(
          'font-display text-lg leading-none font-semibold tracking-snug whitespace-nowrap',
          tone === 'evening' ? 'text-evening-text' : tone === 'mono' ? 'text-current' : 'text-ink',
        )}
      >
        Онлайн-запись
      </span>
    </span>
  );
}
