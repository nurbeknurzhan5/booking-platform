'use client';

import Link from 'next/link';
import { useState, type CSSProperties } from 'react';
import { Check, Palette, PenLine } from 'lucide-react';
import { useOrg } from '@/components/dashboard/OrgContext';
import { useApi } from '@/lib/hooks';
import { useT } from '@/lib/i18n-dashboard';
import { api, errorMessage } from '@/lib/api';
import { Alert, Badge, Button, EmptyState, Modal, PageHeader, Segmented, SkeletonCards, Tabs, cx } from '@/components/ui';
import { BrowserFrame, linkButton } from '@/components/Marketing';
import { apiPath } from '@/lib/api-path';

interface Scheme {
  key: string;
  name: string;
  primary: string;
  accent: string;
  background: string;
  surface: string;
  text: string;
}
interface Theme {
  id: string;
  key: string;
  name: string;
  description: string | null;
  isNew: boolean;
  config: { layout: string; tags?: string[]; colorSchemes: Scheme[]; bookingButtonPositions: string[] };
}
interface Editor {
  page: { publishedPublicationId: string | null; moderationBlocked: boolean };
  draft: { content: unknown; templateId: string; colorScheme: string; bookingButtonPosition: string; primaryLocale: string };
}

type Filter = 'all' | 'recommended' | 'new';

/** Живой предпросмотр страницы филиала в теме: настоящая страница в iframe, уменьшенная до карточки. */
function ThemePreview({ src, mobile }: { src: string; mobile?: boolean }) {
  return mobile ? (
    // телефон: экран 375 px уменьшен до 280 (рамка 300 − 2×10)
    <div className="relative mx-auto h-140 w-75 overflow-hidden rounded-3xl border-10 border-ink bg-surface shadow-lg">
      <iframe title="preview" src={src} loading="lazy" className="pointer-events-none absolute top-0 left-0 h-[700px] w-[375px] origin-top-left scale-[0.746]" />
    </div>
  ) : (
    // карточка: страница рендерится в 1/0.3 ширины рамки и уменьшается до неё — масштаб не зависит от ширины колонки
    <div className="relative aspect-[16/10] overflow-hidden bg-paper-2">
      <iframe title="preview" src={src} loading="lazy" tabIndex={-1} className="pointer-events-none absolute top-0 left-0 h-[333.34%] w-[333.34%] origin-top-left scale-30" />
    </div>
  );
}

/**
 * Магазин оформлений (задача 23): каталог тем для публичной страницы и онлайн-записи. Каталог ведёт администратор
 * платформы — новые темы появляются с меткой «Новинка». Живой предпросмотр показывает страницу филиала владельца.
 */
