import { promises as fs } from 'node:fs';
import path from 'node:path';
import { notFound } from 'next/navigation';
import type { ReactNode } from 'react';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { Wordmark } from '@/components/Brand';
import { pt } from '@/lib/i18n-public';

const DOCS = { privacy: 'privacy.md', terms: 'terms.md', processing: 'processing.md' } as const;

export function generateStaticParams() {
  return Object.keys(DOCS).map((doc) => ({ doc }));
}

/** Минимальный рендер собственного markdown (заголовки, абзацы, списки, таблицы, цитаты). */
function render(md: string): ReactNode[] {
  const out: ReactNode[] = [];
  const lines = md.split(/\r?\n/);
  let i = 0;
  while (i < lines.length) {
    const l = lines[i]!;
    if (!l.trim()) { i++; continue; }
    if (l.startsWith('# ')) out.push(<h1 key={i} className="mb-6 font-display-tight text-3xl text-ink sm:text-4xl">{l.slice(2)}</h1>);
    else if (l.startsWith('## ')) out.push(<h2 key={i} className="mt-10 mb-3 text-xl font-semibold text-ink">{l.slice(3)}</h2>);
    else if (l.startsWith('> ')) out.push(<p key={i} className="my-6 rounded-lg border-l-3 border-warning bg-warning-tint px-4 py-3 text-sm/6 text-ink">{l.slice(2)}</p>);
    else if (/^\s*(-|\d+\.)\s/.test(l)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*(-|\d+\.)\s/.test(lines[i]!)) items.push(lines[i++]!.replace(/^\s*(-|\d+\.)\s/, ''));
      out.push(<ul key={`u${i}`} className="my-4 list-disc space-y-2 pl-6 marker:text-ink-3">{items.map((t, k) => <li key={k}>{t}</li>)}</ul>);
      continue;
    } else if (l.startsWith('|')) {
      const rows: string[][] = [];
      while (i < lines.length && lines[i]!.startsWith('|')) {
        const cells = lines[i++]!.split('|').slice(1, -1).map((c) => c.trim());
        if (!cells.every((c) => /^-+$/.test(c))) rows.push(cells);
      }
      out.push(
        <div key={`t${i}`} className="my-6 overflow-x-auto rounded-xl border border-line bg-surface">
          <table className="min-w-full text-sm">
            <tbody className="divide-y divide-line">{rows.map((r, k) => <tr key={k} className={k === 0 ? 'bg-paper-2' : undefined}>{r.map((c, j) => <td key={j} className={`px-3 py-2.5 align-top ${k === 0 ? 'font-semibold text-ink' : 'text-ink-2'}`}>{c.replace(/`/g, '')}</td>)}</tr>)}</tbody>
          </table>
        </div>,
      );
      continue;
    } else out.push(<p key={i} className="my-4">{l}</p>);
    i++;
  }
  return out;
}

export default async function LegalPage({ params }: { params: Promise<{ doc: string }> }) {
  const { doc } = await params;
  const file = DOCS[doc as keyof typeof DOCS];
  if (!file) notFound();
  const md = await fs.readFile(path.join(process.cwd(), 'content', 'legal', file), 'utf8');
  return (
    <main className="min-h-dvh bg-paper text-ink">
      <header className="border-b border-line">
        <div className="mx-auto flex max-w-site items-center justify-between gap-3 px-5 py-3 sm:px-8">
          <Link href="/" aria-label={pt('ru', 'brandHome')} className="focus-ring -m-1 inline-flex min-h-11 items-center rounded-lg p-1">
            <Wordmark markSize={28} />
          </Link>
          <Link href="/" className="focus-ring group inline-flex min-h-11 items-center gap-1.5 rounded-lg px-2 text-sm text-ink-2 hover:text-ink">
            <ArrowLeft className="size-4 transition-transform duration-(--dur-2) ease-out group-hover:-translate-x-0.5" strokeWidth={1.75} aria-hidden />
            На главную
          </Link>
        </div>
      </header>
      {/* Длинный текст: колонка 68 знаков, 16/1.7 (бриф §7.3). Текст документов не меняется. */}
      <article className="mx-auto max-w-prose px-5 py-12 text-base leading-prose wrap-break-word text-ink-2 sm:py-16">{render(md)}</article>
    </main>
  );
}
