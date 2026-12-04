// =====================================================================================
// Contrato de dados da vitrine (formato NORMALIZADO usado pelas páginas).
// Qualquer fonte (demo ou Supabase) entrega exatamente este formato.
// Nada aqui contém dado privado: custo, CNPJ, e-mail interno, estoque exato etc. NÃO fazem parte do contrato.
//
// @typedef {Object} StoreTheme          cores em hexadecimal (ver MODERN_DEFAULTS em templates/modern/theme.js)
// @property {string} headerBg  @property {string} headerText  @property {string} primary  @property {string} accent
// @property {string} background  @property {string} text  @property {string} footerBg  @property {string} footerText
//
// @typedef {Object} Banner
// @property {string} id
// @property {string} alt                texto alternativo (o texto da arte fica na própria imagem)
// @property {string} href               caminho da loja ("categoria/camisetas") ou URL https
// @property {string} imageUrl
// @property {string|null} [mobileImageUrl]
//
// @typedef {Object} Showcase
// @property {string} id
// @property {'promoBanners'|'trust'} [type]   blocos especiais entre vitrines
// @property {string} [title]
// @property {'category'|'featured'|'sale'|'new'} [source]
// @property {string|null} [categorySlug]
// @property {'carousel'|'list'} [layout]
// @property {number} [limit]
//
// @typedef {Object} Store
// @property {string} id
// @property {string} slug               stores.public_slug
// @property {string} name               stores.display_name || stores.name
// @property {string|null} logoUrl
// @property {'modern'} template
// @property {StoreTheme} theme
// @property {{enabled:boolean, messages:string[]}} topbar
// @property {Banner[]} banners  @property {Banner[]} sideBanners  @property {Banner[]} promoBanners
// @property {{slug:string, imageUrl:string|null}[]} categories   ordem/imagem das categorias em destaque
// @property {Showcase[]} showcases
// @property {string[]} featuredProductIds
// @property {{icon:string, title:string, text?:string}[]} trust
// @property {{pixDiscountPercent?:number, maxInstallments?:number, minInstallmentValue?:number, methods?:string[]}} payments
// @property {{freeShippingAbove?:number, carriers?:string[], options?:{name:string, price:number, days?:string, cepPrefixes?:string, freeEligible?:boolean}[]}} shipping
// @property {{enabled:boolean, title?:string, subtitle?:string}} newsletter
// @property {{about?:string, exchanges?:string, shipping?:string, privacy?:string, terms?:string, footer?:string}} texts
// @property {{legalName?:string, document?:string}} company
// @property {{whatsapp?:string, email?:string, phone?:string, address?:string, hours?:string}} contact
// @property {{instagram?:string, facebook?:string, tiktok?:string, youtube?:string}} social
// @property {boolean} demo
//
// @typedef {Object} Category
// @property {string} slug
// @property {string} name
// @property {string|null} imageUrl
// @property {number} productCount
//
// @typedef {Object} Variant
// @property {string} id                 product_variants.id
// @property {string} size
// @property {string} color
// @property {'available'|'low'|'out'} stock
// @property {number} maxQty             limite de compra (nunca o estoque exato; teto de 10)
//
// @typedef {Object} Product
// @property {string} id                 products.id
// @property {string} name
// @property {string} slug
// @property {string} description
// @property {{slug:string, name:string}|null} category
// @property {number} price
// @property {number|null} compareAtPrice
// @property {{url:string, alt:string, color:string|null}[]} images
// @property {string[]} sizes            em ordem de grade
// @property {{name:string, hex:string}[]} colors
// @property {Variant[]} variants
// @property {'available'|'low'|'out'} stock
// @property {string} createdAt
// =====================================================================================

import { slugify } from '../lib/format.js';

export const MAX_PURCHASE_QTY = 10;
export const LOW_STOCK_THRESHOLD = 3;

const SIZE_ORDER = ['RN', 'PP', 'P', 'M', 'G', 'GG', 'XG', 'XGG', 'EG', 'EGG', 'G1', 'G2', 'G3', 'G4', 'U', 'UNICO', 'ÚNICO'];

