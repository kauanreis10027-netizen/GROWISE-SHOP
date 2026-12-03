import { useState } from 'react';
import { Link } from '../../../lib/router.jsx';
import { useStore } from '../../../store/StoreContext.jsx';
import { readJSON, writeJSON } from '../../../lib/storage.js';

// Aviso de cookies (LGPD). A loja só usa armazenamento ESSENCIAL (carrinho e esta escolha), então o aviso informa
// e leva à Política de Cookies; não há cookies de publicidade para recusar. Some depois do "Entendi".
const KEY = 'gw-cookies-ok';
export function CookieNotice() {
  const store = useStore();
  const [ok, setOk] = useState(() => !!readJSON(KEY, null));
  if (ok || store.store.preview || store.store.demo) return null;
  return (
    <div className="cookie-notice" role="region" aria-label="Aviso de cookies" data-testid="cookie-notice">
      <p>Usamos cookies e armazenamento local <b>essenciais</b> para o site e o carrinho funcionarem. Não usamos cookies de publicidade. Saiba mais na <Link to={store.path('cookies')}>Política de cookies</Link> e na <Link to={store.path('privacidade')}>Política de privacidade</Link>.</p>
      <button type="button" className="btn" onClick={() => { writeJSON(KEY, { at: new Date().toISOString() }); setOk(true); }}>Entendi</button>
    </div>
  );
}