export default function ThemesPage() {
  const { base, org, branch, can, canManage } = useOrg();
  const { t } = useT();
  const themes = useApi<Theme[]>(apiPath`/templates`);
  const orgInfo = useApi<{ businessCategory: { code: string } | null }>(base);
  const editor = useApi<Editor>(branch ? apiPath`${base}/branches/${branch.id}/page` : null);
  const [filter, setFilter] = useState<Filter>('all');
  const [scheme, setScheme] = useState<Record<string, string>>({});
  const [open, setOpen] = useState<Theme | null>(null);
  const [device, setDevice] = useState<'desktop' | 'mobile'>('desktop');
  const [msg, setMsg] = useState<{ ok?: string; err?: string }>({});
  const [busy, setBusy] = useState<string | null>(null);

  if (!branch) return <EmptyState icon={Palette} title={t('noBranchSelected')} />;
  const canEdit = can('pages.edit', branch.id) && canManage;
  const category = orgInfo.data?.businessCategory?.code;
  const current = editor.data?.draft;
  const recommended = (x: Theme) => !!category && !!x.config.tags?.includes(category);
  // «Новинка» выделяет тему только среди старых: если новые все (каталог моложе 30 дней), метка ничего не различает.
  const showNewBadge = (themes.data ?? []).some((x) => !x.isNew);
  const list = (themes.data ?? []).filter((x) => (filter === 'new' ? x.isNew : filter === 'recommended' ? recommended(x) : true));
  const schemeOf = (x: Theme) => scheme[x.id] ?? (current?.templateId === x.id ? current.colorScheme : x.config.colorSchemes[0]!.key);
  const previewSrc = (x: Theme, dev: 'desktop' | 'mobile' = 'desktop') => `/preview/${org.id}/${branch.id}?device=${dev}&templateId=${x.id}&colorScheme=${schemeOf(x)}`;

  async function apply(x: Theme) {
    if (!editor.data) return;
    setBusy(x.id);
    setMsg({});
    try {
      const d = editor.data.draft;
      await api(apiPath`${base}/branches/${branch!.id}/page/draft`, {
        method: 'PUT',
        body: {
          content: d.content,
          templateId: x.id,
          colorScheme: schemeOf(x),
          bookingButtonPosition: x.config.bookingButtonPositions.includes(d.bookingButtonPosition) ? d.bookingButtonPosition : x.config.bookingButtonPositions[0],
          primaryLocale: d.primaryLocale,
        },
      });
      if (confirm(t('themePublishNow'))) {
        await api(apiPath`${base}/branches/${branch!.id}/page/publish`, { method: 'POST' });
        setMsg({ ok: `${x.name}: ${t('themePublished')}` });
      } else setMsg({ ok: `${x.name}: ${t('themeSavedDraft')}` });
      setOpen(null);
      await editor.reload();
    } catch (e) {
      setMsg({ err: errorMessage(e) });
    } finally {
      setBusy(null);
    }
  }

  const SchemeDots = ({ x }: { x: Theme }) => (
    <div className="flex flex-wrap gap-3">
      {x.config.colorSchemes.map((s) => {
        const on = schemeOf(x) === s.key;
        return (
          <button
            key={s.key}
            type="button"
            title={s.name}
            aria-label={s.name}
            aria-pressed={on}
            onClick={() => setScheme({ ...scheme, [x.id]: s.key })}
            className={cx(
              'focus-ring relative size-5.5 rounded-full transition-transform duration-(--dur-2) ease-out hover:scale-110 active:scale-95',
              'max-sm:after:absolute max-sm:after:-inset-2.5', // область нажатия 42 px на телефоне
              on ? 'ring-2 ring-ink ring-offset-2 ring-offset-surface' : 'ring-1 ring-ink/20',
            )}
            // образец схемы: цвет кнопок и фон страницы с жёсткой границей (не декоративный градиент)
            style={{ background: `linear-gradient(135deg, ${s.primary} 0 50%, ${s.background} 50% 100%)` }}
          />
        );
      })}
    </div>
  );
  const initialLoading = (themes.loading && !themes.data) || (editor.loading && !editor.data);

  return (
    <div>
      <PageHeader
        title={t('themesTitle')}
        subtitle={t('themesSubtitle')}
        actions={
          <Link href={`/dashboard/${org.id}/branches/${branch.id}/page-editor`} className={linkButton('secondary')}>
            <PenLine className="size-4 text-ink-3" strokeWidth={1.75} aria-hidden />
            {t('editPage')}
          </Link>
        }
      />
      <div className="mb-4 space-y-3 empty:hidden">
        <Alert>{msg.err}</Alert>
        {msg.ok && <Alert tone="green">{msg.ok}</Alert>}
      </div>
      <Tabs<Filter> value={filter} onChange={setFilter} items={(['all', 'recommended', 'new'] as Filter[]).map((f) => ({ value: f, label: t(`themeFilter_${f}` as 'themeFilter_all') }))} />
      {initialLoading ? (
        <SkeletonCards count={4} className="md:grid-cols-2 lg:grid-cols-2" />
      ) : (
        <div className="grid gap-5 md:grid-cols-2" data-testid="theme-store">
          {list.map((x, i) => {
            const isCurrent = current?.templateId === x.id;
            const applied = isCurrent && schemeOf(x) === current?.colorScheme;
            return (
              <article
                key={x.id}
                style={{ '--i': Math.min(i, 3) } as CSSProperties}
                className={cx(
                  'cascade flex min-w-0 flex-col rounded-xl border bg-surface p-3 transition-[transform,box-shadow,border-color] duration-(--dur-2) ease-out hover:-translate-y-0.5 hover:shadow-md',
                  isCurrent ? 'border-ultra-600 ring-1 ring-ultra-600' : 'border-line hover:border-line-strong',
                )}
                data-testid={`theme-${x.key}`}
              >
                <button type="button" className="focus-ring block w-full rounded-lg text-left" onClick={() => setOpen(x)} aria-label={`${t('preview')}: ${x.name}`}>
                  <BrowserFrame className="rounded-lg">
                    <ThemePreview src={previewSrc(x)} />
                  </BrowserFrame>
                </button>
                <div className="flex flex-1 flex-col px-1 pt-4 pb-1 sm:px-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="mr-1 font-display text-xl font-semibold tracking-snug text-ink">{x.name}</h3>
                    {isCurrent && (
                      <span className="inline-flex h-6 items-center gap-1.5 rounded-sm bg-saffron px-2 text-xs font-medium whitespace-nowrap text-ink">
                        <span className="size-1.5 rounded-full bg-ink" aria-hidden />
                        {t('themeCurrent')}
                      </span>
                    )}
                    {recommended(x) && (
                      <span className="inline-flex h-6 items-center rounded-sm border border-ultra-600 px-2 text-xs font-medium whitespace-nowrap text-ultra-700">{t('themeRecommended')}</span>
                    )}
                    {showNewBadge && x.isNew && <Badge>{t('themeNew')}</Badge>}
                  </div>
                  {x.description && <p className="mt-1.5 text-sm text-ink-2">{x.description}</p>}
                  <div className="mt-auto flex flex-wrap items-center justify-between gap-x-4 gap-y-3 pt-4">
                    <SchemeDots x={x} />
                    <div className="flex gap-2">
                      <Button size="sm" variant="secondary" onClick={() => setOpen(x)}>{t('preview')}</Button>
                      {canEdit && (
                        <Button size="sm" loading={busy === x.id} onClick={() => apply(x)} disabled={applied} data-testid={`apply-${x.key}`}>
                          {applied ? (
                            <>
                              <Check className="size-4" strokeWidth={2} aria-hidden />
                              <span className="sr-only">{t('themeCurrent')}</span>
                            </>
                          ) : (
                            t('themeApply')
                          )}
                        </Button>
                      )}
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
          {list.length === 0 && <EmptyState icon={Palette} title={t('empty')} className="md:col-span-2" />}
        </div>
      )}

      <Modal open={!!open} onClose={() => setOpen(null)} title={open?.name ?? ''} wide>
        {open && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <SchemeDots x={open} />
              <Segmented
                value={device}
                onChange={setDevice}
                label={t('preview')}
                items={[
                  { value: 'desktop', label: t('desktop') },
                  { value: 'mobile', label: t('mobile') },
                ]}
              />
            </div>
            {device === 'mobile' ? (
              <ThemePreview src={previewSrc(open, 'mobile')} mobile />
            ) : (
              <BrowserFrame className="rounded-lg">
                <div className="relative aspect-[16/10] overflow-hidden bg-paper-2">
                  <iframe title="preview" src={previewSrc(open)} className="absolute top-0 left-0 h-[200%] w-[200%] origin-top-left scale-50" />
                </div>
              </BrowserFrame>
            )}
            {canEdit && (
              <div className="flex justify-end">
                <Button loading={busy === open.id} onClick={() => apply(open)}>{t('themeApply')}</Button>
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
