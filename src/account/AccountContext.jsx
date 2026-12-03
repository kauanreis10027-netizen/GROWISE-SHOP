// Conta do cliente na loja (Etapa 5.1). A sessão (código de 43 caracteres) fica guardada só neste aparelho,
// separada por loja. A cada abertura da loja o servidor confere se ela ainda vale; se não valer, o cliente sai.
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { readJSON, writeJSON } from '../lib/storage.js';
import { useStore } from '../store/StoreContext.jsx';

const AccountContext = createContext(null);
const EMPTY = { session: null, account: null };

export function AccountProvider({ children }) {
  const store = useStore();
  const api = store.source?.account || null;
  const key = `growise-shop:conta:${store.slug}`;
  const [state, setState] = useState(() => { const s = readJSON(key, null); return s && s.session ? s : EMPTY; });
  const [checking, setChecking] = useState(() => !!readJSON(key, null)?.session);

  const save = useCallback((next) => { setState(next); writeJSON(key, next.session ? next : null); }, [key]);

  // confere a sessão guardada (a loja de demonstração não tem servidor: mantém como está)
  useEffect(() => {
    if (!api || !state.session || state.session === 'demo') { setChecking(false); return undefined; }
    let alive = true;
    api.me(store.slug, state.session)
      .then((r) => { if (alive) save({ session: state.session, account: r.account }); })
      .catch((e) => { if (alive && e.code === 'session_invalid') save(EMPTY); })   // sem internet: mantém e tenta depois
      .finally(() => alive && setChecking(false));
    return () => { alive = false; };
  }, [api, store.slug]); // eslint-disable-line react-hooks/exhaustive-deps

  const value = useMemo(() => ({
    enabled: !!api,
    checking,
    session: state.session,
    account: state.account,
    loggedIn: !!(state.session && state.account),
    async login(email, password) { const r = await api.login(store.slug, email.trim(), password); save({ session: r.session, account: r.account }); return r.account; },
    async register(f) { const r = await api.register(store.slug, f); save({ session: r.session, account: r.account }); return r.account; },
    async resetRequest(email) { return api.resetRequest(store.slug, email.trim()); },
    async resetConfirm(email, code, password) { const r = await api.resetConfirm(store.slug, email.trim(), code.trim(), password); save({ session: r.session, account: r.account }); return r.account; },
    async logout() { const s = state.session; save(EMPTY); if (s && s !== 'demo') await api.logout(store.slug, s); },
    async orders() { return state.session ? api.orders(store.slug, state.session) : []; },
    async update(f) { const r = await api.update(store.slug, state.session, f); save({ session: state.session, account: { ...state.account, ...r.account } }); return r.account; },
    async changePassword(current, password) { return api.changePassword(store.slug, state.session, current, password); },
    async remove(password) { await api.remove(store.slug, state.session, password); save(EMPTY); },
    expired() { save(EMPTY); },   // o servidor respondeu "sessão terminou" em outra tela
  }), [api, checking, state, store.slug, save]);

  return <AccountContext.Provider value={value}>{children}</AccountContext.Provider>;
}

export function useAccount() {
  const ctx = useContext(AccountContext);
  if (!ctx) throw new Error('useAccount fora do AccountProvider');
  return ctx;
}
