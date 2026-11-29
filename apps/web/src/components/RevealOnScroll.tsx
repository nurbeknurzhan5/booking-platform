'use client';

import { useEffect } from 'react';

/**
 * Появление блоков лендинга при прокрутке (бриф §3.6) — прогрессивное улучшение: по умолчанию всё видно
 * (без JS, краулеры, печать, полностраничные снимки). Наблюдаются только блоки `.reveal` / `.reveal-x`, которые при
 * загрузке ниже экрана; класс `is-revealed` ставится, когда блок в 10 % высоты экрана от нижнего края, — анимация
 * (globals.css) начинается до того, как блок виден, поэтому он не «мигает». При reduced-motion ничего не делается.
 */
export function RevealOnScroll() {
  useEffect(() => {
    if (!('IntersectionObserver' in window) || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue;
          e.target.classList.add('is-revealed');
          io.unobserve(e.target);
        }
      },
      { rootMargin: '0px 0px 10% 0px' },
    );
    for (const el of document.querySelectorAll<HTMLElement>('.reveal, .reveal-x')) {
      if (el.getBoundingClientRect().top > window.innerHeight * 1.1) io.observe(el);
    }
    return () => io.disconnect();
  }, []);
  return null;
}
