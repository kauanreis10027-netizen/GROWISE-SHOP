import { RouterProvider, useRouter, Link } from './lib/router.jsx';
import { StoreProvider, useStore } from './store/StoreContext.jsx';
import { CartProvider } from './cart/CartContext.jsx';
import { AccountProvider } from './account/AccountContext.jsx';
import { getTemplate } from './templates/index.js';
import { PlatformHome } from './pages/PlatformHome.jsx';
import { PreviewApp } from './preview/PreviewApp.jsx';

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
      pending: ['Loja em preparação', 'A integração desta loja com o GROWISE CONTROL ainda está sendo concluída. Volte em breve.'],
      error: ['Não foi possível abrir a loja', 'Tente novamente em alguns instantes.'],
    }[store.status] || ['Loja indisponível', ''];
    return (
      <Shell>
        <div className="empty" style={{ minHeight: '70vh', alignContent: 'center' }} data-testid={`store-${store.status}`}>
          <h1>{msg[0]}</h1>
          <p>{msg[1]}</p>
          <Link to="/" className="btn outline">Voltar</Link>
        </div>
      </Shell>
    );
  }
  const Template = getTemplate(store.store.template).Component;
  return <CartProvider><AccountProvider><Template /></AccountProvider></CartProvider>;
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
