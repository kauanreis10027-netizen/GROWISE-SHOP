// Fonte REAL: dados do GROWISE CONTROL pela Edge Function pública "shop-public" (Etapa 3).
// A vitrine nunca lê tabelas: a função só devolve o que a loja PUBLICOU no painel do CONTROL
// (configuração publicada, categorias ativas e produtos publicados, sem custo e sem estoque exato).
import { DEFAULT_PROMOS, presetArt, PROMO_PRESETS } from './categoryArt.js';
import { config } from '../lib/env.js';
import { categoriesFromProducts, finalizeProduct, MAX_PURCHASE_QTY } from './contract.js';

export class IntegrationPendingError extends Error {
  constructor(fn) {
    super(`Integração pendente: ${fn} ainda não está disponível.`);
    this.name = 'IntegrationPendingError';
  }
}

async function call(body, fn = 'shop-public') {
  let res;
  try {
    res = await fetch(`${config.supabaseUrl}/functions/v1/${fn}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
  } catch {
    throw new Error('Sem conexão com a internet.');
  }
  const data = await res.json().catch(() => null);
  if (res.status === 404 && (data?.error === 'not_available' || data?.error === 'product_not_found')) return null;
  if (res.status === 404 && !data) throw new IntegrationPendingError('shop-public');
  if (!res.ok || !data || data.ok === false) throw Object.assign(new Error(data?.message || `Falha ao carregar a loja (${res.status}).`), { code: data?.error || null });
  return data.data;
}

const publicImageUrl = (path) => {
  if (!path || typeof path !== 'string') return null;
  if (/^https:\/\//.test(path)) return path;
  return `${config.supabaseUrl}/storage/v1/object/public/${config.publicBucket}/${path.replace(/^\/+/, '').split('/').map(encodeURIComponent).join('/')}`;
};
const publicVideoUrl = (path) => {
  if (!path || typeof path !== 'string' || /^https?:/.test(path)) return null;
  return `${config.supabaseUrl}/storage/v1/object/public/${config.videoBucket}/${path.replace(/^\/+/, '').split('/').map(encodeURIComponent).join('/')}`;
};
const list = (v) => (Array.isArray(v) ? v.filter((x) => x && typeof x === 'object') : []);
const str = (v) => (typeof v === 'string' ? v.trim() : '');
const on = (x) => x.enabled !== false;
// arte de fábrica sugerida para cada tipo de categoria (pelo nome ou endereço da categoria)
const AUTO_PRESETS = [[/bon[eé]/, 'bones'], [/acess/, 'acessorios'], [/jaquet|blus|moletom|casaco/, 'jaquetas'], [/camis|camiset/, 'camisetas'], [/cal[cç]a|bermud|short/, 'calcas'], [/t[eê]nis|cal[cç]ad|sapat/, 'calcados']];

const mapBanner = (b, i, prefix) => ({
  id: `${prefix}-${i}`,
  alt: str(b.title) || str(b.alt),
  title: str(b.title), subtitle: str(b.subtitle), buttonText: str(b.buttonText),
  href: str(b.href),
  // imagem enviada pela loja; sem ela, a arte de fábrica (imagens promocionais prontas)
  imageUrl: publicImageUrl(b.imagePath) || (PROMO_PRESETS[b.preset] ? 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(presetArt(b.preset)) : null),
  tone: !publicImageUrl(b.imagePath) && PROMO_PRESETS[b.preset] ? PROMO_PRESETS[b.preset].tone : 'photo',
  mobileImageUrl: publicImageUrl(b.mobileImagePath),
  // banner em vídeo (Etapa 4.2): vídeo + capa (primeiro quadro) para computador e, opcional, celular
  videoUrl: publicVideoUrl(b.videoPath),
  videoW: Number(b.videoW) || 0,
  videoH: Number(b.videoH) || 0,
  mobileVideoUrl: publicVideoUrl(b.mobileVideoPath),
  posterUrl: publicImageUrl(b.posterPath),
  mobilePosterUrl: publicImageUrl(b.mobilePosterPath),
});

// Configuração publicada no painel (contrato v2 do CONTROL) → modelo da vitrine MODERN
export function mapStore(raw) {
  const st = raw.store || {};
  const c = raw.config || {};
  const caps = raw.capabilities || {};
  const sections = list(c.sections).length ? list(c.sections) : [{ type: 'hero' }, { type: 'categories' }, { type: 'products' }, { type: 'promo_banners' }, { type: 'benefits' }];
  const visible = (t) => sections.some((s) => s.type === t && on(s));
  const categories = list(raw.categories).map((k) => ({ slug: k.slug, name: k.name, imageUrl: publicImageUrl(k.image_path) }));

  // imagens promocionais em pares: o 1º par fica onde a loja colocou o bloco; os outros pares, entre as vitrines
  const promoList = (() => {
    const own = list(c.promoBanners);
    const n = Math.max(DEFAULT_PROMOS.length, own.length - (own.length % 2));
    return Array.from({ length: Math.min(n, 12) }, (_, i) => {
      const b = own[i]; const def = DEFAULT_PROMOS[i] || DEFAULT_PROMOS[i % 2];
      if (b && !on(b)) return null;
      return mapBanner(b ? { ...b, preset: PROMO_PRESETS[b.preset] ? b.preset : def.preset, href: b.href || def.href } : def, i, 'promo');
    });
  })();
  const promoOn = visible('promo_banners');
  let nextPair = 1;
  // blocos da página inicial na ordem escolhida pela loja
  const showcases = [];
  for (const [i, s] of sections.entries()) {
    if (!on(s)) continue;
    if (s.type === 'products') {
      showcases.push({ id: `new-${i}`, source: 'new', title: str(s.title) || 'Novidades', layout: 'carousel', limit: 12 });
      showcases.push({ id: `sale-${i}`, source: 'sale', title: 'Ofertas', layout: 'carousel', limit: 12 });
      // os pares extras de imagens promocionais entram sozinhos entre as vitrines de categoria (a cada 2 vitrines)
      categories.forEach((k, ci) => {
        showcases.push({ id: `cat-${k.slug}`, source: 'category', categorySlug: k.slug, title: k.name, layout: 'carousel', limit: 12 });
        // vaga para um par extra; se a loja não tiver imagens para ele, o bloco não aparece
        if (promoOn && ci % 2 === 1 && nextPair < 6) showcases.push({ id: `promo-pair-${nextPair}`, type: 'promoBanners', pair: nextPair++ });
      });
    } else if (s.type === 'promo_banners') showcases.push({ id: `promo-${i}`, type: 'promoBanners', pair: 0 });
    else if (s.type === 'benefits') showcases.push({ id: `trust-${i}`, type: 'trust' });
    else if (s.type === 'text_image') showcases.push({ id: `text-${i}`, type: 'textImage', title: str(s.title), text: str(s.text), imageUrl: publicImageUrl(s.imagePath) });
  }

  const contact = c.contact || {};
  const company = c.company || {};
  const pages = list(c.pages).filter((p) => on(p) && str(p.slug) && str(p.body)).map((p) => ({ slug: str(p.slug), title: str(p.title) || str(p.slug), text: str(p.body) }));
  return {
    slug: st.slug,
    name: st.name,
    logoUrl: publicImageUrl(c.identity?.logoPath) || publicImageUrl(c.identity?.logoPosterPath),
    // logo animada (Etapa 4.4): vídeo curto em repetição; a capa vale como imagem parada e ícone da aba
    logoVideoUrl: publicVideoUrl(c.identity?.logoVideoPath),
    logoShape: c.identity?.logoShape === 'round' ? 'round' : 'original',
    // menu personalizado (vazio = menu automático: Início, Produtos, Contato e páginas)
    menu: list(c.menu).filter((m) => on(m) && str(m.label) && str(m.href)).slice(0, 12).map((m) => ({ label: str(m.label), href: str(m.href) })),
    footerAbout: str(c.footer?.about),
    template: 'modern',
    theme: c.theme || {},
    // barra de avisos só aparece se estiver ligada E tiver ao menos uma mensagem
    topbar: (() => { const m = (Array.isArray(c.topbar?.messages) ? c.topbar.messages : []).map((x) => String(x).trim()).filter(Boolean).slice(0, 5); return { enabled: c.topbar?.enabled === true && m.length > 0, messages: m }; })(),
    banners: visible('hero') ? list(c.banners).filter(on).map((b, i) => mapBanner(b, i, 'banner')).filter((b) => b.imageUrl || b.videoUrl) : [],
    sideBanners: list(c.sideBanners).filter(on).map((b, i) => mapBanner(b, i, 'side')).filter((b) => b.imageUrl),
    // em pares: o 1º par sempre aparece (sem imagem própria, usa a arte padrão); a loja pode adicionar mais pares
    promoBanners: promoList.map((b) => (b && b.imageUrl ? b : null)),
    // faixa de marcas: logos enviados pela loja (círculos); só aparece se a loja colocar ao menos um
    brands: list(c.brands).filter(on).map((b, i) => ({ id: `brand-${i}`, name: str(b.name), href: str(b.href), imageUrl: publicImageUrl(b.imagePath) })).filter((b) => b.imageUrl).slice(0, 16),
    categories,
    showCategoryCircles: visible('categories'),
    showcases,
    featuredProductIds: [],
    trust: list(c.benefits).filter((b) => on(b) && str(b.title)).map((b) => ({ icon: str(b.icon) || 'check', title: str(b.title), text: str(b.text) })).slice(0, 8),
    // selos do rodapé conforme o que a loja tem ligado de verdade
    payments: {
      // forma de receber: "online" (Mercado Pago conectado) ou "whatsapp" (pedido enviado à loja pelo WhatsApp; a loja combina o pagamento)
      mode: (caps.pix || caps.card) && c.payments?.mode !== 'whatsapp' ? 'online' : 'whatsapp',
      pixKey: str(c.payments?.pixKey).slice(0, 140),
      pixHolder: str(c.payments?.pixHolder).slice(0, 80),
      methods: (caps.pix || caps.card) && c.payments?.mode !== 'whatsapp'
        ? (caps.card ? ['pix', 'visa', 'mastercard', 'elo', 'amex', 'hipercard'] : ['pix'])
        : str(c.payments?.pixKey) ? ['pix'] : [],
      // desconto no Pix: só aparece quando a loja tem Pix e o desconto está liberado (o servidor cobra esse valor no Pix)
      pixDiscountPercent: caps.pix && caps.pix_discount && c.payments?.mode !== 'whatsapp' ? Math.min(30, Math.max(0, Number(c.payments?.pixDiscountPercent) || 0)) : 0,
    },
    // "só retirada" (escolhido no painel): sem entrega em casa; o selo do rodapé mostra a retirada
    shipping: { mode: c.shipping?.mode === 'retirada' ? 'retirada' : 'envio', carriers: c.shipping?.mode === 'retirada' ? ['Retirada na loja'] : caps.me_shipping ? ['Correios', 'Transportadoras'] : c.shipping?.table ? ['Entrega da loja'] : [] },
    shippingTable: c.shipping?.table && typeof c.shipping.table === 'object' ? c.shipping.table : null,
    newsletter: { enabled: caps.newsletter === true },
    texts: { shipping: str(c.shipping?.text), footer: str(c.seo?.description) },
    customPages: pages,
    faq: list(c.faq).filter((x) => str(x.q)).map((x) => ({ q: str(x.q), a: str(x.a) })),
    seo: { title: str(c.seo?.title), description: str(c.seo?.description) },
    company: { legalName: str(company.name), document: str(company.cnpj) },
    contact: { whatsapp: str(contact.whatsapp), email: str(contact.email), address: str(company.address) },
    social: c.social || {},
    capabilities: caps,
    demo: false,
  };
}

export function mapProduct(raw) {
  return finalizeProduct({
    id: raw.id,
    name: raw.name,
    brand: typeof raw.brand === 'string' && raw.brand.trim() ? raw.brand.trim() : null,
    description: raw.description,
    category: raw.category && raw.category.slug ? { slug: raw.category.slug, name: raw.category.name } : null,
    price: Number(raw.price),
    compareAtPrice: raw.compare_at_price != null ? Number(raw.compare_at_price) : null,
    createdAt: raw.created_at,
    images: list(raw.images).map((img) => ({ url: publicImageUrl(img.path), alt: img.alt || raw.name, color: img.color || null })),
    variants: list(raw.variants).map((v) => ({
      id: v.id,
      // tamanhos curtos em maiúsculas (p, gg → P, GG); cor com inicial maiúscula (preta → Preta)
      size: typeof v.size === 'string' && /^[a-z]{1,4}$/i.test(v.size.trim()) ? v.size.trim().toUpperCase() : v.size,
      color: typeof v.color === 'string' && v.color.trim() ? v.color.trim().charAt(0).toUpperCase() + v.color.trim().slice(1) : v.color,
      stock: ['available', 'low', 'out'].includes(v.stock) ? v.stock : 'out',
      maxQty: Math.min(Number(v.max_qty) || 0, MAX_PURCHASE_QTY),
    })),
  });
}

// Monta loja + catálogo a partir da resposta pública (também usado pela prévia do painel do CONTROL)
export function buildStorefront(raw) {
  const store = mapStore(raw);
  const products = list(raw.products).map(mapProduct);
  // categorias da vitrine: as da loja (ordem do painel) que têm produtos publicados
  // todas as categorias ATIVAS da loja aparecem (na ordem do painel), mesmo antes de ter produtos;
  // sem imagem própria, usam a foto do primeiro produto da categoria
  const fromProducts = categoriesFromProducts(products);
  // círculo da categoria: a imagem que a loja enviou; se for o desenho padrão, a foto de um produto da categoria
  const isDefaultArt = (url) => !url || /\/categories\/padrao-/.test(url);
  const categories = [
    ...store.categories.map((k) => {
      const fp = fromProducts.find((x) => x.slug === k.slug);
      return { slug: k.slug, name: k.name, imageUrl: (isDefaultArt(k.imageUrl) ? fp?.imageUrl : k.imageUrl) || k.imageUrl || null, productCount: fp?.productCount || 0 };
    }),
    ...fromProducts.filter((x) => !store.categories.some((k) => k.slug === x.slug)),
  ];
  store.categories = store.categories.map((k) => ({ ...k, imageUrl: categories.find((x) => x.slug === k.slug)?.imageUrl || k.imageUrl }));

  // pares extras de imagens promocionais: se a loja só tem o par principal, a vitrine monta sozinha
  // "Nossa coleção de ..." para as categorias com produtos (arte de fábrica que combina com a categoria)
  if (store.promoBanners.length <= 2) {
    const used = new Set(store.promoBanners.filter(Boolean).map((b) => b.href));
    const auto = categories.filter((k) => k.productCount > 0 && !used.has(`categoria/${k.slug}`)).map((k) => {
      const key = `${k.slug} ${k.name}`.toLowerCase();
      const preset = (AUTO_PRESETS.find(([re]) => re.test(key)) || [])[1];
      return preset ? { preset, title: `NOSSA COLEÇÃO DE ${k.name.toUpperCase()}`, href: `categoria/${k.slug}` } : null;
    }).filter(Boolean);
    const even = auto.slice(0, auto.length - (auto.length % 2)).slice(0, 8);
    store.promoBanners = [...store.promoBanners, ...even.map((b, i) => mapBanner(b, i + 2, 'promo'))];
  }
  return { store, products, categories };
}

export const supabaseSource = {
  kind: 'supabase',
  async getStorefront(slug) {
    const raw = await call({ action: 'storefront', slug });
    return raw ? buildStorefront(raw) : null;
  },
  async getProduct(slug, productId) {
    if (!/^[0-9a-f-]{36}$/i.test(productId)) return null;
    const raw = await call({ action: 'product', slug, product_id: productId });
    return raw ? mapProduct(raw) : null;
  },
  // Pedido (Etapa 5): o servidor recalcula preços e estoque e reserva o estoque; devolve { number, token, total }
  async createOrder(slug, order, session) {
    return call({ action: 'create_order', slug, session, order });
  },
  // Conta do cliente (Etapa 5.1): a sessão fica só neste aparelho; o servidor confere a cada uso.
  account: {
    register: (slug, f) => call({ action: 'register', slug, name: f.name, email: f.email, phone: f.phone || undefined, password: f.password }),
    login: (slug, email, password) => call({ action: 'login', slug, email, password }),
    me: (slug, session) => call({ action: 'me', slug, session }),
    logout: (slug, session) => call({ action: 'logout', slug, session }).catch(() => null),
    orders: async (slug, session) => {
      const r = await call({ action: 'my_orders', slug, session });
      return list(r?.orders).map((o) => ({ ...o, imageUrl: publicImageUrl(o.image_path) }));
    },
    resetRequest: (slug, email) => call({ action: 'reset_request', slug, email }),
    resetConfirm: (slug, email, code, password) => call({ action: 'reset_confirm', slug, email, code, password }),
    remove: (slug, session, password) => call({ action: 'delete_account', slug, session, password }),
    update: (slug, session, f) => call({ action: 'update_profile', slug, session, name: f.name, phone: f.phone || undefined }),
    changePassword: (slug, session, current, password) => call({ action: 'change_password', slug, session, current, password }),
  },
  // Acompanhamento do pedido pelo código do link
  // Etapa 6: pagamento no Mercado Pago (o servidor cria o checkout e confere o pagamento na API do Mercado Pago)
  async payOrder(slug, token) { return (await call({ action: 'pay', slug, token }, 'shop-mp')).url; },
  async shippingQuote(slug, cep, items) { return (await call({ action: 'shipping', slug, cep, items })).options || []; },
  async pixOrder(slug, token) { return call({ action: 'pix', slug, token }, 'shop-mp'); },
  async cardPay(slug, token, card) { return call({ action: 'card', slug, token, card }, 'shop-mp'); },
  async checkPayment(slug, token) { return call({ action: 'check', slug, token }, 'shop-mp').catch(() => null); },
  async getOrder(slug, token) {
    if (!/^[A-Za-z0-9]{24}$/.test(token || '')) return null;
    try { const o = await call({ action: 'order', slug, token }); return o && { ...o, items: list(o.items).map((i) => ({ ...i, imageUrl: publicImageUrl(i.image_path) })) }; } catch (e) { if (e.code === 'order_not_found') return null; throw e; }
  },
  // Newsletter do rodapé: o e-mail fica salvo na loja (lista no CONTROL)
  async newsletter(slug, email) { return call({ action: 'newsletter', slug, email }); },
  // Cupons só existem a partir da Etapa 5 (checkout). Até lá, a caixa de cupom não aparece.
  async validateCoupon() {
    throw new IntegrationPendingError('cupom');
  },
};