export function sortSizes(sizes) {
  const rank = (s) => {
    const up = String(s).trim().toUpperCase();
    const i = SIZE_ORDER.indexOf(up);
    if (i >= 0) return [0, i];
    const n = parseFloat(up.replace(',', '.'));
    if (Number.isFinite(n)) return [1, n];
    return [2, up];
  };
  return [...new Set(sizes)].sort((a, b) => {
    const ra = rank(a), rb = rank(b);
    if (ra[0] !== rb[0]) return ra[0] - rb[0];
    return ra[1] < rb[1] ? -1 : ra[1] > rb[1] ? 1 : 0;
  });
}

// O CONTROL guarda a cor como texto livre ("Preta", "Azul marinho"...). Mapeia para uma amostra visual.
const COLOR_HEX = [
  [/^(preto|preta|black)/, '#111111'],
  [/^(branco|branca|white)/, '#f5f5f2'],
  [/^off/, '#efeadf'],
  [/marinho|navy/, '#1f2a44'],
  [/^azul claro|celeste|bebe/, '#9cc3e6'],
  [/^azul|jeans|indigo/, '#2f5aa8'],
  [/^verde militar|oliva|musgo/, '#5b6236'],
  [/^verde/, '#2f7a4f'],
  [/^vermelh|red/, '#b3261e'],
  [/^vinho|bordo/, '#6e1f2f'],
  [/^rosa|pink/, '#e7a1b5'],
  [/^lilas|roxo|lavanda/, '#8e72b8'],
  [/^amarel|mostarda/, '#d9a521'],
  [/^laranja|terracota/, '#c8642c'],
  [/^bege|areia|nude|caqui|khaki/, '#d6c3a5'],
  [/^marrom|caramelo|chocolate|cafe/, '#7a4e2d'],
  [/^cinza|mescla|grafite|chumbo/, '#8a8d91'],
];

export function colorHex(name) {
  const key = slugify(name).replace(/-/g, ' ');
  for (const [re, hex] of COLOR_HEX) if (re.test(key)) return hex;
  return '#c9c9c9';
}

export function stockFromQty(available) {
  const n = Number(available) || 0;
  if (n <= 0) return 'out';
  if (n <= LOW_STOCK_THRESHOLD) return 'low';
  return 'available';
}

export function aggregateStock(variants) {
  if (variants.some((v) => v.stock === 'available')) return 'available';
  if (variants.some((v) => v.stock === 'low')) return 'low';
  return 'out';
}

// Completa campos derivados de um produto vindo de qualquer fonte.
export function finalizeProduct(p) {
  const variants = (p.variants || []).map((v) => ({
    id: String(v.id),
    size: String(v.size ?? '').trim() || 'Único',
    color: String(v.color ?? '').trim() || 'Única',
    stock: v.stock || 'out',
    maxQty: Math.max(0, Math.min(MAX_PURCHASE_QTY, Number(v.maxQty) || 0)),
  }));
  const colorNames = [...new Set(variants.map((v) => v.color))];
  return {
    id: String(p.id),
    name: p.name,
    brand: p.brand || null,
    slug: p.slug || slugify(p.name),
    description: p.description || '',
    category: p.category || null,
    price: Number(p.price) || 0,
    compareAtPrice: p.compareAtPrice != null && Number(p.compareAtPrice) > Number(p.price) ? Number(p.compareAtPrice) : null,
    images: (p.images || []).filter((i) => i && i.url),
    sizes: sortSizes(variants.map((v) => v.size)),
    colors: colorNames.map((name) => ({ name, hex: colorHex(name) })),
    variants,
    stock: aggregateStock(variants),
    createdAt: p.createdAt || '',
  };
}

export function categoriesFromProducts(products, extra = {}) {
  const map = new Map();
  for (const p of products) {
    if (!p.category) continue;
    const cur = map.get(p.category.slug) || { slug: p.category.slug, name: p.category.name, imageUrl: null, productCount: 0 };
    cur.productCount += 1;
    if (!cur.imageUrl && p.images[0]) cur.imageUrl = extra[p.category.slug] || p.images[0].url;
    map.set(p.category.slug, cur);
  }
  return [...map.values()].sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
}

export function productPath(product) {
  return `produto/${encodeURIComponent(product.id)}/${product.slug}`;
}
