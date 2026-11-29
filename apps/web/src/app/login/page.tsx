'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type CSSProperties } from 'react';
import { ArrowLeft } from 'lucide-react';
import { api, errorMessage } from '@/lib/api';
import { Alert, Button, Field, Input } from '@/components/ui';
import { Wordmark } from '@/components/Brand';
import { DashI18nProvider, useT } from '@/lib/i18n-dashboard';
import { apiPath } from '@/lib/api-path';

interface Profile {
  isSuperadmin: boolean;
  mustChangePassword: boolean;
  memberships: Array<{ organizationId: string }>;
}

function LoginForm() {
  const { t, lang, setLang } = useT();
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [totp, setTotp] = useState('');
  const [needTotp, setNeedTotp] = useState(false);
  const [mustChange, setMustChange] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const go = (p: Profile) => {
    if (p.isSuperadmin) router.push('/admin');
    else if (p.memberships.length === 1) router.push(`/dashboard/${p.memberships[0]!.organizationId}`);
    else router.push('/dashboard');
  };

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      if (mustChange) {
        await api(apiPath`/auth/staff/change-password`, { method: 'POST', body: { currentPassword: password, newPassword } });
        go(await api<Profile>(apiPath`/auth/me`));
        return;
      }
      const r = await api<{ mfaRequired?: boolean; user?: Profile }>(apiPath`/auth/staff/login`, {
        method: 'POST',
        body: { email, password, ...(needTotp ? { totpCode: totp } : {}) },
      });
      if (r.mfaRequired) {
        setNeedTotp(true);
        return;
      }
      if (r.user?.mustChangePassword) {
        setMustChange(true);
        return;
      }
      go(r.user!);
    } catch (err) {
      setError(errorMessage(err));
      // TOTP-код одноразовый (повтор отклоняется): после ошибки нужен новый код из приложения
      if (needTotp) setTotp('');
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="grid min-h-dvh bg-paper text-ink lg:grid-cols-2">
      <div className="flex min-w-0 flex-col px-5 pt-4 pb-6 sm:px-10 lg:px-14">
        <div className="flex items-center justify-between gap-3">
          <Link href="/" aria-label={t('brandHome')} className="focus-ring -m-1 inline-flex min-h-11 items-center rounded-lg p-1">
            <Wordmark markSize={28} />
          </Link>
          <button
            type="button"
            onClick={() => setLang(lang === 'ru' ? 'kk' : 'ru')}
            aria-label={lang === 'ru' ? 'Қазақша' : 'Русский'}
            lang={lang === 'ru' ? 'kk' : 'ru'}
            className="focus-ring mono-label inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg px-2 text-ink-2 transition-colors duration-(--dur-1) hover:bg-paper-2 hover:text-ink active:bg-line"
          >
            {lang === 'ru' ? 'kk' : 'ru'}
          </button>
        </div>
        {/* На телефоне вместо вечерней панели — тонкая линейка под знаком */}
        <span aria-hidden className="ruler mt-3 block h-3 text-line-strong lg:hidden" style={{ '--hours': 24 } as CSSProperties} />

        <div className="flex flex-1 items-center py-10 lg:py-16">
          <form onSubmit={submit} className="mx-auto w-full max-w-100">
            <h1 className="font-display-tight text-3xl text-ink sm:text-4xl">{mustChange ? t('changePassword') : t('loginTitle')}</h1>
            {!mustChange && (
              <p className="mt-3 text-ink-2">
                {t('loginLead')}{' '}
                <Link href="/ru/cabinet" className="focus-ring rounded-xs text-ultra-600 underline underline-offset-3 hover:text-ultra-700 hover:decoration-2">
                  {t('loginLeadLink')}
                </Link>
                .
              </p>
            )}
            <div className="mt-8 space-y-4">
              <Alert>{error}</Alert>
              {!mustChange && (
                <>
                  <Field label={t('email')}>
                    <Input type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} data-testid="email" />
                  </Field>
                  <Field label={t('password')}>
                    <Input type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} data-testid="password" />
                  </Field>
                  {needTotp && (
                    <Field label={t('totp')}>
                      {/* Одно поле поверх шести ячеек-окошек (globals.css .otp); подсвечена ячейка следующей цифры */}
                      <span className="otp">
                        <span className="otp-cells" aria-hidden>
                          {Array.from({ length: 6 }, (_, i) => (
                            <span key={i} data-active={i === Math.min(totp.length, 5) ? '' : undefined} />
                          ))}
                        </span>
                        <input inputMode="numeric" autoComplete="one-time-code" required pattern="\d{6}" maxLength={6} value={totp} onChange={(e) => setTotp(e.target.value.replace(/\D/g, '').slice(0, 6))} data-testid="totp" />
                      </span>
                    </Field>
                  )}
                </>
              )}
              {mustChange && (
                <Field label={t('newPassword')}>
                  <Input type="password" autoComplete="new-password" minLength={10} required value={newPassword} onChange={(e) => setNewPassword(e.target.value)} data-testid="new-password" />
                </Field>
              )}
              <Button type="submit" loading={busy} className="w-full sm:min-h-11" data-testid="login-submit">
                {mustChange ? t('save') : t('signIn')}
              </Button>
              <p className="text-xs text-ink-3">{mustChange ? t('newPasswordHint') : t('forgotPasswordHint')}</p>
            </div>
          </form>
        </div>

        <Link href="/" className="focus-ring group -ml-1 inline-flex min-h-11 items-center gap-1.5 self-start rounded-lg px-1 text-sm text-ink-2 hover:text-ink">
          <ArrowLeft className="size-4 transition-transform duration-(--dur-2) ease-out group-hover:-translate-x-0.5" strokeWidth={1.75} aria-hidden />
          {t('homePage')}
        </Link>
      </div>

      {/*
        «Вечерние окна»: фасад 6×5, семь окон горят — свободное время (декор).
        Движение (globals.css win-lit): при открытии окна загораются по очереди снизу вверх, один раз; при reduced-motion горят сразу.
      */}
      <aside className="relative hidden overflow-hidden bg-evening text-evening-text lg:flex lg:flex-col lg:items-center lg:justify-center">
        <div aria-hidden className="dot-grid-evening absolute inset-0" />
        <div aria-hidden className="relative grid grid-cols-6 gap-x-5 gap-y-6">
          {Array.from({ length: 30 }, (_, i) => (
            <span key={i} className="relative block h-9 w-7 rounded-t-full rounded-b-xs border border-evening-line bg-evening-2">
              {LIT.has(i) && <span className="win-lit absolute -inset-px rounded-[inherit] bg-saffron" style={{ '--i': LIT_ORDER.indexOf(i) } as CSSProperties} />}
            </span>
          ))}
        </div>
        <p className="mono-label absolute bottom-10 left-14 flex items-center gap-2.5 text-evening-muted">
          <span aria-hidden className="h-3 w-2.5 rounded-t-full rounded-b-xs bg-saffron" />
          {t('loginWindowsNote')}
        </p>
      </aside>
    </main>
  );
}

/** Горящие окна фасада (номер ячейки 0–29, слева направо, сверху вниз) — фиксированный узор. */
const LIT = new Set([2, 6, 10, 15, 19, 23, 26]);
/** Порядок, в котором окна загораются: вразброс, как в настоящем доме вечером, а не строка за строкой. */
const LIT_ORDER = [15, 2, 23, 10, 26, 6, 19];

export default function LoginPage() {
  return (
    <DashI18nProvider>
      <LoginForm />
    </DashI18nProvider>
  );
}
