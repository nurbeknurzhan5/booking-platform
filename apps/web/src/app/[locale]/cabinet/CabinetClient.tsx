'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { api, ApiError, errorMessage } from '@/lib/api';
import type { AppointmentView, SlotsResponse } from '@/lib/types';
import { pt, type PublicKey } from '@/lib/i18n-public';
import { AppointmentCard } from '@/components/public/AppointmentCard';
import { apiPath } from '@/lib/api-path';
import { ArrowLeft, CalendarDays, Check, LogOut } from 'lucide-react';
import { Wordmark } from '@/components/Brand';

interface Me {
  id: string;
  name: string;
  phone: string | null;
}
interface Profile {
  name: string;
  phone: string;
  locale: string;
  consents: { notifications: boolean; whatsapp: boolean; marketing: boolean };
}

interface WaitlistEntryView {
  id: string;
  status: 'waiting' | 'offered';
  dateFrom: string;
  dateTo: string;
  branch: { id: string; name: string; slug: string };
  services: Array<{ id: string; name: string }>;
  specialist: { id: string; name: string } | null;
}

type Tab = 'upcoming' | 'history' | 'cancelled' | 'waitlist' | 'profile';
const TAB_LABEL: Record<Tab, PublicKey> = { upcoming: 'upcoming', history: 'history', cancelled: 'cancelled', waitlist: 'waitlistTitle', profile: 'profile' };

