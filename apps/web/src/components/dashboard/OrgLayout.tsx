'use client';

import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  ArrowLeftRight, BarChart3, Building2, CalendarClock, CalendarDays, Contact, Globe, Hourglass, LayoutDashboard, LogOut, Menu, Palette, Plug, Scissors, Settings, Star, TicketPercent, UserCog, Users, Wrench, X,
  type LucideIcon,
} from 'lucide-react';
import { OrgProvider, useOrg } from './OrgContext';
import { useStaff } from '@/components/dashboard/StaffContext';
import { SideNavButton, SideNavGroup, SideNavLink } from '@/components/dashboard/SideNav';
import { ArchMonogram, BrandMark } from '@/components/Brand';
import { useT, type DashKey } from '@/lib/i18n-dashboard';
import { api } from '@/lib/api';
import { Alert, cx } from '@/components/ui';
import { apiPath } from '@/lib/api-path';

interface NavItem {
  href: string;
  label: DashKey;
  icon: LucideIcon;
  show: boolean;
}

function Shell({ children }: { children: ReactNode }) {
  const { org, branches, branchId, setBranchId, can, isOwner } = useOrg();
  const me = useStaff();
  const { t, lang, setLang } = useT();
  const path = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const base = `/dashboard/${org.id}`;
  const asideRef = useRef<HTMLElement>(null);
  const menuBtnRef = useRef<HTMLButtonElement>(null);

  /*
   * Мобильное меню: при открытии фокус переходит в меню (первый элемент), контент под подложкой — inert;
   * Esc и подложка закрывают меню и возвращают фокус на кнопку «menu». На десктопе (≥ lg) меню всегда закрыто.
   */
  useEffect(() => {
    if (!open) return;
    // в момент коммита шторка может быть ещё visibility:hidden (переход) — focus() тогда молча не срабатывает,
    // поэтому пробуем каждый кадр, пока фокус реально не окажется в меню (не дольше ~20 кадров)
    let raf = 0;
    let tries = 0;
    const focusFirst = () => {
      const aside = asideRef.current;
      if (!aside || aside.contains(document.activeElement)) return;
      aside.querySelector<HTMLElement>('select, a[href], button')?.focus();
      if (!aside.contains(document.activeElement) && ++tries < 20) raf = requestAnimationFrame(focusFirst);
    };
    raf = requestAnimationFrame(focusFirst);
    const h = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setOpen(false);
      menuBtnRef.current?.focus();
    };
    const mq = window.matchMedia('(min-width: 64rem)');
    const onMq = () => mq.matches && setOpen(false);
    window.addEventListener('keydown', h);
    mq.addEventListener('change', onMq);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('keydown', h);
      mq.removeEventListener('change', onMq);
    };
  }, [open]);

  // Те же пункты и права, что и раньше; сгруппированы по смыслу (бриф §5: Работа, Настройка, Страница, Бизнес).
  const groups: Array<{ label: DashKey; items: NavItem[] }> = [
    {
      label: 'navWork',
      items: [
        { href: base, label: 'overview', icon: LayoutDashboard, show: true },
        { href: `${base}/appointments`, label: 'appointments', icon: CalendarDays, show: can('appointments.view') },
        { href: `${base}/waitlist`, label: 'waitlist', icon: Hourglass, show: can('appointments.view') },
        { href: `${base}/clients`, label: 'clients', icon: Contact, show: can('clients.view') },
      ],
    },
    {
      label: 'navSetup',
      items: [
        { href: `${base}/services`, label: 'services', icon: Scissors, show: true },
        { href: `${base}/specialists`, label: 'specialists', icon: Users, show: true },
        { href: `${base}/schedule`, label: 'resourcesSchedule', icon: CalendarClock, show: true },
        { href: `${base}/resources`, label: 'resources', icon: Wrench, show: true },
        { href: `${base}/branches`, label: isOwner ? 'branches' : 'branch', icon: Building2, show: true },
      ],
    },
    {
      label: 'navPage',
      items: [
        { href: `${base}/themes`, label: 'themesTitle', icon: Palette, show: isOwner || (!!branchId && can('pages.edit', branchId)) },
        { href: `${base}/reviews`, label: 'reviews', icon: Star, show: can('reviews.manage') },
        { href: `${base}/promotions`, label: 'promotions', icon: TicketPercent, show: isOwner },
      ],
    },
    {
      label: 'navBusiness',
      items: [
        { href: `${base}/analytics`, label: 'analytics', icon: BarChart3, show: can('analytics.view') },
        { href: `${base}/users`, label: 'users', icon: UserCog, show: isOwner },
        { href: `${base}/integrations`, label: 'integrations', icon: Plug, show: can('integrations.manage') },
        { href: `${base}/settings`, label: 'organization', icon: Settings, show: isOwner },
      ],
    },
  ];

  return (
    <div className="min-h-screen lg:flex">
      {/*
        Один и тот же сайдбар: на десктопе липкий, на телефоне — шторка слева под шапкой.
        Единственная role=navigation на странице (e2e: «menu → Записи»).
      */}
      <aside
        ref={asideRef}
        id="org-sidebar"
        className={cx(
          'evening-focus fixed top-14 bottom-0 left-0 z-40 flex w-70 flex-col bg-evening text-evening-text',
          'transition-[transform,visibility] duration-(--dur-3) ease-out',
          'lg:sticky lg:top-0 lg:z-auto lg:h-screen lg:w-60 lg:shrink-0 lg:visible lg:translate-x-0',
          open ? 'translate-x-0 shadow-lg' : 'invisible -translate-x-full',
        )}
      >
        <div className="shrink-0 px-4 pt-4 pb-3">
          <div className="flex items-center gap-3">
            <ArchMonogram name={org.name} tone="evening" />
            <div className="min-w-0">
              <div className="truncate font-display text-base leading-snug font-semibold tracking-snug">{org.name}</div>
              <div className="truncate text-xs text-evening-muted">{me.name} · {t(`role_${org.access.role}`)}</div>
            </div>
          </div>
          {branches.length > 0 && (
            <select
              value={branchId ?? ''}
              onChange={(e) => setBranchId(e.target.value)}
              aria-label={t('branch')}
              className="focus-ring select-chevron-evening mt-3 min-h-11 w-full scheme-dark rounded-lg border border-evening-line bg-evening-2 px-3 pr-9 text-sm text-evening-text transition-[color,background-color,border-color] duration-(--dur-1) hover:border-evening-muted lg:min-h-9"
            >
              {branches.map((b) => (
                <option key={b.id} value={b.id}>{b.name}</option>
              ))}
            </select>
          )}
        </div>
        <nav className="min-h-0 flex-1 overflow-y-auto overscroll-contain border-t border-evening-line px-2 py-2">
          {groups.map((g) => {
            const items = g.items.filter((n) => n.show);
            if (!items.length) return null;
            return (
              <SideNavGroup key={g.label} label={t(g.label)}>
                {items.map((n) => (
                  <SideNavLink key={n.href} href={n.href} icon={n.icon} active={n.href === base ? path === base : path.startsWith(n.href)} onClick={() => setOpen(false)}>
                    {t(n.label)}
                  </SideNavLink>
                ))}
              </SideNavGroup>
            );
          })}
        </nav>
        <div className="shrink-0 space-y-px border-t border-evening-line bg-evening px-2 py-2">
          {me.memberships.length > 1 && (
            <SideNavLink href="/dashboard" icon={ArrowLeftRight} active={false}>
              {t('selectOrg')}
            </SideNavLink>
          )}
          <div className="flex gap-px">
            <SideNavButton icon={Globe} onClick={() => setLang(lang === 'ru' ? 'kk' : 'ru')}>
              {lang === 'ru' ? 'Қазақша' : 'Русский'}
            </SideNavButton>
            <SideNavButton
              icon={LogOut}
              onClick={async () => {
                await api(apiPath`/auth/logout`, { method: 'POST' });
                router.push('/login');
              }}
            >
              {t('logout')}
            </SideNavButton>
          </div>
        </div>
      </aside>
      {open && (
        <div
          className="fixed inset-x-0 top-14 bottom-0 z-30 animate-fade bg-ink/45 lg:hidden"
          onClick={() => {
            setOpen(false);
            menuBtnRef.current?.focus();
          }}
        />
      )}
      <div className="min-w-0 flex-1">
        <header className="evening-focus sticky top-0 z-40 flex h-14 items-center gap-3 bg-evening pr-2 pl-4 text-evening-text lg:hidden">
          <BrandMark size={28} tone="evening" />
          <span className="min-w-0 flex-1 truncate font-display text-base font-semibold tracking-snug">{org.name}</span>
          <button
            type="button"
            ref={menuBtnRef}
            onClick={() => setOpen((v) => !v)}
            aria-label="menu"
            aria-expanded={open}
            aria-controls="org-sidebar"
            className="focus-ring inline-flex size-11 items-center justify-center rounded-lg text-evening-text transition-[color,background-color,border-color] duration-(--dur-1) hover:bg-evening-2 active:bg-evening-3"
          >
            {open ? <X className="size-5" strokeWidth={1.75} aria-hidden /> : <Menu className="size-5" strokeWidth={1.75} aria-hidden />}
          </button>
        </header>
        <div className="mx-auto max-w-cabinet p-4 sm:p-6 lg:px-8 lg:py-8" inert={open || undefined}>
          {(org.subscriptionStatus === 'expired' || org.subscriptionStatus === 'suspended') && <div className="mb-4"><Alert tone="red">{t('subInactive')}</Alert></div>}
          {org.subscriptionStatus === 'grace_period' && <div className="mb-4"><Alert tone="amber">{t('subGrace')}</Alert></div>}
          {children}
        </div>
      </div>
    </div>
  );
}

/** Оболочка кабинета организации; orgId уже проверен серверным layout (UUID). */
export function OrgLayout({ orgId, children }: { orgId: string; children: ReactNode }) {
  return (
    <OrgProvider orgId={orgId}>
      <Shell>{children}</Shell>
    </OrgProvider>
  );
}
