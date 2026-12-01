import { Link } from '../../../lib/router.jsx';
import { useStore } from '../../../store/StoreContext.jsx';
import { usePageMeta } from '../../../lib/seo.js';
import { whatsappLink } from '../../../lib/format.js';
import { Crumbs } from '../components/ui.jsx';

// Conta do cliente: o login/cadastro de clientes da loja entra junto com o checkout (fase seguinte).
export function AccountPage() {
  const store = useStore();
  const wa = whatsappLink(store.store.contact?.whatsapp, `Olá! Preciso de ajuda com um pedido na ${store.store.name}.`);
  usePageMeta({ title: `Minha conta | ${store.store.name}` });
  return (
    <div className="wrap" style={{ paddingBottom: 50 }}>
      <Crumbs items={[{ label: 'Início', to: store.base }, { label: 'Minha conta' }]} />
      <div className="empty" data-testid="account-pending">
        <h1>Minha conta</h1>
        <p>O login e o cadastro de clientes serão liberados junto com a finalização de compra. Por enquanto, você pode montar seu carrinho e falar com a loja pelo WhatsApp.</p>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', justifyContent: 'center' }}>
          <Link to={store.path('produtos')} className="btn">Ver produtos</Link>
          {wa && <a className="btn outline" href={wa} target="_blank" rel="noopener noreferrer">Falar no WhatsApp</a>}
        </div>
      </div>
    </div>
  );
}
