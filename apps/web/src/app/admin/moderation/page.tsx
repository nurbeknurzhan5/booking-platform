'use client';

import { useState } from 'react';
import { useApi } from '@/lib/hooks';
import { useT } from '@/lib/i18n-dashboard';
import { api, errorMessage } from '@/lib/api';
import { Alert, Badge, Button, Card, PageHeader, SkeletonRows, Stars, Table, Tabs, Td, statusTone } from '@/components/ui';
import { apiPath } from '@/lib/api-path';

interface PageRow {
  id: string;
  status: string;
  moderationBlocked: boolean;
  moderationReason: string | null;
  branch: { name: string; slug: string; organization: { name: string } };
}
interface ReviewRow {
  id: string;
  rating: number;
  text: string | null;
  status: string;
  reportReason: string | null;
  reportedAt: string | null;
  branch: { name: string; slug: string };
}

/** Модерация публичного контента и отзывов с фиксацией причины (§13.8, §14). */
export default function Moderation() {
  const { t, st } = useT();
  const [tab, setTab] = useState<'pages' | 'reviews'>('pages');
  const pages = useApi<PageRow[]>(apiPath`/admin/pages`);
  const reviews = useApi<ReviewRow[]>(apiPath`/admin/reviews`);
  const [error, setError] = useState<string | null>(null);
  const run = async (fn: () => Promise<unknown>) => {
    setError(null);
    try {
      await fn();
      await Promise.all([pages.reload(), reviews.reload()]);
    } catch (e) {
      setError(errorMessage(e));
    }
  };
  return (
    <div>
      <PageHeader title={t('moderation')} />
      <Alert>{error}</Alert>
      <Tabs value={tab} onChange={setTab} items={[{ value: 'pages', label: t('pages') }, { value: 'reviews', label: t('reviews') }]} />
      <Card>
        {tab === 'pages' && (pages.loading ? <SkeletonRows /> : (
          <Table head={[t('organization'), t('branch'), t('status'), t('moderation'), '']}>
            {(pages.data ?? []).map((p) => (
              <tr key={p.id}>
                <Td>{p.branch.organization.name}</Td>
                <Td><a className="text-brand-700 underline" href={`/ru/b/${p.branch.slug}`} target="_blank" rel="noreferrer">{p.branch.name}</a></Td>
                <Td><Badge tone={statusTone(p.status)}>{st(p.status)}</Badge></Td>
                <Td>{p.moderationBlocked ? <Badge tone="red">{p.moderationReason}</Badge> : '—'}</Td>
                <Td>
                  <Button size="sm" variant={p.moderationBlocked ? 'secondary' : 'danger'} onClick={() => { const reason = prompt(t('reason')); if (reason) void run(() => api(apiPath`/admin/pages/${p.id}/moderation`, { method: 'POST', body: { blocked: !p.moderationBlocked, reason } })); }}>
                    {p.moderationBlocked ? t('unblock') : t('block')}
                  </Button>
                </Td>
              </tr>
            ))}
          </Table>
        ))}
        {tab === 'reviews' && (reviews.loading ? <SkeletonRows /> : (
          <Table head={[t('branch'), t('rating'), t('description'), t('report'), t('status'), '']}>
            {(reviews.data ?? []).map((r) => (
              <tr key={r.id}>
                <Td>{r.branch.name}</Td>
                <Td><Stars value={r.rating} /></Td>
                <Td className="max-w-xs">{r.text}</Td>
                <Td className="text-xs text-warning">{r.reportReason}</Td>
                <Td><Badge tone={statusTone(r.status)}>{st(r.status)}</Badge></Td>
                <Td>
                  <Button size="sm" variant="secondary" onClick={() => { const reason = prompt(t('reason')); if (reason) void run(() => api(apiPath`/admin/reviews/${r.id}/moderate`, { method: 'POST', body: { status: r.status === 'published' ? 'hidden' : 'published', reason } })); }}>
                    {r.status === 'published' ? t('hideAction') : t('publish')}
                  </Button>
                </Td>
              </tr>
            ))}
          </Table>
        ))}
      </Card>
    </div>
  );
}
