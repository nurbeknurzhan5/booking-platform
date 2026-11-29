'use client';

import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes } from 'react';
import { useEffect, useId, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, CircleAlert, CircleCheck, Inbox, Info, Star, TriangleAlert, X, type LucideIcon } from 'lucide-react';
import { useT } from '@/lib/i18n-dashboard';

/*
 * Примитивы платформы «Окошко» (бриф §5). API компонентов не меняется: их используют ~40 страниц кабинета,
 * админка и вход. Цвета, радиусы, тени и длительности — только из токенов globals.css.
 */

const cx = (...c: Array<string | false | null | undefined>) => c.filter(Boolean).join(' ');

/** Спиннер-«часы»: круг и стрелка, вращается стрелка. tone=current — цвет текста (в кнопках). */
function ClockSpinner({ className, tone = 'current' }: { className?: string; tone?: 'current' | 'brand' }) {
  return (
    <svg viewBox="0 0 20 20" fill="none" aria-hidden="true" focusable="false" className={cx('shrink-0', className)}>
      <circle cx="10" cy="10" r="8.25" strokeWidth="1.5" className={tone === 'brand' ? 'stroke-ink-3' : 'stroke-current opacity-50'} />
      <g className="origin-center animate-tick">
        <path d="M10 10V4.5" strokeWidth="2" strokeLinecap="round" className={tone === 'brand' ? 'stroke-ultra-600' : 'stroke-current'} />
      </g>
    </svg>
  );
}

type Variant = 'primary' | 'secondary' | 'danger' | 'ghost' | 'accent';

/** Покой / наведение / нажатие / отключено. Наведение и нажатие только у доступной кнопки (enabled:). */
const BUTTON_VARIANT: Record<Variant, { base: string; disabled: string }> = {
  primary: {
    base: 'bg-ultra-600 text-white shadow-press enabled:hover:bg-ultra-700 enabled:active:translate-y-px enabled:active:shadow-none',
    disabled: 'disabled:bg-ultra-200 disabled:text-ultra-800/70 disabled:shadow-none',
  },
  secondary: {
    base: 'border border-line-strong bg-surface text-ink enabled:hover:border-ink/40 enabled:hover:bg-paper enabled:active:translate-y-px enabled:active:bg-paper-2',
    disabled: 'disabled:opacity-55',
  },
  danger: {
    base: 'bg-danger text-white shadow-press focus-visible:outline-danger enabled:hover:bg-danger-hover enabled:active:translate-y-px enabled:active:shadow-none',
    disabled: 'disabled:bg-danger-tint disabled:text-danger/60 disabled:shadow-none',
  },
  ghost: {
    base: 'text-ink-2 enabled:hover:bg-paper-2 enabled:hover:text-ink enabled:active:bg-line',
    disabled: 'disabled:opacity-50',
  },
  accent: {
    base: 'bg-saffron text-ink shadow-press focus-visible:outline-ink enabled:hover:bg-saffron-hover enabled:active:translate-y-px enabled:active:shadow-none',
    disabled: 'disabled:opacity-55 disabled:shadow-none',
  },
};

export function Button({
  variant = 'primary',
  size = 'md',
  className,
  loading,
  children,
  ...p
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: 'sm' | 'md'; loading?: boolean }) {
  const v = BUTTON_VARIANT[variant];
  return (
    <button
      {...p}
      disabled={p.disabled || loading}
      aria-busy={loading || undefined}
      className={cx(
        'focus-ring relative inline-flex items-center justify-center gap-2 rounded-lg text-center font-medium',
        'transition-[background-color,border-color,color,box-shadow,transform] duration-(--dur-1) ease-out',
        'disabled:cursor-not-allowed aria-busy:cursor-wait',
        // sm: 36 px; на телефоне область нажатия добирается до 44 px невидимым ::after, без смены размера
        size === 'sm'
          ? 'min-h-9 px-3 py-1.5 text-sm max-sm:after:absolute max-sm:after:-inset-1 sm:min-h-8 sm:py-1'
          : 'min-h-11 px-4 py-2 text-sm sm:min-h-10',
        v.base,
        // во время загрузки кнопка сохраняет свой цвет (спиннер и текст), а не выглядит отключённой
        !loading && v.disabled,
        className,
      )}
    >
      {loading && <ClockSpinner className="size-4" />}
      {children}
    </button>
  );
}

