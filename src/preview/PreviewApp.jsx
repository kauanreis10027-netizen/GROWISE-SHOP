// Prévia ao vivo para o painel do GROWISE CONTROL (rota /__preview).
// O painel abre esta página dentro de um quadro e envia, por postMessage, a configuração que o lojista
// está editando (ainda não salva) + produtos e categorias. A página desenha com os MESMOS componentes
// da loja real (modelo MODERN), então o que aparece aqui é o que o cliente verá.
// Segurança: só aceita mensagens de origens do GROWISE CONTROL; não consulta o servidor; nada é gravado.
import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from '../lib/router.jsx';
import { PreviewStoreProvider } from '../store/StoreContext.jsx';
import { CartProvider } from '../cart/CartContext.jsx';
import { AccountProvider } from '../account/AccountContext.jsx';
import { buildStorefront } from '../data/supabaseSource.js';
import { getTemplate } from '../templates/index.js';
import { fillWithDemo } from './demoFill.js';

const CONTROL_RE = /^https:\/\/controle-growise(-[a-z0-9-]+)?\.vercel\.app$/;
const LOCAL_RE = /^http:\/\/(localhost|127\.0\.0\.1)(:\d{2,5})?$/;
const extra = String((import.meta.env && import.meta.env.VITE_CONTROL_ORIGINS) || '').split(',').map((s) => s.trim()).filter(Boolean);
const allowed = (o) => CONTROL_RE.test(o) || LOCAL_RE.test(o) || extra.includes(o);

let parentOrigin = null;
function tell(msg) {
  if (window.parent && window.parent !== window && parentOrigin) window.parent.postMessage({ source: 'growise-shop-preview', ...msg }, parentOrigin);
}

// destaca um bloco da página (ex.: banners) quando o lojista abre a etapa correspondente no painel
function focusBlock(target) {
  if (!target) return;
  const el = document.querySelector(`[data-testid="${target}"]`) || document.querySelector(target === 'header' ? 'header' : `#${target}`);
  if (!el) return;
  // Rola SÓ a página da prévia. scrollIntoView() também rolaria a página do painel (o quadro fica dentro dela),
  // e era isso que fazia o painel "pular" enquanto o lojista digitava.
  const r = el.getBoundingClientRect();
  const top = target === 'footer' ? r.bottom + window.scrollY - window.innerHeight : r.top + window.scrollY - Math.max(0, (window.innerHeight - r.height) / 2);
  window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
  el.classList.remove('preview-flash');
  void el.offsetWidth;
  el.classList.add('preview-flash');
}

export function PreviewApp() {
  const { navigate, segments } = useRouter();
  const [raw, setRaw] = useState(null);
  const [focus, setFocus] = useState(null);
  const [demo, setDemo] = useState(true); // conteúdo de exemplo onde a loja está vazia (o painel pode desligar)

  useEffect(() => {
    const onMsg = (e) => {
      if (!allowed(e.origin) || !e.data || e.data.source !== 'growise-control') return;
      parentOrigin = e.origin;
      const { type } = e.data;
      if (type === 'ping') tell({ type: 'ready' });
      if (type === 'preview:data' && e.data.payload) setRaw(e.data.payload);
      if (type === 'preview:navigate') navigate('/__preview' + (e.data.path ? '/' + String(e.data.path).replace(/^\/+/, '') : ''));
      if (type === 'preview:focus') setFocus({ target: e.data.target, t: Date.now() });
      if (type === 'preview:demo') setDemo(e.data.on !== false);
    };
    window.addEventListener('message', onMsg);
    // avisa o painel que a prévia está pronta para receber dados (o painel confirma a origem na resposta)
    if (window.parent && window.parent !== window) window.parent.postMessage({ source: 'growise-shop-preview', type: 'ready' }, '*');
    return () => window.removeEventListener('message', onMsg);
  }, [navigate]);

  // informa ao painel em que página o cliente (o lojista, na prévia) está
  useEffect(() => { tell({ type: 'location', path: segments.slice(1).join('/') }); }, [segments]);

  const data = useMemo(() => {
    if (!raw) return null;
    try {
      const real = buildStorefront(raw);
      return demo ? fillWithDemo(real, raw) : { ...real, store: { ...real.store, preview: true } };
    } catch { return null; }
  }, [raw, demo]);

  // clicar num item de exemplo (logo, banner, produto...) abre a etapa certa no painel
  useEffect(() => {
    const onClick = (e) => {
      const el = e.target.closest && e.target.closest('[data-edit]');
      if (!el) return;
      e.preventDefault(); e.stopPropagation();
      tell({ type: 'edit', step: el.getAttribute('data-edit') });
    };
    document.addEventListener('click', onClick, true);
    return () => document.removeEventListener('click', onClick, true);
  }, []);

  // Destaca o bloco UMA vez por pedido do painel (ao abrir uma etapa), quando os dados já estão na tela.
  // Antes isso rodava de novo a cada letra digitada (dependia de "data").
  const handled = useRef(0);
  const ready = !!data;
  useEffect(() => {
    if (!focus || !ready || handled.current === focus.t) return undefined;
    const t = setTimeout(() => { handled.current = focus.t; focusBlock(focus.target); }, 150);
    return () => clearTimeout(t);
  }, [focus, ready]);

  if (!data) {
    return (
      <div className="empty" style={{ minHeight: '100vh', alignContent: 'center' }} data-testid="preview-waiting">
        <h1>Prévia da loja</h1>
        <p>Abra esta página pelo painel da Loja Virtual no GROWISE CONTROL.</p>
      </div>
    );
  }
  const Template = getTemplate(data.store.template).Component;
  return (
    <PreviewStoreProvider data={data}>
      <CartProvider><AccountProvider><Template /></AccountProvider></CartProvider>
    </PreviewStoreProvider>
  );
}
