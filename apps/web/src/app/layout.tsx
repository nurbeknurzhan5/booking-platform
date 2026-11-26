import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
// Шрифты платформы (self-hosted через Fontsource, OFL-1.1): полные CSS пакетов — нужны и cyrillic, и cyrillic-ext (казахские буквы), и latin-ext (₸).
import '@fontsource-variable/golos-text';
import '@fontsource-variable/literata';
import '@fontsource-variable/literata/wght-italic.css';
import '@fontsource/ibm-plex-mono/400.css';
import '@fontsource/ibm-plex-mono/500.css';
import '@fontsource/ibm-plex-mono/600.css';
// Шрифты тем: @font-face скачивается только когда шрифт реально использован на странице.
import '@fontsource-variable/lora';
import '@fontsource-variable/cormorant';
import '@fontsource-variable/rubik';
import '@fontsource-variable/oswald';
import '@fontsource-variable/tektur';
import './globals.css';

export const metadata: Metadata = {
  title: 'Онлайн-запись',
  description: 'Платформа онлайн-записи для сервисного бизнеса',
  robots: { index: false }, // SEO не входит в MVP (§17)
};

export const viewport: Viewport = { width: 'device-width', initialScale: 1 };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="ru">
      <body>{children}</body>
    </html>
  );
}
