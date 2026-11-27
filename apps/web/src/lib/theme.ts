import type { CSSProperties } from 'react';
import type { PublicPageData } from './types';

/**
 * Тема публичной страницы и записи (задачи 23–24): макет шаблона + стиль (шрифт, первый экран, карточки, скругления)
 * + цветовая схема. Стиль задаётся в конфигурации шаблона (суперадмин), недостающее берётся из умолчаний макета.
 */
export type ThemeFont = 'sans' | 'serif' | 'display' | 'mono';
export type ThemeHero = 'cover' | 'split' | 'centered' | 'minimal';
export type ThemeCards = 'shadow' | 'outline' | 'flat' | 'glass';
export type ThemeRadius = 'none' | 'md' | 'xl' | '2xl';
export interface ThemeStyle {
  font: ThemeFont;
  hero: ThemeHero;
  cards: ThemeCards;
  radius: ThemeRadius;
}

const DEFAULTS: Record<string, ThemeStyle> = {
  classic: { font: 'serif', hero: 'centered', cards: 'outline', radius: 'md' },
  modern: { font: 'sans', hero: 'split', cards: 'shadow', radius: '2xl' },
  minimal: { font: 'sans', hero: 'minimal', cards: 'flat', radius: 'none' },
  bold: { font: 'display', hero: 'cover', cards: 'outline', radius: 'xl' },
  neon: { font: 'mono', hero: 'cover', cards: 'glass', radius: 'xl' },
  warm: { font: 'serif', hero: 'cover', cards: 'shadow', radius: '2xl' },
  luxe: { font: 'serif', hero: 'cover', cards: 'outline', radius: 'none' },
  fresh: { font: 'display', hero: 'split', cards: 'shadow', radius: 'xl' },
};

const RADIUS: Record<ThemeRadius, string> = { none: '0px', md: '10px', xl: '16px', '2xl': '26px' };

export function resolveTheme(template: PublicPageData['template']): ThemeStyle {
  const base = DEFAULTS[template.layout] ?? DEFAULTS.classic!;
  return { ...base, ...(template.style ?? {}) };
}

/* ——— Производные цвета темы (бриф §4.1): цвета владельца не меняются, добавляются только безопасные по контрасту варианты ——— */

type Rgb = [number, number, number];

/** '#rrggbb' или '#rgb' → [r, g, b]; null, если строка не hex-цвет. */
function parseHex(value: string): Rgb | null {
  const raw = value.trim().replace(/^#/, '');
  const full = raw.length === 3 ? raw.split('').map((ch) => ch + ch).join('') : raw;
  if (!/^[0-9a-fA-F]{6}$/.test(full)) return null;
  const byte = (i: number) => parseInt(full.slice(i, i + 2), 16);
  return [byte(0), byte(2), byte(4)];
}

function toHex(rgb: Rgb): string {
  return '#' + rgb.map((v) => v.toString(16).padStart(2, '0')).join('');
}

/** Относительная яркость по WCAG 2.x. */
function luminance([r, g, b]: Rgb): number {
  const ch = (v: number) => {
    const c = v / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * ch(r) + 0.7152 * ch(g) + 0.0722 * ch(b);
}

function contrast(a: Rgb, b: Rgb): number {
  const la = luminance(a);
  const lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

/** Смесь двух цветов: доля p первого. Округляется сразу, чтобы контраст проверялся у итогового hex. */
function mix(a: Rgb, b: Rgb, p: number): Rgb {
  const ch = (i: 0 | 1 | 2) => Math.round(a[i] * p + b[i] * (1 - p));
  return [ch(0), ch(1), ch(2)];
}

/**
 * Цвет того же оттенка, сдвинутый к цвету текста темы, пока не даст 4.5:1 на КАЖДОМ из фонов
 * (фон страницы, поверхность карточек, «мягкие» тонированные полосы) — для использования как ТЕКСТ.
 */
function inkOf(color: Rgb, backgrounds: Rgb[], text: Rgb): Rgb {
  for (let step = 0; step <= 16; step++) {
    const m = mix(color, text, 1 - step * 0.05);
    if (backgrounds.every((b) => contrast(m, b) >= 4.5)) return m;
  }
  return text;
}

const WHITE: Rgb = [255, 255, 255];
const NEAR_BLACK: Rgb = [17, 17, 17];

/** Производные CSS-переменные и признак тёмной схемы; пустой результат, если цвета не в hex. */
function derivedColors(c: PublicPageData['template']['colors']): { vars: Record<string, string>; dark: boolean } {
  const primary = parseHex(c.primary);
  const accent = parseHex(c.accent);
  const bg = parseHex(c.background);
  const text = parseHex(c.text);
  const surface = parseHex(c.surface);
  if (!primary || !accent || !bg || !text || !surface) return { vars: {}, dark: false };
  // те же доли, что у --tpl-tint (10%) и --tpl-tint-strong (18%) в globals.css
  const tints = [mix(primary, bg, 0.1), mix(primary, bg, 0.18)];
  const backgrounds = [bg, surface, ...tints];
  // Текст на кнопке — самый контрастный из: фон темы, текст темы, белый, почти чёрный.
  const onPrimary = [bg, text, WHITE, NEAR_BLACK].reduce((best, x) => (contrast(x, primary) > contrast(best, primary) ? x : best));
  return {
    vars: {
      '--tpl-on-primary': toHex(onPrimary),
      '--tpl-primary-ink': toHex(inkOf(primary, backgrounds, text)),
      '--tpl-accent-ink': toHex(inkOf(accent, backgrounds, text)),
    },
    dark: luminance(bg) < 0.2,
  };
}

/** CSS-переменные цветов и скругления + классы шрифта и карточек для корневого элемента. */
export function themeRoot(template: PublicPageData['template']): { style: CSSProperties; className: string; theme: ThemeStyle } {
  const theme = resolveTheme(template);
  const c = template.colors;
  const derived = derivedColors(c);
  const style = {
    '--tpl-primary': c.primary,
    '--tpl-accent': c.accent,
    '--tpl-bg': c.background,
    '--tpl-surface': c.surface,
    '--tpl-text': c.text,
    '--tpl-radius': RADIUS[theme.radius],
    ...derived.vars,
  } as CSSProperties;
  const className = `tpl tpl-font-${theme.font} tpl-cards-${theme.cards} tpl-layout-${template.layout}${derived.dark ? ' tpl-dark' : ''}`;
  return { style, className, theme };
}
