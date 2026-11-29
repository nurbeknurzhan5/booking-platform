'use client';

import Link from 'next/link';
import type { CSSProperties } from 'react';
import { ChevronRight, ShieldCheck } from 'lucide-react';
import { useStaff } from '@/components/dashboard/StaffContext';
import { ArchMonogram, Wordmark } from '@/components/Brand';
import { useT } from '@/lib/i18n-dashboard';

const ROW =
  'focus-ring group flex min-h-16 items-center gap-4 rounded-xl border border-line bg-surface px-4 py-3 transition-[border-color,box-shadow,transform] duration-(--dur-2) ease-out hover:-translate-y-0.5 hover:border-line-strong hover:shadow-md active:translate-y-0 active:shadow-none';

/** Выбор организации (бриф §7.4): строки-ссылки с монограммой-аркой. */
export default function SelectOrgPage() {
  const me = useStaff();
  const { t } = useT();
  return (
    <main className="min-h-dvh bg-paper text-ink">
      <header className="mx-auto max-w-140 px-5 pt-4">
        <Link href="/" aria-label={t('brandHome')} className="focus-ring -m-1 inline-flex min-h-11 items-center rounded-lg p-1">
          <Wordmark markSize={28} />
        </Link>
      </header>
      <div className="mx-auto max-w-140 px-5 pt-10 pb-16 sm:pt-16">
        <h1 className="font-display-tight text-3xl text-ink sm:text-4xl">{t('orgsTitle')}</h1>
        <p className="mt-2 text-ink-2">{t('selectOrg')}</p>
        <ul className="mt-8 space-y-3">
          {me.memberships.map((m, i) => (
            <li key={m.organizationId} className="cascade" style={{ '--i': Math.min(i, 3) } as CSSProperties}>
              <Link href={`/dashboard/${m.organizationId}`} className={ROW}>
                <ArchMonogram name={m.organizationName} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold text-ink">{m.organizationName}</span>
                  <span className="block truncate text-sm text-ink-3">{t(`role_${m.role}`)}</span>
                </span>
                <ChevronRight className="size-5 shrink-0 text-ink-3 transition-transform duration-(--dur-2) ease-out group-hover:translate-x-0.5" strokeWidth={1.75} aria-hidden />
              </Link>
            </li>
          ))}
          {me.isSuperadmin && (
            <li className="cascade" style={{ '--i': Math.min(me.memberships.length, 3) } as CSSProperties}>
              <Link href="/admin" className={ROW}>
                <span className="arch inline-grid size-10 shrink-0 place-items-center bg-evening text-saffron" aria-hidden>
                  <ShieldCheck className="size-5" strokeWidth={1.75} />
                </span>
                <span className="min-w-0 flex-1 truncate font-semibold text-ink">{t('admin')}</span>
                <ChevronRight className="size-5 shrink-0 text-ink-3 transition-transform duration-(--dur-2) ease-out group-hover:translate-x-0.5" strokeWidth={1.75} aria-hidden />
              </Link>
            </li>
          )}
        </ul>
      </div>
    </main>
  );
}
