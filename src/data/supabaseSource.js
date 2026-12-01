// Fonte REAL: dados do GROWISE CONTROL via RPCs públicas (SECURITY DEFINER) do Supabase.
// A vitrine NUNCA lê tabelas diretamente: o papel anon continua sem acesso a products/product_variants/stores.
// As RPCs abaixo ainda NÃO existem no banco — são da Etapa 2/3 da arquitetura. Contrato em docs/INTEGRACAO_CONTROL.md.
import { config } from '../lib/env.js';
import { categoriesFromProducts, finalizeProduct, MAX_PURCHASE_QTY } from './contract.js';
import { slugify } from '../lib/format.js';

export class IntegrationPendingError extends Error {
  constructor(fn) {
    super(`Integração pendente: a função pública ${fn} ainda não existe no banco.`);
    this.name = 'IntegrationPendingError';
  }
}

async function rpc(fn, args) {
  if (!config.supabaseUrl || !config.supabaseAnonKey) throw new Error('Supabase não configurado (VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY).');
  const res = await fetch(`${config.supabaseUrl}/rest/v1/rpc/${fn}`, {
    method: 'POST',
    headers: {
      apikey: config.supabaseAnonKey,
      Authorization: `Bearer ${config.supabaseAnonKey}`,
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify(args),
  });
  if (res.status === 404) {
    const body = await res.json().catch(() => ({}));
    if (body && body.code === 'PGRST202') throw new IntegrationPendingError(fn);
    return null;
  }
  if (!res.ok) throw new Error(`Falha ao carregar a loja (${res.status}).`);
  return res.json();
}

function publicImageUrl(path) {
  if (!path) return null;
  if (/^https?:\/\//.test(path)) return path;
  return `${config.supabaseUrl}/storage/v1/object/public/${config.publicBucket}/${String(path).replace(/^\/+/, '')}`;
}

const mapBanner = (b, i, prefix) => ({
  id: b.id || `${prefix}-${i}`,
  alt: b.alt || '',
  href: b.href || 'produtos',
  imageUrl: publicImageUrl(b.image_path),
  mobileImageUrl: publicImageUrl(b.mobile_image_path),
});

function mapStore(raw) {
  const s = raw || {};
  const list = (v) => (Array.isArray(v) ? v : []);
  return {
    id: s.id,
    slug: s.slug,
    name: s.name,
    logoUrl: publicImageUrl(s.logo_path),
    template: 'modern',
    theme: s.theme || {},
    topbar: { enabled: s.topbar?.enabled !== false, messages: list(s.topbar?.messages).map(String).slice(0, 4) },
    banners: list(s.banners).map((b, i) => mapBanner(b, i, 'banner')).filter((b) => b.imageUrl),
    sideBanners: list(s.side_banners).map((b, i) => mapBanner(b, i, 'side')).filter((b) => b.imageUrl),
    promoBanners: list(s.promo_banners).map((b, i) => mapBanner(b, i, 'promo')).filter((b) => b.imageUrl),
    categories: list(s.categories).map((c) => ({ slug: c.slug, imageUrl: publicImageUrl(c.image_path) })),
    showcases: list(s.showcases).map((v, i) => ({
      id: v.id || `showcase-${i}`,
      type: ['promoBanners', 'trust'].includes(v.type) ? v.type : undefined,
      title: v.title || '',
      source: ['category', 'featured', 'sale', 'new'].includes(v.source) ? v.source : 'featured',
      categorySlug: v.category_slug || null,
      layout: v.layout === 'list' ? 'list' : 'carousel',
      limit: Math.min(Number(v.limit) || 12, 24),
    })),
    featuredProductIds: list(s.featured_product_ids).map(String),
    trust: list(s.trust).slice(0, 4),
    payments: s.payments || {},
    shipping: s.shipping || {},
    newsletter: { enabled: false, ...(s.newsletter || {}) },
    texts: s.texts || {},
    company: s.company || {},
    contact: s.contact || {},
    social: s.social || {},
    demo: false,
  };
}

function mapProduct(raw) {
  const categoryName = raw.category ? String(raw.category).trim() : '';
  return finalizeProduct({
    id: raw.id,
    name: raw.name,
    description: raw.description,
    category: categoryName ? { slug: slugify(categoryName), name: categoryName } : null,
    price: raw.price,
    compareAtPrice: raw.compare_at_price,
    createdAt: raw.created_at,
    images: (raw.images || []).map((img) => ({ url: publicImageUrl(img.path), alt: img.alt || raw.name, color: img.color || null })),
    variants: (raw.variants || []).map((v) => ({
      id: v.id,
      size: v.size,
      color: v.color,
      stock: ['available', 'low', 'out'].includes(v.stock) ? v.stock : 'out',
      maxQty: Math.min(Number(v.max_qty) || 0, MAX_PURCHASE_QTY),
    })),
  });
}

export const supabaseSource = {
  kind: 'supabase',
  async getStorefront(slug) {
    const storeRaw = await rpc('shop_public_store', { p_slug: slug });
    if (!storeRaw) return null;
    const list = (await rpc('shop_public_catalog', { p_slug: slug })) || [];
    const products = list.map(mapProduct);
    return { store: mapStore(storeRaw), products, categories: categoriesFromProducts(products) };
  },
  async getProduct(slug, productId) {
    if (!/^[0-9a-f-]{36}$/i.test(productId)) return null;
    const raw = await rpc('shop_public_product', { p_slug: slug, p_product_id: productId });
    return raw ? mapProduct(raw) : null;
  },
  // Validação de cupom no servidor (Etapa 5: shop_coupons). Até lá, lança IntegrationPendingError.
  async validateCoupon(slug, code) {
    const raw = await rpc('shop_public_coupon', { p_slug: slug, p_code: String(code || '').trim() });
    return raw ? { code: raw.code, kind: raw.kind, value: Number(raw.value), label: raw.label || '' } : null;
  },
};
