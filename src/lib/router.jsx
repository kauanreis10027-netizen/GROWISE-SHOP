// Roteador mínimo (sem dependências). Suporta dois modos:
//   path: /<slug>/produto/<id>   (produção, com rewrite para index.html na Vercel)
//   hash: #/<slug>/produto/<id>  (prévias estáticas)
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { config } from './env.js';

const RouterContext = createContext(null);

function readLocation() {
  if (config.routerMode === 'hash') {
    const raw = window.location.hash.replace(/^#/, '') || '/';
    const [path, search = ''] = raw.split('?');
    return { path: normalize(path), search: new URLSearchParams(search) };
  }
  return { path: normalize(window.location.pathname), search: new URLSearchParams(window.location.search) };
}

function normalize(path) {
  const clean = '/' + path.split('/').filter(Boolean).map(safeDecode).join('/');
  return clean;
}

function safeDecode(s) {
  try { return decodeURIComponent(s); } catch { return s; }
}

export function toHref(to) {
  if (config.routerMode === 'hash') return '#' + to;
  return to;
}

export function RouterProvider({ children }) {
  const [loc, setLoc] = useState(readLocation);

  useEffect(() => {
    const onChange = () => setLoc(readLocation());
    window.addEventListener('popstate', onChange);
    window.addEventListener('hashchange', onChange);
    return () => {
      window.removeEventListener('popstate', onChange);
      window.removeEventListener('hashchange', onChange);
    };
  }, []);

  const navigate = useCallback((to, { replace = false, keepScroll = false } = {}) => {
    if (config.routerMode === 'hash') {
      const next = '#' + to;
      if (replace) window.history.replaceState(null, '', next); else window.history.pushState(null, '', next);
    } else if (replace) window.history.replaceState(null, '', to);
    else window.history.pushState(null, '', to);
    setLoc(readLocation());
    if (!keepScroll) window.scrollTo(0, 0);
  }, []);

  const value = useMemo(() => ({ ...loc, segments: loc.path.split('/').filter(Boolean), navigate }), [loc, navigate]);
  return <RouterContext.Provider value={value}>{children}</RouterContext.Provider>;
}

export function useRouter() {
  const ctx = useContext(RouterContext);
  if (!ctx) throw new Error('useRouter fora do RouterProvider');
  return ctx;
}

export function Link({ to, children, onClick, replace, keepScroll, ...rest }) {
  const { navigate } = useRouter();
  const handle = (e) => {
    if (onClick) onClick(e);
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || rest.target === '_blank') return;
    e.preventDefault();
    navigate(to, { replace, keepScroll });
  };
  return <a href={toHref(to)} onClick={handle} {...rest}>{children}</a>;
}