/**
 * Поля по умолчанию на всю ширину; переданная ширина (w-auto, w-40, max-w-…) заменяет w-full, а не конкурирует с ним.
 * 16 px на телефоне — iOS не увеличивает страницу при фокусе; 14 px с sm.
 */
const field = (className?: string, extra?: string) =>
  cx(
    'focus-ring min-h-11 rounded-lg border border-field bg-surface px-3 py-2 text-base text-ink sm:min-h-10 sm:text-sm',
    'transition-[border-color,box-shadow] duration-(--dur-1) ease-out placeholder:text-ink-3 hover:border-ink-3',
    'focus:border-ultra-600 focus:ring-3 focus:ring-ultra-600/20 focus:outline-none focus-visible:outline-none',
    'aria-invalid:border-danger aria-invalid:ring-danger/20',
    'disabled:cursor-not-allowed disabled:bg-paper-2 disabled:text-ink-3 disabled:hover:border-field',
    extra,
    /(^|\s)w-/.test(className ?? '') ? null : 'w-full',
    className,
  );

export function Input(p: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...p} className={field(p.className)} />;
}

export function Textarea(p: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea {...p} className={field(p.className)} />;
}

export function Select(p: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...p} className={field(p.className, p.multiple ? undefined : 'select-chevron pr-9')} />;
}

/** Постраничная навигация: «‹ 2 / 16 ›». Не выводится, если страница одна. */
export function Pager({ page, pageSize, total, onChange, label }: { page: number; pageSize: number; total: number; onChange: (p: number) => void; label?: ReactNode }) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  if (pages <= 1) return null;
  return (
    <div className="mt-4 flex items-center justify-between gap-3 text-sm" data-testid="pager">
      <span className="text-ink-3">{label}</span>
      <div className="flex items-center gap-2">
        <Button variant="secondary" size="sm" disabled={page <= 1} onClick={() => onChange(page - 1)} aria-label="←" className="px-2">
          <ChevronLeft className="size-4" strokeWidth={1.75} aria-hidden />
        </Button>
        <span className="mono-time min-w-14 text-center text-sm text-ink-2">{page} / {pages}</span>
        <Button variant="secondary" size="sm" disabled={page >= pages} onClick={() => onChange(page + 1)} aria-label="→" className="px-2">
          <ChevronRight className="size-4" strokeWidth={1.75} aria-hidden />
        </Button>
      </div>
    </div>
  );
}

export function Checkbox({ label, ...p }: InputHTMLAttributes<HTMLInputElement> & { label: ReactNode }) {
  return (
    <label className="flex cursor-pointer items-start gap-2.5 text-sm text-ink max-sm:min-h-11 max-sm:py-2.5">
      <input type="checkbox" {...p} className="check-box focus-ring mt-px" />
      <span>{label}</span>
    </label>
  );
}

export function Field({ label, hint, children, className }: { label: ReactNode; hint?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <label className={cx('block', className)}>
      <span className="mb-1.5 block text-sm font-medium text-ink-2">{label}</span>
      {children}
      {hint && <span className="mt-1.5 block text-xs text-ink-3">{hint}</span>}
    </label>
  );
}

/** Лист: surface + рамка line, без тени. min-w-0 — широкие таблицы прокручиваются внутри, а не распирают сетку страницы. */
export function Card({ title, actions, children, className }: { title?: ReactNode; actions?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cx('min-w-0 rounded-xl border border-line bg-surface p-5 sm:p-6', className)}>
      {(title || actions) && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
          {title && <h2 className="text-base font-semibold text-ink">{title}</h2>}
          {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
        </div>
      )}
      {children}
    </section>
  );
}

type Tone = 'slate' | 'green' | 'amber' | 'red' | 'blue';

const BADGE_TONE: Record<Tone, string> = {
  slate: 'bg-paper-2 text-ink-2',
  green: 'bg-success-tint text-success',
  amber: 'bg-warning-tint text-warning',
  red: 'bg-danger-tint text-danger',
  blue: 'bg-info-tint text-info',
};

/** Бейдж статуса: точка цветом статуса + текст. className — для особых видов на месте использования. */
export function Badge({ children, tone = 'slate', className }: { children: ReactNode; tone?: Tone; className?: string }) {
  return (
    <span className={cx('inline-flex h-6 items-center gap-1.5 rounded-sm px-2 text-xs font-medium whitespace-nowrap', BADGE_TONE[tone], className)}>
      <span className="size-1.5 shrink-0 rounded-full bg-current" aria-hidden />
      {children}
    </span>
  );
}

