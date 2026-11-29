import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { Wordmark } from '@/components/Brand';
import { pt } from '@/lib/i18n-public';
import { linkButton } from '@/components/Marketing';

/** 404 (бриф §7.3): тёмное окно-арка без света, «404», точный заголовок «Страница не найдена» (e2e), пояснение, «На главную». */
export default function NotFound() {
  return (
    <main className="flex min-h-dvh flex-col bg-paper text-ink">
      <header className="mx-auto w-full max-w-site px-5 py-3 sm:px-8">
        <Link href="/" aria-label={pt('ru', 'brandHome')} className="focus-ring -m-1 inline-flex min-h-11 items-center rounded-lg p-1">
          <Wordmark markSize={28} />
        </Link>
      </header>
      <div className="flex flex-1 items-center justify-center px-5 pt-8 pb-20 text-center">
        <div className="flex max-w-md flex-col items-center">
          {/* Окно не горит: ни одного свободного «окошка» по этому адресу */}
          <span aria-hidden className="arch relative block h-30 w-24 overflow-hidden border border-evening-line bg-evening">
            <span className="absolute inset-y-0 left-1/2 w-px bg-evening-line" />
            <span className="absolute inset-x-0 top-3/5 h-px bg-evening-line" />
          </span>
          <p className="mono-label mt-6 text-ink-3">404</p>
          <h1 className="mt-2 font-display-tight text-3xl text-ink sm:text-4xl">Страница не найдена</h1>
          <p className="mt-3 text-ink-2">Возможно, ссылка устарела или заведение сменило адрес.</p>
          <Link href="/" className={linkButton('secondary', 'md', 'mt-8')}>
            <ArrowLeft className="size-4 shrink-0 transition-transform duration-(--dur-2) ease-out group-hover:-translate-x-0.5" strokeWidth={1.75} aria-hidden />
            На главную
          </Link>
        </div>
      </div>
    </main>
  );
}
