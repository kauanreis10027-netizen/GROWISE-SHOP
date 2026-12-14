import { RouterProvider, useRouter, Link } from './lib/router.jsx';
import { StoreProvider, useStore } from './store/StoreContext.jsx';
import { CartProvider } from './cart/CartContext.jsx';
import { AccountProvider } from './account/AccountContext.jsx';
import { getTemplate } from './templates/index.js';
import { PlatformHome } from './pages/PlatformHome.jsx';
import { PreviewApp } from './preview/PreviewApp.jsx';
import { useEffect } from 'react';
import { trackVisit } from './lib/track.js';

const SLUG = /^[a-z0-9](?:[a-z0-9-]{0,62}[a-z0-9])?$/;

function StorefrontGate() {
  const store = useStore();
  const Shell = getTemplate('modern').Shell;

  if (store.status === 'loading') {
    return (
      <Shell>
        <div className="wrap" style={{ padding: '40px 20px', display: 'grid', gap: 16 }} aria-busy="true" aria-label="Carregando loja">
          <div className="skeleton" style={{ height: 56 }} />
          <div className="skeleton" style={{ height: 380 }} />
          <div className="grid">{[0, 1, 2, 3].map((i) => <div key={i} className="skeleton" style={{ aspectRatio: '4/5' }} />)}</div>
        </div>
      </Shell>
    );
  }
  if (store.status !== 'ready') {
    const msg = {
      notfound: ['Loja não encontrada', 'Confira o endereço digitado. Esta loja pode estar desativada ou ainda não ter sido publicada.'],
      paused: ['Loja temporariamente indisponível', 'Esta loja está passando por ajustes e volta em breve. Se você já fez um pedido, ele continua guardado: fale com a loja pelos canais de atendimento.'],
      pending: ['Loja em preparação', 'A integração desta loja com o GROWISE CONTROL ainda está sendo concluída. Volte em breve.'],
      error: ['Não foi possível abrir a loja', 'Tente novamente em alguns instantes.'],
    }[store.status] || ['Loja indisponível', ''];
    return (
      <Shell>
        <div className="empty" style={{ minHeight: '70vh', alignContent: 'center' }} data-testid={`store-${store.status}`}>
          {store.status === 'paused' && <div aria-hidden="true" style={{ width: 64, height: 64, margin: '0 auto 8px', borderRadius: '50%', display: 'grid', placeItems: 'center', background: '#f1f1ef', fontSize: 26 }}>⏸</div>}
          <h1>{msg[0]}</h1>
          <p>{msg[1]}</p>
          {store.status !== 'paused' && <Link to="/" className="btn outline">Voltar</Link>}
        </div>
      </Shell>
    );
  }
  const Template = getTemplate(store.store.template).Component;
  return <><VisitTracker /><CartProvider><AccountProvider><Template /></AccountProvider></CartProvider></>;
}

// desempenho da loja (aba no CONTROL): uma visita por página aberta, só com a loja carregada
function VisitTracker() {
  const { path, segments } = useRouter();
  useEffect(() => { const t = setTimeout(() => trackVisit(segments), 400); return () => clearTimeout(t); }, [path]); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}

function Root() {
  const { segments } = useRouter();
  const slug = (segments[0] || '').toLowerCase();
  if (!slug) return <PlatformHome />;
  if (slug === '__preview') return <PreviewApp />; // prévia ao vivo do painel do CONTROL
  if (!SLUG.test(slug)) {
    return <StoreProvider slug="__invalid__"><StorefrontGate /></StoreProvider>;
  }
  return <StoreProvider slug={slug}><StorefrontGate /></StoreProvider>;
}

export default function App() {
  return <RouterProvider><Root /></RouterProvider>;
}