const ALERT_TONE: Record<'red' | 'amber' | 'green' | 'blue', { box: string; icon: LucideIcon; iconCls: string }> = {
  red: { box: 'border-danger bg-danger-tint', icon: CircleAlert, iconCls: 'text-danger' },
  amber: { box: 'border-warning bg-warning-tint', icon: TriangleAlert, iconCls: 'text-warning' },
  green: { box: 'border-success bg-success-tint', icon: CircleCheck, iconCls: 'text-success' },
  blue: { box: 'border-info bg-info-tint', icon: Info, iconCls: 'text-info' },
};

/**
 * Сообщение. Зелёное («Сохранено») опускается сверху на 8 px с проявлением — как тост (§3.6), но остаётся на месте:
 * исчезновение по таймеру поменяло бы поведение. Ошибки и предупреждения появляются сразу, без движения.
 */
export function Alert({ children, tone = 'red' }: { children: ReactNode; tone?: 'red' | 'amber' | 'green' | 'blue' }) {
  if (!children) return null;
  const a = ALERT_TONE[tone];
  return (
    <div role="alert" className={cx('flex items-start gap-2.5 rounded-lg border-l-3 px-3.5 py-2.5 text-sm text-ink', a.box, tone === 'green' && 'animate-toast')}>
      <a.icon className={cx('mt-0.5 size-4 shrink-0', a.iconCls)} strokeWidth={1.75} aria-hidden />
      <div className="min-w-0">{children}</div>
    </div>
  );
}

export function Spinner() {
  const { t } = useT();
  return (
    <div role="status" aria-label={t('loading')} className="flex justify-center py-8">
      <ClockSpinner className="size-5" tone="brand" />
    </div>
  );
}

/** Полоса-заглушка на время загрузки: `<Skeleton className="h-4 w-40" />`. */
export function Skeleton({ className }: { className?: string }) {
  return <span aria-hidden className={cx('skeleton block h-4', className)} />;
}

/** Строки-заглушки таблицы: 44 px, 3–4 полоски разной ширины. */
export function SkeletonRows({ rows = 5, cols = 4 }: { rows?: number; cols?: number }) {
  const { t } = useT();
  const widths = ['w-1/4', 'w-1/3', 'w-1/6', 'w-1/5'];
  return (
    <div role="status" aria-label={t('loading')} className="divide-y divide-line">
      {Array.from({ length: rows }, (_, r) => (
        <div key={r} className="flex h-11 items-center gap-6">
          {Array.from({ length: cols }, (_, c) => (
            <Skeleton key={c} className={cx('h-3', widths[(r + c) % widths.length])} />
          ))}
        </div>
      ))}
    </div>
  );
}

/** Карточки-заглушки. */
export function SkeletonCards({ count = 3, className }: { count?: number; className?: string }) {
  const { t } = useT();
  return (
    <div role="status" aria-label={t('loading')} className={cx('grid gap-3 sm:grid-cols-2 lg:grid-cols-3', className)}>
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="space-y-3 rounded-xl border border-line bg-surface p-5">
          <Skeleton className="h-4 w-1/2" />
          <Skeleton className="h-3 w-3/4" />
          <Skeleton className="h-3 w-2/5" />
        </div>
      ))}
    </div>
  );
}

/**
 * Пустое состояние: окно-арка с иконкой, заголовок, пояснение, необязательное действие.
 * Если действие есть, нижняя створка окна «горит» шафраном — можно действовать.
 */
export function EmptyState({ icon: Icon = Inbox, title, text, action, className }: { icon?: LucideIcon; title: ReactNode; text?: ReactNode; action?: ReactNode; className?: string }) {
  return (
    <div className={cx('flex flex-col items-center px-4 py-10 text-center', className)}>
      <span className="arch relative mb-4 flex h-18 w-16 items-start justify-center overflow-hidden border border-line-strong bg-paper-2 pt-4.5" aria-hidden>
        <Icon className="size-6 text-ink-3" strokeWidth={1.75} />
        {action && <span className="absolute inset-x-2 bottom-2 h-3.5 rounded-xs bg-saffron" />}
      </span>
      <p className="text-base font-semibold text-ink">{title}</p>
      {text && <p className="mt-1 max-w-sm text-sm text-ink-2">{text}</p>}
      {action && <div className="mt-4 flex flex-wrap justify-center gap-2">{action}</div>}
    </div>
  );
}

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), iframe, [tabindex]:not([tabindex="-1"])';

