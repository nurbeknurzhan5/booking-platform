'use client';

import { themeRoot } from '@/lib/theme';
import Link from 'next/link';
import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { ArrowLeft, ArrowUpRight, CircleAlert, CircleCheck, MessageCircle } from 'lucide-react';
import type { AppointmentView, PublicPageData, SlotsResponse } from '@/lib/types';
import { api, ApiError, errorMessage, newIdempotencyKey } from '@/lib/api';
import { pt, type PublicKey } from '@/lib/i18n-public';
import { dateOnly, dateTime, minutesLabel, money, timeOnly } from '@/lib/format';
import { analyticsSession, savedUtm, track } from '@/lib/analytics';
import { DEV_INBOX_ENABLED } from '@/lib/dev-inbox';
import { BookingSelect, type Quote } from './BookingSelect';
import { apiPath } from '@/lib/api-path';

type Step = 'select' | 'details' | 'otp' | 'done' | 'waitlist' | 'waitlistOtp' | 'waitlistDone';
type Slot = SlotsResponse['slots'][number];

interface HoldResponse {
  appointmentId: string;
  holdToken: string;
  holdExpiresAt: string;
  otpExpiresAt: string;
  /** Тестовая среда: сообщения складываются в «Тестовый телефон» вместо WhatsApp. */
  testInbox?: boolean;
  appointment: AppointmentView;
}
interface WaitlistJoin {
  entryId: string;
  token: string;
  otpExpiresAt: string;
}
/** Сегодняшняя дата YYYY-MM-DD в часовом поясе филиала (+ days). */
function localISODate(timezone: string, days = 0): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: timezone }).format(new Date(Date.now() + days * 86400_000));
}

