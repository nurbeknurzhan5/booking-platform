// Без 'use client': помощники для серверных страниц платформы (лендинг, 404, юридические документы) и для входа.
import type { ReactNode } from 'react';

const cx = (...c: Array<string | false | null | undefined>) => c.filter(Boolean).join(' ');

export type LinkButtonVariant = 'primary' | 'secondary' | 'accent' | 'ink' | 'ghost';

/**
 * Классы кнопки для ссылки (<Link>): те же состояния, что у Button из ui.tsx (покой, наведение, нажатие, фокус),
 * но без `enabled:` — у ссылки нет disabled. ui.tsx — клиентский модуль, поэтому здесь отдельная функция.
 */
const LINK_VARIANT: Record<LinkButtonVariant, string> = {
  primary: 'bg-ultra-600 text-white shadow-press hover:bg-ultra-700 active:translate-y-px active:shadow-none',
  secondary: 'border border-line-strong bg-surface text-ink hover:border-ink/40 hover:bg-paper active:translate-y-px active:bg-paper-2',
  accent: 'bg-saffron text-ink shadow-press focus-visible:outline-ink hover:bg-saffron-hover active:translate-y-px active:shadow-none',
  ink: 'bg-ink text-paper shadow-press hover:bg-slate-800 active:translate-y-px active:shadow-none',
  ghost: 'text-ink-2 hover:bg-paper-2 hover:text-ink active:bg-line',
};

export function linkButton(variant: LinkButtonVariant = 'primary', size: 'md' | 'lg' = 'md', className?: string) {
  return cx(
    'focus-ring group inline-flex items-center justify-center gap-2 rounded-lg font-medium whitespace-nowrap',
    'transition-[background-color,border-color,color,box-shadow,transform] duration-(--dur-1) ease-out',
    // md — как Button md (44 px на телефоне, 40 с sm); lg — главные действия маркетинговых экранов (48 px)
    size === 'lg' ? 'min-h-12 px-5 text-base' : 'min-h-11 px-4 text-sm sm:min-h-10',
    LINK_VARIANT[variant],
    className,
  );
}

/** Иконка-стрелка в кнопке-ссылке: на наведение сдвигается на 2 px (бриф §3.6). */
export const ARROW_NUDGE = 'size-4 shrink-0 transition-transform duration-(--dur-2) ease-out group-hover:translate-x-0.5';

/** Окно браузера вокруг скриншота: точки в шапке нейтральные (ink 20%), не светофор (бриф §3.5). */
export function BrowserFrame({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cx('overflow-hidden rounded-xl border border-line-strong bg-surface', className)}>
      <div className="flex items-center gap-1.5 border-b border-line bg-paper-2 px-3 py-2" aria-hidden>
        <span className="size-2 rounded-full bg-ink/20" />
        <span className="size-2 rounded-full bg-ink/20" />
        <span className="size-2 rounded-full bg-ink/20" />
      </div>
      {children}
    </div>
  );
}
