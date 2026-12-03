// Prévia do painel: completa a loja com CONTEÚDO DE EXEMPLO onde ela ainda está vazia.
// - Só roda na prévia do CONTROL (rota /__preview). A loja publicada nunca usa este arquivo.
// - Tudo o que é exemplo fica marcado (selo "Exemplo" e aviso de onde trocar) e não gera pedido.
// - Cada parte some sozinha quando o lojista coloca a dele (logo, banner, categorias, produtos...).
// - Blocos que o lojista ESCONDEU na ordem da página inicial continuam escondidos.
import { DEMO_PRODUCTS, DEMO_STORE } from '../data/demoCatalog.js';
import { categoriesFromProducts, finalizeProduct } from '../data/contract.js';
import { bannerArt } from '../data/demoImages.js';

// banners de exemplo com o NOME DA LOJA do lojista (não de uma loja fictícia)
const t = (shape, color, x, y, sc, r) => ({ shape, color, x, y, s: sc, r });
function demoArt(name) {
  const k = String(name || 'SUA LOJA').toUpperCase().slice(0, 28);
  return {
    banners: [
      { id: 'b1', alt: 'Banner de exemplo', href: 'produtos', imageUrl: bannerArt({ kicker: k, title: 'BEM-VINDO', subtitle: 'Seu banner principal aparece aqui', note: 'SUA PROMOÇÃO AQUI', shapes: [t('hoodie', '#1d1d1d', 690, 170, 1.15, -6), t('jacket', '#2f6b45', 880, 210, 1.05, 8), t('sneaker', '#f2f2f2', 700, 560, 0.9, -4)] }) },
      { id: 'b2', alt: 'Banner de exemplo', href: 'produtos', imageUrl: bannerArt({ kicker: k, title: 'NOVIDADES', subtitle: 'Use imagem ou vídeo em repetição', note: 'VER COLEÇÃO', shapes: [t('jacket', '#e9e6df', 700, 180, 1.2, -5), t('hoodie', '#5b6236', 900, 230, 1.0, 7)] }) },
    ],
    sideBanners: [{ id: 's1', alt: 'Banner lateral de exemplo', href: 'produtos', imageUrl: bannerArt({ w: 900, h: 870, kicker: k, title: 'ENVIO', subtitle: 'Para todo o Brasil', align: 'center', shapes: [t('tee', '#f5f5f2', 250, 380, 1.0, -8)] }) }],
    promoBanners: [
      { id: 'p1', alt: 'Imagem promocional de exemplo', href: 'produtos', imageUrl: bannerArt({ w: 1280, h: 620, kicker: k, title: 'CALÇADOS', subtitle: 'Destaque uma categoria', tone: 'light', shapes: [t('sneaker', '#111111', 640, 150, 1.3, -6)] }) },
      { id: 'p2', alt: 'Imagem promocional de exemplo', href: 'produtos', imageUrl: bannerArt({ w: 1280, h: 620, kicker: k, title: 'OFERTAS', subtitle: 'Ou uma promoção da semana', shapes: [t('hoodie', '#2b2b2b', 700, 60, 1.2, -6), t('hoodie', '#e9e6df', 880, 90, 1.1, 8)] }) },
    ],
  };
}

const MIN_PRODUCTS = 10;
const DEMO_CATS = ['camisetas', 'blusas-jaquetas', 'calcas-bermudas', 'tenis-calcados', 'bones', 'acessorios'];
const demoCatImage = Object.fromEntries(DEMO_STORE.categories.map((c) => [c.slug, c.imageUrl]));

function sectionVisible(raw, type) {
  const secs = Array.isArray(raw?.config?.sections) ? raw.config.sections : null;
  if (!secs || !secs.length) return true; // sem ordem salva = padrão (tudo visível)
  const s = secs.find((x) => x && x.type === type);
  return !!s && s.enabled !== false;
}

const tag = (items, edit, label) => items.map((x) => ({ ...x, id: 'exemplo-' + x.id, example: { edit, label } }));

