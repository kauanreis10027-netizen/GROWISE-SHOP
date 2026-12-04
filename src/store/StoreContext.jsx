import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { sourceFor, IntegrationPendingError } from '../data/index.js';

const StoreContext = createContext(null);

// A loja trocou de endereço: o link antigo continua funcionando e leva o cliente para o novo,
// levando junto carrinho, login e pedidos salvos neste navegador.
function movedTo(oldSlug, newSlug) {
  if (!newSlug || !oldSlug || newSlug === oldSlug || oldSlug === '__preview') return false;
  try {
    for (const k of ['cart', 'conta', 'buyer', 'orders']) {
      const from = `growise-shop:${k}:${oldSlug}`; const to = `growise-shop:${k}:${newSlug}`;
      const v = window.localStorage.getItem(from);
      if (v != null && window.localStorage.getItem(to) == null) window.localStorage.setItem(to, v);
    }
  } catch { /* sem localStorage */ }
  const { pathname, search, hash } = window.location;
  const parts = pathname.split('/');
  const i = parts.findIndex((p) => p.toLowerCase() === oldSlug.toLowerCase());
  if (i < 0) return false;
  parts[i] = newSlug;
  window.location.replace(parts.join('/') + search + hash);
  return true;
}

export function StoreProvider({ slug, children }) {
  const [state, setState] = useState({ status: 'loading' });

  useEffect(() => {
    let alive = true;
    setState({ status: 'loading' });
    sourceFor(slug).getStorefront(slug)
      .then((data) => {
        if (!alive) return;
        if (!data) setState({ status: 'notfound' });
        else if (movedTo(slug, data.store?.slug)) setState({ status: 'loading' });
        else setState({ status: 'ready', ...data });
      })
      .catch((err) => {
        if (!alive) return;
        setState({ status: err?.code === 'store_paused' ? 'paused' : err instanceof IntegrationPendingError ? 'pending' : 'error', error: err.message });
      });
    return () => { alive = false; };
  }, [slug]);

  const value = useMemo(() => {
    const base = `/${slug}`;
    const byId = new Map((state.products || []).map((p) => [p.id, p]));
    return {
      ...state,
      slug,
      base,
      path: (sub = '') => (sub ? `${base}/${sub.replace(/^\/+/, '')}` : base),
      productById: (id) => byId.get(id) || null,
      source: sourceFor(slug),
    };
  }, [state, slug]);

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

// Prévia do painel do CONTROL: os dados chegam prontos (sem consultar o servidor) e mudam a cada edição.
export function PreviewStoreProvider({ data, children }) {
  const value = useMemo(() => {
    const slug = '__preview';
    const base = `/${slug}`;
    const byId = new Map((data?.products || []).map((p) => [p.id, p]));
    return {
      status: 'ready',
      ...data,
      slug,
      base,
      path: (sub = '') => (sub ? `${base}/${sub.replace(/^\/+/, '')}` : base),
      productById: (id) => byId.get(id) || null,
      source: { kind: 'preview', getProduct: async (s, id) => byId.get(id) || null, validateCoupon: async () => null },
    };
  }, [data]);
  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore fora do StoreProvider');
  return ctx;
}
