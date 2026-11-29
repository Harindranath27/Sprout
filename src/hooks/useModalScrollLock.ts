import { useEffect } from 'react';

let activeLocks = 0;
let previousStyles: {
  htmlOverflow: string;
  htmlScrollBehavior: string;
  bodyOverflow: string;
  bodyPaddingRight: string;
  scrollX: number;
  scrollY: number;
} | null = null;

/** Locks page scrolling for overlays while preserving the scroll position and scrollbar gutter. */
export function useModalScrollLock(isOpen: boolean): void {
  useEffect(() => {
    if (!isOpen || typeof document === 'undefined') return;
    activeLocks += 1;
    if (activeLocks === 1) {
      const html = document.documentElement;
      const body = document.body;
      const scrollbarWidth = Math.max(0, window.innerWidth - html.clientWidth);
      previousStyles = {
        htmlOverflow: html.style.overflow,
        htmlScrollBehavior: html.style.scrollBehavior,
        bodyOverflow: body.style.overflow,
        bodyPaddingRight: body.style.paddingRight,
        scrollX: window.scrollX,
        scrollY: window.scrollY,
      };
      html.style.overflow = 'hidden';
      html.style.scrollBehavior = 'auto';
      body.style.overflow = 'hidden';
      if (scrollbarWidth > 0) {
        const existingPadding = Number.parseFloat(getComputedStyle(body).paddingRight) || 0;
        body.style.paddingRight = `${existingPadding + scrollbarWidth}px`;
      }
    }

    return () => {
      activeLocks = Math.max(0, activeLocks - 1);
      if (activeLocks !== 0 || !previousStyles) return;
      const html = document.documentElement;
      const body = document.body;
      const saved = previousStyles;
      previousStyles = null;
      html.style.overflow = saved.htmlOverflow;
      html.style.scrollBehavior = saved.htmlScrollBehavior;
      body.style.overflow = saved.bodyOverflow;
      body.style.paddingRight = saved.bodyPaddingRight;
      window.scrollTo(saved.scrollX, saved.scrollY);
    };
  }, [isOpen]);
}