export function fillWithDemo(data, raw) {
  const store = { ...data.store, preview: true };
  const filled = [];
  const cfg = raw?.config || {};
  const art = demoArt(store.name);

  // logotipo
  if (!store.logoUrl) { store.logoPlaceholder = true; filled.push('logo'); }

  // barra de avisos (só se o lojista não desligou de propósito)
  if (!store.topbar?.enabled && cfg.topbar?.enabled !== false) {
    store.topbar = { enabled: true, messages: ['Frete grátis acima de R$ 199', '5% de desconto no Pix', 'Troca fácil em até 7 dias'], example: true };
    filled.push('topbar');
  }

  // banners
  if (!(store.banners || []).length && sectionVisible(raw, 'hero')) {
    store.banners = tag(art.banners, 'inicio:banners', 'Adicione seu banner ou vídeo');
    if (!(store.sideBanners || []).length) store.sideBanners = tag(art.sideBanners, 'inicio:lateral', 'Adicione seu banner lateral');
    filled.push('banners');
  }
  if (!(store.promoBanners || []).length && sectionVisible(raw, 'promo_banners')) {
    store.promoBanners = tag(art.promoBanners, 'inicio:promo', 'Adicione sua imagem promocional');
    filled.push('promo');
  }
  if (!(store.trust || []).length && sectionVisible(raw, 'benefits')) {
    store.trust = DEMO_STORE.trust.map((t) => ({ ...t, example: true }));
    filled.push('trust');
  }

  // produtos: completa até MIN_PRODUCTS com produtos de exemplo (nunca no lugar dos reais)
  let products = data.products;
  if (products.length < MIN_PRODUCTS) {
    // intercala as categorias (camiseta, jaqueta, calça, tênis...) para as vitrines ficarem variadas
    const byCat = DEMO_CATS.map((slug) => DEMO_PRODUCTS.map(finalizeProduct).filter((p) => p.category?.slug === slug));
    const mixed = [];
    for (let i = 0; byCat.some((l) => l[i]); i += 1) byCat.forEach((l) => { if (l[i]) mixed.push(l[i]); });
    const extra = mixed
      .map((p) => ({ ...p, id: 'exemplo-' + p.id, demo: true, createdAt: '2001-01-01T00:00:00.000Z' })); // reais sempre antes
    products = [...products, ...extra];
    filled.push('products');
  }

  // categorias: as reais primeiro; se houver poucas, as de exemplo (com imagem) completam os círculos
  const realCats = data.categories || [];
  let categories = realCats;
  if (realCats.length < 4) {
    const demoCats = categoriesFromProducts(products.filter((p) => p.demo), demoCatImage)
      .filter((c) => !realCats.some((r) => r.slug === c.slug))
      .sort((a, b) => DEMO_CATS.indexOf(a.slug) - DEMO_CATS.indexOf(b.slug))
      .map((c) => ({ ...c, imageUrl: demoCatImage[c.slug] || c.imageUrl, demo: true }));
    categories = [...realCats, ...demoCats];
    store.categories = [...(store.categories || []), ...demoCats.filter((c) => !(store.categories || []).some((k) => k.slug === c.slug)).map((c) => ({ slug: c.slug, name: c.name, imageUrl: c.imageUrl, demo: true }))];
    if (demoCats.length) filled.push('categories');
  }

  // vitrines: com poucos produtos reais, mostra também vitrines por categoria de exemplo (como no modelo)
  if (filled.includes('products') && sectionVisible(raw, 'products')) {
    const showcases = [...(store.showcases || [])];
    const at = Math.max(0, showcases.findIndex((s) => s.source === 'sale'));
    const demoShow = ['camisetas', 'blusas-jaquetas', 'calcas-bermudas']
      .filter((slug) => !showcases.some((s) => s.categorySlug === slug))
      .map((slug) => ({ id: 'exemplo-v-' + slug, source: 'category', categorySlug: slug, title: categories.find((c) => c.slug === slug)?.name || slug, layout: 'carousel', limit: 12 }));
    // promoção e benefícios entre as vitrines, como no modelo de referência
    showcases.splice(at, 0, ...demoShow.slice(0, 1));
    showcases.push(...demoShow.slice(1));
    store.showcases = showcases;
  }

  // rodapé
  if (!store.footerAbout && !store.texts?.footer) { store.footerAbout = 'Conte aqui, em uma frase, quem é a sua loja e o que ela vende.'; store.footerExample = true; filled.push('footer'); }

  store.previewFilled = filled;
  return { ...data, store, products, categories };
}