function useCountdown(until: string | null) {
  const [left, setLeft] = useState(0);
  useEffect(() => {
    if (!until) return;
    const tick = () => setLeft(Math.max(0, Math.round((new Date(until).getTime() - Date.now()) / 1000)));
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, [until]);
  return left;
}

export function BookingFlow({ data, initialServiceId, initialSpecialistId }: { data: PublicPageData; initialServiceId?: string; initialSpecialistId?: string }) {
  const lang = data.locale;
  const t = (k: PublicKey) => pt(lang, k);
  const { style, className: themeClass } = themeRoot(data.template);

  const [step, setStep] = useState<Step>('select');
  const [selected, setSelected] = useState<string[]>(initialServiceId ? [initialServiceId] : []);
  const [specialist, setSpecialist] = useState<string | null>(initialSpecialistId ?? null);
  const [slot, setSlot] = useState<Slot | null>(null);
  const [date, setDate] = useState<string | null>(null);
  // Групповая бронь мест (D-41): число мест и «места рядом»
  const [seats, setSeats] = useState(1);
  const [together, setTogether] = useState(true);
  const [reloadSlots, setReloadSlots] = useState(0);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [comment, setComment] = useState('');
  const [promo, setPromo] = useState('');
  const [appliedPromo, setAppliedPromo] = useState<string | undefined>();
  const [consentPd, setConsentPd] = useState(false);
  const [consentNotify, setConsentNotify] = useState(true);
  const [consentWa, setConsentWa] = useState(true);
  // Рекламные сообщения (D-34): только по явной отметке, по умолчанию выключено.
  const [consentMarketing, setConsentMarketing] = useState(false);
  const [website, setWebsite] = useState(''); // honeypot
  const [quote, setQuote] = useState<Quote | null>(null);
  const [hold, setHold] = useState<HoldResponse | null>(null);
  const [code, setCode] = useState('');
  const [done, setDone] = useState<{ appointment: AppointmentView; manageToken: string | null } | null>(null);
  const [resent, setResent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [wlFrom, setWlFrom] = useState(() => localISODate(data.branch.timezone));
  const [wlTo, setWlTo] = useState(() => localISODate(data.branch.timezone, 7));
  const [wl, setWl] = useState<WaitlistJoin | null>(null);
  const [wlLeft, setWlLeft] = useState(false);
  const formStarted = useRef(Date.now());
  const holdKey = useRef(newIdempotencyKey());
  const holdLeft = useCountdown(hold?.holdExpiresAt ?? null);

  useEffect(() => {
    track(data.slug, 'booking_started');
  }, [data.slug]);

  // выбранный мастер — для услуг, которые он оказывает; остальные услуги — «любой свободный»
  const items = useMemo(
    () =>
      selected.map((serviceId) => ({
        serviceId,
        specialistId: specialist && data.specialists.some((x) => x.id === specialist && x.serviceIds.includes(serviceId)) ? specialist : null,
        ...(seats > 1 ? { seats, together } : {}),
      })),
    [selected, specialist, data.specialists, seats, together],
  );

  useEffect(() => {
    if (!items.length) return setQuote(null);
    api<Quote>(apiPath`/public/branches/${data.slug}/quote`, { method: 'POST', body: { items, promoCode: appliedPromo } })
      .then(setQuote)
      .catch((e) => {
        if (e instanceof ApiError && e.code === 'PROMO_INVALID') {
          setAppliedPromo(undefined);
          setError(e.message);
        }
      });
  }, [items, appliedPromo, data.slug]);


  async function submitHold() {
    setError(null);
    setBusy(true);
    try {
      const r = await api<HoldResponse>(apiPath`/public/branches/${data.slug}/bookings`, {
        method: 'POST',
        idempotencyKey: holdKey.current,
        body: {
          startAt: slot!.startAt,
          items,
          client: { name: name.trim(), phone },
          promoCode: appliedPromo,
          locale: lang,
          consents: { personalData: consentPd, notifications: consentNotify, whatsapp: consentWa, marketing: consentMarketing },
          comment: comment.trim() || undefined,
          utm: savedUtm(),
          visitorSession: analyticsSession() || undefined,
          website: website || undefined,
          formElapsedMs: Date.now() - formStarted.current,
        },
      });
      setHold(r);
      setStep('otp');
    } catch (e) {
      holdKey.current = newIdempotencyKey();
      if (e instanceof ApiError && e.code === 'SLOT_UNAVAILABLE') {
        setSlot(null);
        setReloadSlots((n) => n + 1);
        setStep('select');
      }
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  // Подтверждение по ссылке (D-42): клиент открывает ссылку из сообщения (на этом или другом устройстве),
  // страница записи раз в 3 секунды спрашивает состояние резерва и показывает результат.
  useEffect(() => {
    if (step !== 'otp' || !hold) return;
    let alive = true;
    const tick = async () => {
      try {
        const r = await api<{ status: string }>(apiPath`/public/bookings/${hold.appointmentId}/status`, { method: 'POST', body: { holdToken: hold.holdToken } });
        if (!alive) return;
        if (r.status === 'confirmed') {
          setDone({ appointment: { ...hold.appointment, status: 'confirmed', hold: null }, manageToken: null });
          setStep('done');
        } else if (r.status !== 'pending_otp') {
          setHold(null);
          setSlot(null);
          setReloadSlots((n) => n + 1);
          setStep('select');
          setError(t('holdExpired'));
        }
      } catch {
        /* сеть: попробуем на следующем тике */
      }
    };
    const id = setInterval(tick, 3000);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, [step, hold?.appointmentId]);

  async function resend() {
    if (!hold) return;
    setError(null);
    setResent(false);
    try {
      await api(apiPath`/public/bookings/${hold.appointmentId}/resend-link`, { method: 'POST', body: { holdToken: hold.holdToken } });
      setResent(true);
    } catch (e) {
      setError(errorMessage(e));
    }
  }

  async function extend() {
    if (!hold) return;
    try {
      const r = await api<{ holdExpiresAt: string }>(apiPath`/public/bookings/${hold.appointmentId}/extend`, { method: 'POST', body: { holdToken: hold.holdToken } });
      setHold({ ...hold, holdExpiresAt: r.holdExpiresAt, appointment: { ...hold.appointment, hold: { expiresAt: r.holdExpiresAt, extensionCount: 1 } } });
    } catch (e) {
      setError(errorMessage(e));
    }
  }

  // ---------- лист ожидания (§9) ----------
  async function joinWaitlist() {
    setError(null);
    setBusy(true);
    try {
      const sps = [...new Set(items.map((i) => i.specialistId ?? null))];
      const r = await api<WaitlistJoin>(apiPath`/public/branches/${data.slug}/waitlist`, {
        method: 'POST',
        body: {
          items: selected.map((serviceId) => ({ serviceId })),
          specialistId: sps.length === 1 ? sps[0] : null,
          dateFrom: wlFrom,
          dateTo: wlTo,
          client: { name: name.trim(), phone },
          locale: lang,
          consents: { personalData: consentPd, notifications: consentNotify, whatsapp: consentWa },
          website: website || undefined,
          formElapsedMs: Date.now() - formStarted.current,
        },
      });
      setWl(r);
      setCode('');
      setStep('waitlistOtp');
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  async function confirmWaitlist() {
    if (!wl) return;
    setError(null);
    setBusy(true);
    try {
      await api(apiPath`/public/waitlist/${wl.entryId}/confirm`, { method: 'POST', body: { token: wl.token, code } });
      setStep('waitlistDone');
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  async function resendWaitlist() {
    if (!wl) return;
    setError(null);
    try {
      await api(apiPath`/public/waitlist/${wl.entryId}/resend-otp`, { method: 'POST', body: { token: wl.token } });
    } catch (e) {
      setError(errorMessage(e));
    }
  }

  async function leaveWaitlist() {
    if (!wl) return;
    setError(null);
    try {
      await api(apiPath`/public/waitlist/${wl.entryId}/cancel`, { method: 'POST', body: { token: wl.token } });
      setWlLeft(true);
    } catch (e) {
      setError(errorMessage(e));
    }
  }

  const steps: Array<{ key: Step; label: PublicKey }> = [
    { key: 'select', label: 'step3' },
    { key: 'details', label: 'step4' },
    { key: 'otp', label: 'step5' },
  ];
  const stepIndex = steps.findIndex((s) => s.key === step);

  if (!data.availability.bookingEnabled) {
    return (
      <div className={`${themeClass} flex min-h-screen items-center justify-center p-6 text-center`} style={style}>
        <div className="max-w-sm">
          <h1 className="tpl-heading text-2xl">{t('closedTitle')}</h1>
          <p className="tpl-muted mt-2">{t('closedText')}</p>
          <Link className="tpl-link mt-4 inline-block" href={`/${lang}/b/${data.slug}`}>{t('back')}</Link>
        </div>
      </div>
    );
  }

  /* — Общие элементы формы (§6.9): поля .tpl-input с подписью сверху, свои чекбоксы .tpl-check — */
  const fieldLabel = 'mb-1.5 block text-sm font-medium';
  const backBtn = (onClick: () => void) => (
    <button type="button" onClick={onClick} className="tpl-btn-outline tpl-r h-12 flex-1 px-4 font-semibold transition-[background-color,border-color] duration-(--dur-1)">
      {t('back')}
    </button>
  );
  const privacyLink = (
    <a href="/legal/privacy" target="_blank" className="tpl-link inline-flex items-center align-middle" aria-label={t('privacy')}>
      <ArrowUpRight className="size-4" strokeWidth={1.75} aria-hidden />
    </a>
  );
  const check = (props: { checked: boolean; onChange: (v: boolean) => void; testId?: string; required?: boolean; children: ReactNode }) => (
    <label className="flex cursor-pointer items-start gap-3 text-sm">
      <input type="checkbox" required={props.required} checked={props.checked} onChange={(e) => props.onChange(e.target.checked)} className="tpl-check mt-px" data-testid={props.testId} />
      <span>{props.children}</span>
    </label>
  );

  const Summary = () =>
    quote ? (
      <div className="tpl-surface tpl-border tpl-dock sticky bottom-0 -mx-4 mt-6 flex items-center justify-between gap-3 border-t px-4 pt-3 text-sm lg:mx-0 lg:mt-8 lg:rounded-none lg:border-t lg:px-0 lg:pb-3">
        <span className="tpl-label">{t('duration')} · {minutesLabel(quote.durationMinutes, lang)}</span>
        <span className="text-right">
          {quote.saleDiscountTotal + quote.promoDiscountTotal > 0 && <s className="tpl-muted mr-2">{money(quote.baseTotal)}</s>}
          <span className="tpl-price text-base">{t('total')}: {money(quote.totalPrice)}</span>
        </span>
      </div>
    ) : null;

  const stepLabels: PublicKey[] = ['stepSelect', 'step4', 'step5'];

  return (
    // overflow-x-clip: сдвиг нового шага на 12 px (animate-step) не даёт горизонтальной прокрутки; clip не ломает sticky
    <div className={`${themeClass} min-h-screen overflow-x-clip`} style={style}>
      <div className={`mx-auto px-4 pt-4 pb-10 ${step === 'select' ? 'max-w-5xl' : 'max-w-xl'}`}>
        <div className="mb-4 flex items-center justify-between">
          <Link href={`/${lang}/b/${data.slug}`} className="tpl-primary inline-flex min-h-11 items-center gap-2 text-sm font-medium">
            <ArrowLeft className="size-4 shrink-0" strokeWidth={1.75} aria-hidden />
            {data.branch.name}
          </Link>
        </div>
        {stepIndex >= 0 && (
          <div className="mb-6">
            <ol className="flex gap-1.5" aria-label="progress">
              {steps.map((s, i) => (
                <li key={s.key} className="tpl-r-sm h-1.5 flex-1 overflow-hidden" style={{ background: 'var(--tpl-line)' }} title={t(s.label)}>
                  {i <= stepIndex && <span key={`${s.key}-${i === stepIndex ? step : 'done'}`} className={`block h-full w-full ${i === stepIndex ? 'tpl-progress-fill' : ''}`} style={i < stepIndex ? { background: 'var(--tpl-primary)' } : undefined} />}
                </li>
              ))}
            </ol>
            <p className="tpl-label mt-2">
              {t('stepOf').replace('{n}', String(stepIndex + 1)).replace('{m}', String(steps.length))} · {t(stepLabels[stepIndex]!)}
            </p>
          </div>
        )}
        {error && (
          <div role="alert" className="tpl-alert mb-5 flex items-start gap-2.5 px-4 py-3 text-sm">
            <CircleAlert className="tpl-error mt-0.5 size-4 shrink-0" strokeWidth={1.75} aria-hidden />
            <span>{error}</span>
          </div>
        )}

        {step === 'select' && (
          <BookingSelect
            data={data}
            selected={selected}
            onSelectedChange={setSelected}
            specialist={specialist}
            onSpecialistChange={setSpecialist}
            slot={slot}
            onSlotChange={setSlot}
            date={date}
            onDateChange={setDate}
            items={items}
            seats={seats}
            onSeatsChange={setSeats}
            together={together}
            onTogetherChange={setTogether}
            reloadToken={reloadSlots}
            quote={quote}
            onContinue={() => {
              setError(null);
              setStep('details');
            }}
            onWaitlist={
              data.availability.waitlistEnabled
                ? () => {
                    setError(null);
                    setStep('waitlist');
                  }
                : undefined
            }
          />
        )}

        {step === 'waitlist' && (
          <form
            className="animate-step"
            onSubmit={(e) => {
              e.preventDefault();
              void joinWaitlist();
            }}
          >
            <h1 className="tpl-heading mb-2 text-3xl">{t('waitlistTitle')}</h1>
            <p className="tpl-muted mb-5 text-sm">{t('waitlistText')}</p>
            <div className="tpl-card tpl-border mb-5 border p-4 text-sm">
              {selected.map((sid) => {
                const svc = data.services.find((s) => s.id === sid);
                const spId = items.find((i) => i.serviceId === sid)?.specialistId;
                const sp = spId ? data.specialists.find((x) => x.id === spId) : null;
                return <div key={sid} className="font-semibold">{svc?.name}{sp ? ` · ${sp.name}` : ''}</div>;
              })}
            </div>
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className={fieldLabel}>{t('waitlistFrom')}</span>
                  <input type="date" required value={wlFrom} min={localISODate(data.branch.timezone)} onChange={(e) => setWlFrom(e.target.value)} className="tpl-input" data-testid="wl-from" />
                </label>
                <label className="block">
                  <span className={fieldLabel}>{t('waitlistTo')}</span>
                  <input type="date" required value={wlTo} min={wlFrom} onChange={(e) => setWlTo(e.target.value)} className="tpl-input" data-testid="wl-to" />
                </label>
              </div>
              <label className="block">
                <span className={fieldLabel}>{t('name')}</span>
                <input required value={name} onChange={(e) => setName(e.target.value)} autoComplete="given-name" className="tpl-input" data-testid="wl-name" />
              </label>
              <label className="block">
                <span className={fieldLabel}>{t('phone')}</span>
                <input required type="tel" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+7 7__ ___ __ __" autoComplete="tel" className="tpl-input font-mono" data-testid="wl-phone" />
              </label>
              <input tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} name="website" aria-hidden="true" className="absolute left-[-9999px] h-0 w-0 opacity-0" />
              {check({ checked: consentPd, onChange: setConsentPd, testId: 'wl-consent', required: true, children: <>{t('consentPd')} {privacyLink}</> })}
              {check({ checked: consentNotify, onChange: setConsentNotify, children: t('consentNotify') })}
              {check({ checked: consentWa, onChange: setConsentWa, children: t('consentWa') })}
            </div>
            <div className="mt-6 flex gap-2">
              {backBtn(() => setStep('select'))}
              <button type="submit" disabled={busy || !consentPd || !selected.length} className="tpl-btn tpl-r h-12 flex-1 px-4 font-semibold" data-testid="wl-get-code">{t('getCode')}</button>
            </div>
          </form>
        )}

        {step === 'waitlistOtp' && wl && (
          <form
            className="animate-step"
            onSubmit={(e) => {
              e.preventDefault();
              void confirmWaitlist();
            }}
          >
            <h1 className="tpl-heading mb-2 text-3xl">{t('waitlistTitle')}</h1>
            <p className="tpl-muted mb-5 text-sm">{t('codeSent')} <span className="font-mono whitespace-nowrap">{phone}</span></p>
            <input
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
              inputMode="numeric"
              autoComplete="one-time-code"
              placeholder="••••••"
              aria-label={t('code')}
              className="tpl-input text-center font-mono text-2xl tracking-[0.5em]"
              data-testid="wl-otp"
            />
            <button type="submit" disabled={busy || code.length !== 6} className="tpl-btn tpl-r mt-4 h-12 w-full px-4 font-semibold" data-testid="wl-confirm">{t('waitlistConfirm')}</button>
            <div className="mt-3 text-sm">
              <button type="button" onClick={() => void resendWaitlist()} className="tpl-link min-h-11 sm:min-h-0">{t('resend')}</button>
            </div>
          </form>
        )}

        {step === 'waitlistDone' && (
          <section className="animate-rise text-center" data-testid="waitlist-done">
            <CircleCheck className="tpl-primary mx-auto mb-3 size-10" strokeWidth={1.75} aria-hidden />
            <h1 className="tpl-heading text-3xl">{wlLeft ? t('waitlistLeft') : t('waitlistDone')}</h1>
            {!wlLeft && <p className="tpl-muted mt-2 text-sm">{t('waitlistDoneText')}</p>}
            <div className="tpl-card tpl-border mt-6 border p-4 text-left text-sm">
              {selected.map((sid) => <div key={sid} className="font-semibold">{data.services.find((s) => s.id === sid)?.name}</div>)}
              <div className="tpl-label mt-1 tabular-nums">{wlFrom} — {wlTo}</div>
            </div>
            <div className="mt-6 flex flex-col items-center gap-3">
              <Link href={`/${lang}/b/${data.slug}`} className="tpl-btn tpl-r inline-flex h-12 items-center px-6 font-semibold">{t('back')}</Link>
              {!wlLeft && <button type="button" onClick={() => void leaveWaitlist()} className="tpl-link min-h-11 text-sm sm:min-h-0">{t('waitlistLeave')}</button>}
            </div>
          </section>
        )}

        {step === 'details' && (
          <form
            className="animate-step"
            onSubmit={(e) => {
              e.preventDefault();
              void submitHold();
            }}
          >
            <h1 className="tpl-heading mb-5 text-3xl">{t('step4')}</h1>
            <div className="space-y-4">
              <label className="block">
                <span className={fieldLabel}>{t('name')}</span>
                <input required value={name} onChange={(e) => setName(e.target.value)} autoComplete="given-name" className="tpl-input" data-testid="name" />
              </label>
              <label className="block">
                <span className={fieldLabel}>{t('phone')}</span>
                <input required type="tel" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+7 7__ ___ __ __" autoComplete="tel" className="tpl-input font-mono" data-testid="phone" />
              </label>
              <label className="block">
                <span className={fieldLabel}>{t('comment')}</span>
                <textarea value={comment} onChange={(e) => setComment(e.target.value)} rows={2} maxLength={1000} className="tpl-input" />
              </label>
              <div className="flex gap-2">
                <input value={promo} onChange={(e) => setPromo(e.target.value.toUpperCase())} placeholder={t('promoCode')} aria-label={t('promoCode')} className="tpl-input min-w-0 flex-1 font-mono" />
                <button
                  type="button"
                  onClick={() => {
                    setError(null);
                    setAppliedPromo(promo.trim() || undefined);
                  }}
                  className="tpl-btn-outline tpl-r-sm shrink-0 px-4 text-sm font-semibold transition-[background-color,border-color] duration-(--dur-1)"
                >
                  {t('apply')}
                </button>
              </div>
              {/* honeypot для ботов — скрыт от людей */}
              <input tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} name="website" aria-hidden="true" className="absolute left-[-9999px] h-0 w-0 opacity-0" />
              <div className="space-y-3 pt-1">
                {check({ checked: consentPd, onChange: setConsentPd, testId: 'consent', required: true, children: <>{t('consentPd')} {privacyLink}</> })}
                {check({ checked: consentNotify, onChange: setConsentNotify, children: t('consentNotify') })}
                {check({ checked: consentWa, onChange: setConsentWa, children: t('consentWa') })}
                {check({ checked: consentMarketing, onChange: setConsentMarketing, testId: 'consent-marketing', children: t('consentMarketing') })}
              </div>
            </div>
            <Summary />
            {/* Почему кнопка не нажимается — строкой над ней, пока не отмечено обязательное согласие */}
            {!consentPd && (
              <p id="consent-hint" className="tpl-muted mt-4 text-sm">
                {t('consentRequired')}
              </p>
            )}
            <div className="mt-4 flex gap-2">
              {backBtn(() => setStep('select'))}
              <button type="submit" disabled={busy || !consentPd} aria-describedby={!consentPd ? 'consent-hint' : undefined} className="tpl-btn tpl-r h-12 flex-1 px-4 font-semibold" data-testid="get-code">{t('getLink')}</button>
            </div>
          </form>
        )}

        {step === 'otp' && hold && (
          <section className="animate-step" data-testid="link-sent">
            <h1 className="tpl-heading mb-2 text-3xl">{t('linkSentTitle')}</h1>
            <div className="tpl-card tpl-border mt-4 flex items-start gap-3 border p-4 text-sm">
              <MessageCircle className="tpl-primary mt-0.5 size-6 shrink-0" strokeWidth={1.75} aria-hidden />
              <div>
                <p>
                  {t('linkSent')} <b className="font-mono whitespace-nowrap">{hold.appointment.client.phone}</b>
                </p>
                <p className="tpl-muted mt-1">{t('linkSentHint')}</p>
              </div>
            </div>
            {hold.testInbox && DEV_INBOX_ENABLED && (
              <div className="tpl-dashed tpl-r-sm mt-4 p-3 text-sm" data-testid="test-mode">
                <p className="tpl-label mb-1">{t('testModeTitle')}</p>
                <p>
                  {t('testModeText')}{' '}
                  <a href={`/dev/phone?phone=${encodeURIComponent(hold.appointment.client.phone)}`} target="_blank" rel="noreferrer" className="tpl-link inline-flex items-center gap-1 font-semibold" data-testid="open-test-phone">
                    {t('openTestPhone')}
                    <ArrowUpRight className="size-4" strokeWidth={1.75} aria-hidden />
                  </a>
                </p>
              </div>
            )}
            <div className="tpl-soft tpl-r mt-4 flex items-center gap-3 p-4 text-sm">
              <span className="relative flex h-3 w-3">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[var(--tpl-primary)] opacity-60" />
                <span className="relative inline-flex h-3 w-3 rounded-full bg-[var(--tpl-primary)]" />
              </span>
              <span className="flex-1">{t('waitingConfirm')}</span>
              <span className={`font-mono tabular-nums ${holdLeft < 60 ? 'tpl-error' : 'tpl-muted'}`}>
                {holdLeft > 0 ? `${Math.floor(holdLeft / 60)}:${String(holdLeft % 60).padStart(2, '0')}` : t('holdExpired')}
              </span>
            </div>
            <div className="tpl-card tpl-border mt-4 border p-4 text-sm">
              <div className="font-semibold">{dateTime(hold.appointment.startAt, data.branch.timezone, lang)}</div>
              {hold.appointment.items.map((i) => (
                <div key={i.id} className="tpl-muted">
                  {i.serviceName}
                  {i.seats && i.seats > 1 ? ` × ${i.seats}` : ''}
                  {i.specialistName ? ` · ${i.specialistName}` : ''}
                  {i.places?.length ? ` · ${i.places.join(', ')}` : ''}
                </div>
              ))}
              <div className="tpl-price mt-2">{t('total')}: {money(hold.appointment.price.total)}</div>
            </div>
            {resent && <p className="tpl-muted mt-3 text-sm">{t('linkResent')}</p>}
            <div className="mt-3 flex flex-wrap justify-between gap-2 text-sm">
              <button type="button" onClick={() => void resend()} className="tpl-link min-h-11 sm:min-h-0" data-testid="resend-link">{t('resendLink')}</button>
              {hold.appointment.hold?.extensionCount === 0 && <button type="button" onClick={() => void extend()} className="tpl-link min-h-11 sm:min-h-0">{t('extend')}</button>}
            </div>
          </section>
        )}

        {step === 'done' && done && (
          <section className="mx-auto max-w-md animate-rise" data-testid="booking-done">
            <div className="tpl-card tpl-border ticket border text-center" style={{ '--cut': '62%' } as CSSProperties}>
              <div className="px-6 pt-7 pb-6">
                <CircleCheck className="tpl-primary mx-auto size-7" strokeWidth={1.75} aria-hidden />
                <h1 className="tpl-heading mt-2 text-2xl">{t('success')}</h1>
                <p className="mt-4 font-mono text-5xl leading-none font-medium tabular-nums">{timeOnly(done.appointment.startAt, data.branch.timezone)}</p>
                <p className="tpl-label mt-2">{dateOnly(done.appointment.startAt, data.branch.timezone, lang)}</p>
                <div className="mt-4 space-y-0.5 text-sm">
                  {done.appointment.items.map((i) => (
                    <div key={i.id}>
                      <span className="font-semibold">{i.serviceName}</span>
                      {i.specialistName ? <span className="tpl-muted"> · {i.specialistName}</span> : null}
                    </div>
                  ))}
                  {data.branch.address && <div className="tpl-muted">{data.branch.address}</div>}
                </div>
              </div>
              <div className="tpl-tear mx-6" aria-hidden />
              <div className="px-6 pt-4 pb-6">
                <p className="tpl-price text-lg">{money(done.appointment.price.total)}</p>
                <p className="tpl-muted mt-2 text-sm">{t('successText')}</p>
              </div>
            </div>
            <div className="mt-6 text-center">
              {done.manageToken ? (
                <Link href={`/${lang}/manage/${done.manageToken}`} className="tpl-btn tpl-r inline-flex h-12 items-center px-6 font-semibold" data-testid="manage-link">{t('manageLink')}</Link>
              ) : (
                <p className="tpl-muted text-sm" data-testid="manage-in-message">{t('manageInMessage')}</p>
              )}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
