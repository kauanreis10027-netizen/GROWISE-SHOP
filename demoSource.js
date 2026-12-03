import { DEMO_COUPONS, DEMO_PRODUCTS, DEMO_STORE } from './demoCatalog.js';
import { categoriesFromProducts, finalizeProduct } from './contract.js';

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const products = DEMO_PRODUCTS.map(finalizeProduct);

export const demoSource = {
  kind: 'demo',
  async getStorefront(slug) {
    await wait(120);
    if (slug !== DEMO_STORE.slug) return null;
    return { store: DEMO_STORE, products, categories: categoriesFromProducts(products) };
  },
  async getProduct(slug, productId) {
    await wait(60);
    if (slug !== DEMO_STORE.slug) return null;
    return products.find((p) => p.id === productId) || null;
  },
  async validateCoupon(slug, code) {
    await wait(150);
    const c = DEMO_COUPONS[String(code || '').trim().toUpperCase()];
    return c ? { code: String(code).trim().toUpperCase(), ...c } : null;
  },
  // Loja de demonstração: dá para ver o checkout, mas nenhum pedido é enviado.
  async createOrder() {
    throw Object.assign(new Error('Esta é uma loja de demonstração: os pedidos não são enviados.'), { code: 'demo' });
  },
  async getOrder() { return null; },
};
