import { useStore } from '../../../store/StoreContext.jsx';
import { usePageMeta } from '../../../lib/seo.js';
import { Crumbs } from '../components/ui.jsx';
import { CartPanel } from '../components/CartDrawer.jsx';

export function CartPage() {
  const store = useStore();
  usePageMeta({ title: `Carrinho | ${store.store.name}` });
  return (
    <div className="wrap" style={{ maxWidth: 640, paddingBottom: 50 }}>
      <Crumbs items={[{ label: 'Início', to: store.base }, { label: 'Carrinho' }]} />
      <h1 className="page-title" style={{ marginBottom: 16 }}>Carrinho de compras</h1>
      <CartPanel />
    </div>
  );
}
