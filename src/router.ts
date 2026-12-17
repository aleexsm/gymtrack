import { useSyncExternalStore } from 'react';

/**
 * Router mínimo basado en hash (#/ruta). Funciona en cualquier subruta de
 * GitHub Pages sin configuración de servidor y sin conexión.
 */

function getPath(): string {
  const h = window.location.hash.replace(/^#/, '');
  return h.startsWith('/') ? h : '/';
}

function subscribe(cb: () => void): () => void {
  window.addEventListener('hashchange', cb);
  return () => window.removeEventListener('hashchange', cb);
}

export function usePath(): string {
  return useSyncExternalStore(subscribe, getPath, () => '/');
}

/** Profundidad de navegación dentro de la app (para saber si «Atrás» puede usar history.back). */
let depth = 0;

export function navigate(path: string, opts: { replace?: boolean } = {}): void {
  if (getPath() === path) return;
  if (opts.replace) {
    const url = `${window.location.pathname}${window.location.search}#${path}`;
    window.history.replaceState(window.history.state, '', url);
    window.dispatchEvent(new HashChangeEvent('hashchange'));
  } else {
    depth++;
    window.location.hash = path;
  }
}

export function goBack(fallback: string): void {
  if (depth > 0) {
    depth--;
    window.history.back();
  } else {
    navigate(fallback, { replace: true });
  }
}

export interface Match {
  params: Record<string, string>;
}

/** Compara un patrón tipo "/history/:id" con una ruta. */
export function match(pattern: string, path: string): Match | null {
  const p = pattern.split('/').filter(Boolean);
  const a = path.split('?')[0].split('/').filter(Boolean);
  if (p.length !== a.length) return null;
  const params: Record<string, string> = {};
  for (let i = 0; i < p.length; i++) {
    if (p[i].startsWith(':')) params[p[i].slice(1)] = decodeURIComponent(a[i]);
    else if (p[i] !== a[i]) return null;
  }
  return { params };
}

export function queryParam(path: string, key: string): string | null {
  const q = path.split('?')[1];
  if (!q) return null;
  return new URLSearchParams(q).get(key);
}
