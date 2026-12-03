import { useRouter } from '../../lib/router.jsx';
import { useStore } from '../../store/StoreContext.jsx';
import { themeVars, MODERN_DEFAULTS } from './theme.js';
import { useStoreIcon } from '../../lib/seo.js';
import { Header } from './components/Header.jsx';
import { Footer } from './components/Footer.jsx';
import { CartDrawer } from './components/CartDrawer.jsx';
import { HomePage } from './pages/HomePage.jsx';
import { CatalogPage } from './pages/CatalogPage.jsx';
import { ProductPage } from './pages/ProductPage.jsx';
import { CartPage } from './pages/CartPage.jsx';
import { CustomPage, FaqPage, InfoPage } from './pages/InfoPage.jsx';
import { ContactPage } from './pages/ContactPage.jsx';
import { NotFoundPage } from './pages/NotFoundPage.jsx';
import { AccountPage } from './pages/AccountPage.jsx';
import { CheckoutPage } from './pages/CheckoutPage.jsx';
import { OrderPage } from './pages/OrderPage.jsx';
import { QuickBuyProvider } from './components/QuickBuy.jsx';
import { CookieNotice } from './components/CookieNotice.jsx';
import { INFO_PAGES } from './pages/infoPages.js';
import './modern.css';

// Rotas da loja: /<slug>/[produtos | categoria/<cat> | produto/<id>/<nome> | carrinho | contato | <pagina-institucional>]
function route(segments) {
  const [, section, a] = segments;
  if (!section) return <HomePage />;
  if (section === 'produtos' && segments.length === 2) return <CatalogPage key="all" />;
  if (section === 'categoria' && a && segments.length === 3) return <CatalogPage key={a} categorySlug={a} />;
  if (section === 'produto' && a) return <ProductPage productId={a} />;
  if (section === 'carrinho' && segments.length === 2) return <CartPage />;
  if (section === 'checkout' && segments.length === 2) return <CheckoutPage />;
  if (section === 'pedido' && a && segments.length === 3) return <OrderPage key={a} token={a} />;
  if (section === 'contato' && segments.length === 2) return <ContactPage />;
  if (section === 'minha-conta' && segments.length === 2) return <AccountPage />;
  if (INFO_PAGES.some((p) => p.slug === section) && segments.length === 2) return <InfoPage page={section} />;
  if (section === 'p' && a && segments.length === 3) return <CustomPage slug={a} />;
  if (section === 'perguntas-frequentes' && segments.length === 2) return <FaqPage />;
  return <NotFoundPage />;
}

export function ModernTemplate() {
  const store = useStore();
  const { segments } = useRouter();
  const st = store.store;
  useStoreIcon({ name: st.name, logoUrl: st.logoUrl, round: st.logoShape === 'round', bg: st.theme?.primary || MODERN_DEFAULTS.primary, fg: '#ffffff' });
  return (
    <div className="shop" style={themeVars(store.store.theme)}>
      <QuickBuyProvider>
        <a href="#conteudo" className="sr-only">Ir para o conteúdo</a>
        <Header />
        <main id="conteudo">{route(segments)}</main>
        <Footer />
        <CartDrawer />
        <CookieNotice />
      </QuickBuyProvider>
    </div>
  );
}

export function ModernShell({ children }) {
  return <div className="shop" style={themeVars({})}>{children}</div>;
}
