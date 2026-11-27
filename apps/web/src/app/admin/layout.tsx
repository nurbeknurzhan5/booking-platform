'use client';

import { usePathname, useRouter } from 'next/navigation';
import type { ReactNode } from 'react';
import { BarChart3, Building2, CreditCard, Globe, Layers, LogOut, Palette, ScrollText, Send, Settings, ShieldCheck, Users, type LucideIcon } from 'lucide-react';
import { DashI18nProvider, useT, type DashKey } from '@/lib/i18n-dashboard';
import { StaffGate } from '@/components/dashboard/StaffContext';
import { SideNavButton, SideNavLink } from '@/components/dashboard/SideNav';
import { Wordmark } from '@/components/Brand';
import { api } from '@/lib/api';
import { apiPath } from '@/lib/api-path';

const NAV: Array<[string, DashKey, LucideIcon]> = [
  ['/admin', 'systemStats', BarChart3],
  ['/admin/organizations', 'organizations', Building2],
  ['/admin/plans', 'plans', Layers],
  ['/admin/payments', 'payments', CreditCard],
  ['/admin/users', 'users', Users],
  ['/admin/templates', 'templates', Palette],
  ['/admin/moderation', 'moderation', ShieldCheck],
  ['/admin/notifications', 'queues', Send],
  ['/admin/audit', 'audit', ScrollText],
  ['/admin/settings', 'systemSettings', Settings],
];

function Shell({ children }: { children: ReactNode }) {
  const { t, lang, setLang } = useT();
  const path = usePathname();
  const router = useRouter();
  return (
    <div className="min-h-screen md:flex">
      {/* «Вечерний» сайдбар; на телефоне — полоса сверху с горизонтальной прокруткой пунктов (как раньше). */}
      <aside className="evening-focus flex flex-col bg-evening text-evening-text md:sticky md:top-0 md:h-screen md:w-60 md:shrink-0">
        <div className="shrink-0 px-4 pt-4 pb-3 md:pt-5">
          <Wordmark tone="evening" markSize={26} />
          <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="mono-label rounded-xs bg-saffron px-1.5 text-ink">{t('adminTag')}</span>
            <span className="text-xs text-evening-muted">{t('admin')}</span>
          </div>
        </div>
        <nav className="flex min-h-0 gap-px overflow-x-auto border-t border-evening-line px-2 py-2 md:block md:flex-1 md:space-y-px md:overflow-y-auto md:py-3">
          {NAV.map(([href, label, icon]) => (
            <div key={href} className="shrink-0 md:shrink">
              <SideNavLink href={href} icon={icon} active={href === '/admin' ? path === href : path.startsWith(href)}>
                {t(label)}
              </SideNavLink>
            </div>
          ))}
        </nav>
        <div className="hidden shrink-0 space-y-px border-t border-evening-line px-2 py-2 md:block">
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
      </aside>
      <main className="min-w-0 flex-1 p-4 sm:p-6 md:px-8 md:py-8">
        <div className="mx-auto max-w-cabinet">{children}</div>
      </main>
    </div>
  );
}

export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <DashI18nProvider>
      <StaffGate requireSuperadmin>
        <Shell>{children}</Shell>
      </StaffGate>
    </DashI18nProvider>
  );
}