export function Modal({ open, onClose, title, children, wide }: { open: boolean; onClose: () => void; title: ReactNode; children: ReactNode; wide?: boolean }) {
  const panelRef = useRef<HTMLDivElement>(null);
  const titleId = useId();
  // onClose часто передаётся стрелочной функцией: держим последнюю в ref, чтобы эффект фокуса не перезапускался при каждом рендере
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  /*
   * Фокус (доступность): при открытии — на окно; Tab и Shift+Tab ходят по кругу внутри окна;
   * Esc закрывает; после закрытия фокус возвращается на элемент, который открыл окно.
   */
  useEffect(() => {
    if (!open) return;
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const panel = panelRef.current;
    panel?.focus({ preventScroll: true });
    const h = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onCloseRef.current();
        return;
      }
      if (e.key !== 'Tab' || !panel) return;
      const items = [...panel.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((el) => el.getClientRects().length > 0);
      if (!items.length) return;
      const first = items[0]!;
      const last = items[items.length - 1]!;
      const active = document.activeElement;
      if (e.shiftKey && (active === first || active === panel)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && (active === last || !panel.contains(active))) {
        e.preventDefault();
        first.focus();
      }
    };
    window.addEventListener('keydown', h);
    return () => {
      window.removeEventListener('keydown', h);
      if (opener?.isConnected) opener.focus({ preventScroll: true });
    };
  }, [open]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex animate-fade items-end justify-center bg-ink/45 p-0 sm:items-center sm:p-4" onClick={onClose}>
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className={cx(
          'max-h-[92dvh] w-full animate-sheet overflow-y-auto rounded-t-2xl bg-surface px-5 pt-3 pb-5 shadow-lg outline-none sm:animate-dialog sm:rounded-2xl sm:p-6',
          wide ? 'sm:max-w-3xl' : 'sm:max-w-lg',
        )}
        onClick={(e) => e.stopPropagation()}
      >
        <span className="mx-auto mb-3 block h-1 w-9 rounded-full bg-line-strong sm:hidden" aria-hidden />
        <div className="mb-5 flex items-start justify-between gap-4">
          <h3 id={titleId} className="pt-1 font-display text-xl font-semibold tracking-snug text-ink sm:text-2xl">{title}</h3>
          <button
            type="button"
            aria-label="close"
            onClick={onClose}
            className="focus-ring -mr-2 inline-flex size-11 shrink-0 items-center justify-center rounded-lg text-ink-2 transition-[color,background-color,border-color] duration-(--dur-1) hover:bg-paper-2 hover:text-ink active:bg-line sm:size-9"
          >
            <X className="size-5" strokeWidth={1.75} aria-hidden />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

/** Подчёркнутые табы: индикатор активного вырастает от центра (::after scale-x). Названия табов не менять (e2e). */
export function Tabs<T extends string>({ value, onChange, items }: { value: T; onChange: (v: T) => void; items: Array<{ value: T; label: ReactNode }> }) {
  return (
    <div className="mb-5 flex gap-1 overflow-x-auto border-b border-line">
      {items.map((i) => {
        const active = value === i.value;
        return (
          <button
            key={i.value}
            type="button"
            onClick={() => onChange(i.value)}
            aria-pressed={active}
            className={cx(
              'focus-ring relative min-h-11 px-3 text-sm whitespace-nowrap transition-[color,background-color,border-color] duration-(--dur-1)',
              'after:absolute after:inset-x-3 after:bottom-0 after:h-0.5 after:rounded-full after:bg-ultra-600 after:transition-transform after:duration-(--dur-3) after:ease-in-out',
              active ? 'font-semibold text-ink after:scale-x-100' : 'font-medium text-ink-3 after:scale-x-0 hover:text-ink',
            )}
          >
            {i.label}
          </button>
        );
      })}
    </div>
  );
}

/** Оценка звёздами (lucide Star): заполненные — шафран с контуром saffron-ink, пустые — контур. */
export function Stars({ value, max = 5 }: { value: number; max?: number }) {
  return (
    <span role="img" aria-label={`${value}/${max}`} className="inline-flex gap-0.5">
      {Array.from({ length: max }, (_, i) => (
        <Star key={i} className={cx('size-4', i < value ? 'fill-saffron text-saffron-ink' : 'text-line-strong')} strokeWidth={1.5} aria-hidden />
      ))}
    </span>
  );
}

/** Переключатель-сегменты (вид календаря, устройство предпросмотра): кнопки с aria-pressed в утопленной рамке. */
export function Segmented<T extends string>({ value, onChange, items, label }: { value: T; onChange: (v: T) => void; items: Array<{ value: T; label: ReactNode }>; label: string }) {
  return (
    <div role="group" aria-label={label} className="inline-flex rounded-lg border border-line-strong bg-paper-2 p-0.5">
      {items.map((i) => {
        const active = i.value === value;
        return (
          <button
            key={i.value}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(i.value)}
            className={cx(
              'focus-ring min-h-11 rounded-md px-3 text-sm transition-[color,background-color,box-shadow] duration-(--dur-1) sm:min-h-8',
              active ? 'bg-surface font-medium text-ink shadow-sm' : 'text-ink-2 hover:text-ink active:bg-line',
            )}
          >
            {i.label}
          </button>
        );
      })}
    </div>
  );
}

