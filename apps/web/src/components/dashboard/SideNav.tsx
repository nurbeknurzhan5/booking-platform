'use client';

import Link from 'next/link';
import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import { cx } from '@/components/ui';

/*
 * «Вечерний» сайдбар кабинета и админки (бриф §5, навигация): общие пункты и кнопки.
 * На телефоне пункт 44 px (область нажатия), на десктопе 32 px — 16 разделов помещаются на 1280×800.
 */

const ITEM =
  'group relative flex min-h-11 w-full items-center gap-3 rounded-sm px-3 text-left text-sm transition-[color,background-color,border-color] duration-(--dur-1) ease-out lg:min-h-8';

export function SideNavLink({ href, icon: Icon, active, onClick, children }: { href: string; icon?: LucideIcon; active: boolean; onClick?: () => void; children: ReactNode }) {
  return (
    <Link
      href={href}
      onClick={onClick}
      aria-current={active ? 'page' : undefined}
      className={cx(
        ITEM,
        'focus-ring',
        // nav-mark (globals.css): шафрановая полоска слева вырастает по высоте при смене активного пункта
        active ? 'nav-mark bg-evening-3 font-medium text-white' : 'text-evening-text hover:bg-evening-2 hover:text-white',
      )}
    >
      {Icon && (
        <Icon
          className={cx('size-4.5 shrink-0 transition-[color,background-color,border-color] duration-(--dur-1)', active ? 'text-saffron' : 'text-evening-muted group-hover:text-evening-text')}
          strokeWidth={1.75}
          aria-hidden
        />
      )}
      <span className="min-w-0 truncate">{children}</span>
    </Link>
  );
}

export function SideNavButton({ icon: Icon, onClick, children, className }: { icon: LucideIcon; onClick: () => void; children: ReactNode; className?: string }) {
  return (
    <button type="button" onClick={onClick} className={cx(ITEM, 'focus-ring text-evening-text hover:bg-evening-2 hover:text-white', className)}>
      <Icon className="size-4.5 shrink-0 text-evening-muted transition-[color,background-color,border-color] duration-(--dur-1) group-hover:text-evening-text" strokeWidth={1.75} aria-hidden />
      <span className="min-w-0 truncate">{children}</span>
    </button>
  );
}

/** Заголовок группы пунктов: mono-метка. */
export function SideNavGroup({ label, children }: { label: ReactNode; children: ReactNode }) {
  return (
    <div className="pt-2.5 first:pt-0">
      <p className="mono-label px-3 pb-0.5 text-evening-muted">{label}</p>
      <div>{children}</div>
    </div>
  );
}