/** Кабинет клиента (§18.1): вход по номеру телефона и OTP. */
export function CabinetClient({ lang }: { lang: string }) {
  const t = (k: PublicKey) => pt(lang, k);
  const [me, setMe] = useState<Me | null | undefined>(undefined);
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [codeSent, setCodeSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>('upcoming');
  const [list, setList] = useState<AppointmentView[] | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [savedMsg, setSavedMsg] = useState(false);
  const [waitlist, setWaitlist] = useState<WaitlistEntryView[] | null>(null);

  useEffect(() => {
    // /auth/session отвечает 200 и гостю — без ошибки 401 в консоли браузера.
    api<(Me & { authenticated: true }) | { authenticated: false }>(apiPath`/auth/session`)
      .then((s) => setMe(s.authenticated ? s : null))
      .catch(() => setMe(null));
  }, []);

  useEffect(() => {
    if (!me) return;
    if (tab === 'profile') {
      api<Profile>(apiPath`/me/profile`).then(setProfile).catch((e) => setError(errorMessage(e)));
      return;
    }
    if (tab === 'waitlist') {
      setWaitlist(null);
      api<WaitlistEntryView[]>(apiPath`/me/waitlist`).then(setWaitlist).catch((e) => setError(errorMessage(e)));
      return;
    }
    setList(null);
    api<AppointmentView[]>(apiPath`/me/appointments?scope=${tab}`).then(setList).catch((e) => setError(errorMessage(e)));
  }, [me, tab]);

  const actionsFor = useMemo(
    () => (a: AppointmentView) => ({
      fetchSlots: (date: string) =>
        api<SlotsResponse>(apiPath`/me/appointments/${a.id}/availability`, { method: 'POST', body: { date, items: a.items.map((i) => ({ serviceId: i.serviceId, specialistId: i.specialistId })) } }),
      reschedule: (startAt: string, key: string) => api<AppointmentView>(apiPath`/me/appointments/${a.id}/reschedule`, { method: 'POST', body: { startAt }, idempotencyKey: key }),
      cancel: (key: string) => api<AppointmentView>(apiPath`/me/appointments/${a.id}/cancel`, { method: 'POST', body: {}, idempotencyKey: key }),
      review: (rating: number, text: string) => api(apiPath`/me/appointments/${a.id}/review`, { method: 'POST', body: { rating, text: text || undefined } }),
    }),
    [],
  );

  const brand = (
    <Link href="/" aria-label={t('brandHome')} className="-m-1 inline-flex min-h-11 items-center rounded-lg p-1">
      <Wordmark markSize={26} />
    </Link>
  );

  if (me === undefined)
    return (
      <main className="tpl flex min-h-dvh items-center justify-center p-6">
        <span role="status" aria-label={t('loading')} className="tpl-skeleton block h-40 w-full max-w-110" />
      </main>
    );

  if (me === null) {
    return (
      <main className="tpl flex min-h-dvh flex-col px-4 pt-4 pb-10">
        <header className="mx-auto w-full max-w-110">{brand}</header>
        <div className="flex flex-1 items-center justify-center py-8">
          <div className="tpl-card tpl-border w-full max-w-110 border p-6 sm:p-8">
            <h1 className="font-display-tight text-3xl">{t('cabinet')}</h1>
            {error && <p role="alert" className="tpl-alert mt-4 px-3 py-2 text-sm">{error}</p>}
            <form
              className="mt-6 space-y-4"
              onSubmit={async (e) => {
                e.preventDefault();
                setError(null);
                try {
                  if (!codeSent) {
                    await api(apiPath`/auth/client/otp/request`, { method: 'POST', body: { phone } });
                    setCodeSent(true);
                  } else {
                    const r = await api<{ user: Me }>(apiPath`/auth/client/otp/verify`, { method: 'POST', body: { phone, code } });
                    setMe(r.user);
                  }
                } catch (err) {
                  setError(err instanceof ApiError ? err.message : errorMessage(err));
                }
              }}
            >
              <label className="block">
                <span className="mb-1.5 block text-sm font-medium">{t('phone')}</span>
                <input type="tel" required value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+7 7__ ___ __ __" inputMode="tel" autoComplete="tel" className="tpl-input font-mono tabular-nums" disabled={codeSent} />
              </label>
              {codeSent && (
                <label className="block">
                  <span className="mb-1.5 block text-sm font-medium">{t('code')}</span>
                  {/* шесть ячеек-окошек поверх одного поля (globals.css .otp), поведение поля прежнее */}
                  <span className="otp">
                    <span className="otp-cells" aria-hidden>
                      {Array.from({ length: 6 }, (_, i) => (
                        <span key={i} data-active={i === Math.min(code.length, 5) ? '' : undefined} />
                      ))}
                    </span>
                    <input value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))} inputMode="numeric" autoComplete="one-time-code" />
                  </span>
                </label>
              )}
              <button className="tpl-btn tpl-r-sm h-12 w-full font-semibold">{codeSent ? t('login') : t('getCode')}</button>
            </form>
          </div>
        </div>
      </main>
    );
  }

  const listEmpty = (
    <div className="flex flex-col items-center px-4 py-12 text-center">
      <span className="tpl-soft tpl-border-strong arch mb-4 flex h-18 w-16 items-start justify-center border pt-4.5" aria-hidden>
        <CalendarDays className="tpl-muted size-6" strokeWidth={1.75} />
      </span>
      <p className="tpl-muted max-w-sm">{tab === 'upcoming' ? t('cabinetEmpty') : t('empty')}</p>
    </div>
  );
  const listLoading = (
    <div role="status" aria-label={t('loading')} className="space-y-3">
      {[0, 1].map((i) => (
        <div key={i} className="tpl-card tpl-border border p-5">
          <span className="tpl-skeleton block h-3 w-32" />
          <span className="tpl-skeleton mt-3 block h-9 w-28" />
          <span className="tpl-skeleton mt-6 block h-3 w-2/3" />
        </div>
      ))}
    </div>
  );

  return (
    <main className="tpl min-h-dvh">
      <div className="mx-auto max-w-2xl px-4 pt-4 pb-10">
        <header className="flex items-center justify-between gap-3">
          {brand}
          <button
            type="button"
            onClick={async () => {
              await api(apiPath`/auth/logout`, { method: 'POST' });
              setMe(null);
            }}
            className="tpl-r-sm inline-flex min-h-11 items-center gap-1.5 px-2 text-sm tpl-muted hover:underline"
          >
            <LogOut className="size-4" strokeWidth={1.75} aria-hidden />
            {t('logout')}
          </button>
        </header>
        <h1 className="mt-8 font-display-tight text-3xl sm:text-4xl">{t('cabinet')}</h1>
        <nav className="tpl-border mt-5 mb-5 flex gap-1 overflow-x-auto border-b">
          {(['upcoming', 'history', 'cancelled', 'waitlist', 'profile'] as Tab[]).map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => setTab(k)}
              aria-pressed={tab === k}
              className={`relative min-h-11 px-3 text-sm whitespace-nowrap transition-colors duration-(--dur-1) after:absolute after:inset-x-3 after:bottom-0 after:h-0.5 after:rounded-full after:bg-(--tpl-primary) after:transition-transform after:duration-(--dur-3) after:ease-in-out ${tab === k ? 'font-semibold after:scale-x-100' : 'tpl-muted after:scale-x-0 hover:opacity-100'}`}
            >
              {t(TAB_LABEL[k])}
            </button>
          ))}
        </nav>
        {error && <p role="alert" className="tpl-alert mb-4 px-3 py-2 text-sm">{error}</p>}
        {tab === 'waitlist' && (
          <div className="space-y-3">
            {!waitlist && listLoading}
            {waitlist?.length === 0 && listEmpty}
            {waitlist?.map((w) => (
              <div key={w.id} className="tpl-card tpl-border border p-4 text-sm sm:p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <Link href={`/${lang}/b/${w.branch.slug}`} className="tpl-link font-semibold">{w.branch.name}</Link>
                    <p className="mt-1">{w.services.map((s) => s.name).join(', ')}{w.specialist ? <span className="tpl-muted"> · {w.specialist.name}</span> : null}</p>
                    <p className="tpl-muted mt-0.5 font-mono text-xs tabular-nums">{w.dateFrom} — {w.dateTo}</p>
                  </div>
                  <span className="tpl-status" data-tone={w.status === 'offered' ? 'wait' : undefined}>{t(w.status === 'offered' ? 'wl_offered' : 'wl_waiting')}</span>
                </div>
                <button
                  type="button"
                  className="tpl-btn-danger tpl-r-sm mt-3 -ml-2 inline-flex min-h-11 items-center px-2 text-sm font-medium"
                  onClick={async () => {
                    setError(null);
                    try {
                      await api(apiPath`/me/waitlist/${w.id}/cancel`, { method: 'POST', body: {} });
                      setWaitlist((cur) => (cur ?? []).filter((x) => x.id !== w.id));
                    } catch (err) {
                      setError(errorMessage(err));
                    }
                  }}
                >
                  {t('waitlistLeave')}
                </button>
              </div>
            ))}
          </div>
        )}
        {tab !== 'profile' && tab !== 'waitlist' && (
          <div className="space-y-4">
            {!list && listLoading}
            {list?.length === 0 && listEmpty}
            {list?.map((a) => <AppointmentCard key={a.id} initial={a} lang={lang} actions={actionsFor(a)} />)}
          </div>
        )}
        {tab === 'profile' && !profile && listLoading}
        {tab === 'profile' && profile && (
          <form
            className="tpl-card tpl-border space-y-5 border p-5 sm:p-6"
            onSubmit={async (e) => {
              e.preventDefault();
              setSavedMsg(false);
              try {
                setProfile(await api<Profile>(apiPath`/me/profile`, { method: 'PATCH', body: { name: profile.name, locale: profile.locale, consents: profile.consents } }));
                setSavedMsg(true);
              } catch (err) {
                setError(errorMessage(err));
              }
            }}
          >
            <label className="block text-sm">
              <span className="mb-1.5 block font-medium">{t('name')}</span>
              <input value={profile.name} onChange={(e) => setProfile({ ...profile, name: e.target.value })} className="tpl-input" />
            </label>
            <p className="text-sm">
              <span className="tpl-label mr-2">{t('phone')}</span>
              <span className="font-mono tabular-nums">{profile.phone}</span>
            </p>
            <label className="block text-sm">
              <span className="mb-1.5 block font-medium">{t('language')}</span>
              <select value={profile.locale} onChange={(e) => setProfile({ ...profile, locale: e.target.value })} className="tpl-input">
                <option value="ru">Русский</option>
                <option value="kk">Қазақша</option>
                <option value="en">English</option>
              </select>
            </label>
            <fieldset className="space-y-1 text-sm">
              <legend className="mb-1.5 font-medium">{t('notifications')}</legend>
              <label className="flex min-h-11 cursor-pointer items-center gap-3"><input type="checkbox" className="tpl-check" checked={profile.consents.notifications} onChange={(e) => setProfile({ ...profile, consents: { ...profile.consents, notifications: e.target.checked } })} />{t('consentNotify')}</label>
              <label className="flex min-h-11 cursor-pointer items-center gap-3"><input type="checkbox" className="tpl-check" checked={profile.consents.whatsapp} onChange={(e) => setProfile({ ...profile, consents: { ...profile.consents, whatsapp: e.target.checked } })} />{t('consentWa')}</label>
              <label className="flex min-h-11 cursor-pointer items-center gap-3"><input type="checkbox" className="tpl-check" checked={profile.consents.marketing} onChange={(e) => setProfile({ ...profile, consents: { ...profile.consents, marketing: e.target.checked } })} data-testid="cabinet-marketing" />{t('consentMarketingAll')}</label>
            </fieldset>
            <div className="flex flex-wrap items-center gap-3">
              <button className="tpl-btn tpl-r-sm inline-flex min-h-11 items-center px-5 text-sm font-semibold">{t('save')}</button>
              {savedMsg && (
                <span role="status" className="inline-flex animate-toast items-center gap-1.5 text-sm text-success">
                  <Check className="size-4" strokeWidth={2} aria-hidden />
                  {t('saved')}
                </span>
              )}
            </div>
          </form>
        )}
        <p className="mt-10 text-center text-sm">
          <Link href="/" className="tpl-link inline-flex min-h-11 items-center gap-1.5">
            <ArrowLeft className="size-4" strokeWidth={1.75} aria-hidden />
            {t('homePage')}
          </Link>
        </p>
      </div>
    </main>
  );
}