/** Шапка страницы: mono-метка (необязательно) → H1 Literata → подзаголовок; действия справа, на телефоне под заголовком. */
export function PageHeader({ title, actions, subtitle, eyebrow }: { title: ReactNode; subtitle?: ReactNode; actions?: ReactNode; eyebrow?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-x-4 gap-y-3">
      <div className="min-w-0">
        {eyebrow && <p className="mono-label mb-2 text-ink-3">{eyebrow}</p>}
        <h1 className="font-display-tight text-2xl text-ink sm:text-3xl">{title}</h1>
        {subtitle && <p className="mt-1.5 text-sm text-ink-2">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

/**
 * Таблица: прокрутка по горизонтали внутри обёртки (не страницы); заголовки mono-label без обрезки.
 * Пустая таблица — пустое состояние вместо «—» (проп `empty` прежний).
 */
export function Table({ head, children, empty }: { head: ReactNode[]; children: ReactNode; empty?: boolean }) {
  const { t } = useT();
  // Широкая таблица на телефоне: правый край растворяется, пока справа есть ещё колонки (подсказка прокрутки).
  const ref = useRef<HTMLDivElement>(null);
  const [more, setMore] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () => setMore(el.scrollLeft + el.clientWidth < el.scrollWidth - 1);
    update();
    el.addEventListener('scroll', update, { passive: true });
    const ro = new ResizeObserver(update);
    ro.observe(el);
    if (el.firstElementChild) ro.observe(el.firstElementChild);
    return () => {
      el.removeEventListener('scroll', update);
      ro.disconnect();
    };
  }, []);
  return (
    <div ref={ref} className={cx('-mx-3 min-w-0 overflow-x-auto', more && 'fade-r')}>
      <table className="min-w-full text-sm">
        <thead>
          <tr className="border-b border-line-strong text-left">
            {head.map((h, i) => (
              <th key={i} className="mono-label px-3 py-2.5 font-medium whitespace-nowrap text-ink-3">{h}</th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-line *:transition-[color,background-color,border-color] *:duration-(--dur-1) *:hover:bg-paper/60">{children}</tbody>
      </table>
      {empty && <EmptyState title={t('tableEmpty')} className="py-8" />}
    </div>
  );
}

export function Td({ children, className }: { children?: ReactNode; className?: string }) {
  return <td className={cx('px-3 py-3 align-top', className)}>{children}</td>;
}

export function statusTone(s: string): 'slate' | 'green' | 'amber' | 'red' | 'blue' {
  if (s === 'confirmed' || s === 'active' || s === 'sent' || s === 'delivered' || s === 'read' || s === 'published') return 'green';
  if (s === 'completed') return 'blue';
  if (s === 'pending_otp' || s === 'grace_period' || s === 'pending' || s === 'failed' || s === 'temporarily_closed') return 'amber';
  if (s.startsWith('cancelled') || s === 'no_show' || s === 'expired' || s === 'expired_otp' || s === 'suspended' || s === 'dead' || s === 'disabled' || s === 'hidden') return 'red';
  return 'slate';
}

export { cx };
