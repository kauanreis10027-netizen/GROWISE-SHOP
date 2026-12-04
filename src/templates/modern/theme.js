// =====================================================================================
// Modelo MODERN — estrutura de loja comercial (cabeçalho escuro, vitrines por categoria,
// carrinho lateral). Tudo o que muda de uma loja para outra vem da configuração da loja:
// nada de marca, texto ou imagem de lojista fixo no código.
// O lojista escolhe VALORES para as opções abaixo no painel do CONTROL (não é construtor livre).
// =====================================================================================

export const MODERN_DEFAULTS = {
  headerBg: '#000000',
  headerText: '#ffffff',
  primary: '#000000',     // botões (Comprar, Iniciar compra)
  accent: '#fbff2e',      // contador do carrinho, selos de destaque
  background: '#ffffff',
  text: '#000000',
  footerBg: '#000000',
  footerText: '#ffffff',
  // barra de avisos e faixa do menu (como na referência: topo claro, faixas escuras)
  topbarBg: '#111111',
  topbarText: '#ffffff',
  navBg: '#111111',
  navText: '#ffffff',
};

// Esquema das opções editáveis (base para o formulário do painel e para validação no servidor).
export const MODERN_OPTIONS = {
  logo: { type: 'image', label: 'Logotipo', hint: 'PNG/SVG com fundo transparente; aparece sobre a cor do cabeçalho' },
  colors: Object.fromEntries(Object.entries({
    headerBg: 'Fundo do cabeçalho', headerText: 'Texto do cabeçalho', primary: 'Botões', accent: 'Destaque (contador e selos)',
    background: 'Fundo da página', text: 'Texto', footerBg: 'Fundo do rodapé', footerText: 'Texto do rodapé',
  }).map(([k, label]) => [k, { type: 'color', label, default: MODERN_DEFAULTS[k] }])),
  topbar: { enabled: 'boolean', messages: { type: 'list', item: 'text', max: 4, label: 'Mensagens da barra superior (alternam automaticamente)' } },
  banners: { type: 'list', max: 6, label: 'Banners principais (carrossel, na ordem da lista)', item: { image: 'image', mobileImage: 'image', alt: 'text', href: 'link' } },
  sideBanners: { type: 'list', max: 1, label: 'Banner lateral do topo (desktop)', item: { image: 'image', alt: 'text', href: 'link' } },
  promoBanners: { type: 'list', max: 4, label: 'Banners promocionais entre as vitrines (em pares)', item: { image: 'image', alt: 'text', href: 'link' } },
  categories: { type: 'list', label: 'Categorias em destaque (ordem e imagem do círculo)', item: { slug: 'category', image: 'image' }, max: 10 },
  showcases: { type: 'list', max: 8, label: 'Vitrines da página inicial', item: { title: 'text', source: ['category', 'featured', 'sale', 'new'], categorySlug: 'category', layout: ['carousel', 'list'], limit: 'number' } },
  featuredProductIds: { type: 'products', label: 'Produtos em destaque', max: 20 },
  trust: { type: 'list', max: 4, label: 'Selos de confiança', item: { icon: ['truck', 'shield', 'whatsapp', 'refresh', 'card'], title: 'text', text: 'text' } },
  payments: { pixDiscountPercent: 'number', maxInstallments: 'number', minInstallmentValue: 'number', methods: 'multiselect' },
  shipping: { freeShippingAbove: 'number', options: { type: 'list', item: { name: 'text', price: 'number', days: 'text', cepPrefixes: 'text' } }, carriers: 'multiselect' },
  newsletter: { enabled: 'boolean', title: 'text', subtitle: 'text' },
  texts: { about: 'longtext', exchanges: 'longtext', shipping: 'longtext', privacy: 'longtext', terms: 'longtext', footer: 'text' },
  company: { legalName: 'text', document: 'text (CNPJ, se quiser exibir)' },
  contact: { whatsapp: 'phone', email: 'email', phone: 'phone', address: 'text', hours: 'text' },
  social: { instagram: 'url', facebook: 'url', tiktok: 'url', youtube: 'url' },
};

const HEX = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i;
const safeColor = (v, fb) => (HEX.test(String(v || '').trim()) ? String(v).trim() : fb);

function luminance(hex) {
  let h = hex.replace('#', '');
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
const readableOn = (hex) => (luminance(hex) > 0.45 ? '#111111' : '#ffffff');

// Converte o tema em variáveis CSS. Só aceita hexadecimal: nada de CSS arbitrário vindo do banco.
export function themeVars(theme = {}) {
  const t = Object.fromEntries(Object.keys(MODERN_DEFAULTS).map((k) => [k, safeColor(theme[k], MODERN_DEFAULTS[k])]));
  return {
    '--c-header-bg': t.headerBg,
    '--c-header-text': t.headerText,
    '--c-primary': t.primary,
    '--c-on-primary': readableOn(t.primary),
    '--c-accent': t.accent,
    '--c-on-accent': readableOn(t.accent),
    '--c-bg': t.background,
    '--c-text': t.text,
    '--c-footer-bg': t.footerBg,
    '--c-footer-text': t.footerText,
    '--c-topbar-bg': t.topbarBg,
    '--c-topbar-text': t.topbarText,
    '--c-nav-bg': t.navBg,
    '--c-nav-text': t.navText,
    '--c-header-field': luminance(t.headerBg) > 0.45 ? '#f3f3f3' : '#ffffff',
    // contador do carrinho: cor de destaque; se ela some no fundo do cabeçalho (ex.: preto no preto), usa a cor do texto do topo
    '--c-badge': Math.abs(luminance(t.accent) - luminance(t.headerBg)) < 0.2 ? t.headerText : t.accent,
    '--c-on-badge': Math.abs(luminance(t.accent) - luminance(t.headerBg)) < 0.2 ? t.headerBg : readableOn(t.accent),
  };
}
