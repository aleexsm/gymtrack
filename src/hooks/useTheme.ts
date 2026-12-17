import { useEffect } from 'react';
import type { Theme } from '../types/models';

/** Aplica el tema (claro/oscuro/sistema) y el modo simplificado al documento. */
export function useApplyTheme(theme: Theme, simple: boolean): void {
  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: light)');
    const apply = () => {
      const resolved = theme === 'system' ? (mq.matches ? 'light' : 'dark') : theme;
      document.documentElement.setAttribute('data-theme', resolved);
      document.querySelector('meta[name="theme-color"]')?.setAttribute('content', resolved === 'light' ? '#F3F4F6' : '#0A0B0D');
    };
    apply();
    try {
      localStorage.setItem('gymtrack-theme', theme);
    } catch {
      /* modo privado */
    }
    mq.addEventListener('change', apply);
    return () => mq.removeEventListener('change', apply);
  }, [theme]);

  useEffect(() => {
    document.documentElement.setAttribute('data-simple', String(simple));
  }, [simple]);
}
