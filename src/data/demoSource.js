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
  // Loja de demonstração: a conta é de mentira e fica só neste aparelho (para ver o fluxo).
  account: {
    async register(slug, f) { await wait(150); return { session: 'demo', account: { name: f.name, first_name: String(f.name).split(' ')[0], email: String(f.email).toLowerCase(), phone: f.phone || null, demo: true } }; },
    async login(slug, email) { await wait(150); return { session: 'demo', account: { name: 'Cliente Demonstração', first_name: 'Cliente', email: String(email).toLowerCase(), phone: null, demo: true } }; },
    async me() { throw Object.assign(new Error('demo'), { code: 'session_invalid' }); },
    async logout() { return null; },
    async orders() { return []; },
    async resetRequest() { throw Object.assign(new Error('Na loja de demonstração não há envio de e-mail.'), { code: 'demo' }); },
    async resetConfirm() { throw Object.assign(new Error('Na loja de demonstração não há envio de e-mail.'), { code: 'demo' }); },
    async remove() { return null; },
    async update(slug, session, f) { return { account: { name: f.name, first_name: String(f.name).split(' ')[0], phone: f.phone || null, demo: true } }; },
    async changePassword() { return { ok: true }; },
  },
};
