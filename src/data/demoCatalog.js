// Loja de DEMONSTRAÇÃO (fictícia). Usada só com VITE_SHOP_DATA_SOURCE=demo e sempre sinalizada na tela.
// Serve para visualizar o modelo: em produção, TODO este conteúdo vem da configuração e do cadastro de cada loja.
import { bannerArt, categoryIcon, logoImage, productPhoto } from './demoImages.js';
import { colorHex, MAX_PURCHASE_QTY, stockFromQty } from './contract.js';

const CAT = {
  camisetas: { slug: 'camisetas', name: 'Camisetas' },
  blusas: { slug: 'blusas-jaquetas', name: 'Blusas/Jaquetas' },
  calcas: { slug: 'calcas-bermudas', name: 'Calças/Bermudas' },
  bones: { slug: 'bones', name: 'Bonés' },
  tenis: { slug: 'tenis-calcados', name: 'Tênis/Calçados' },
  acessorios: { slug: 'acessorios', name: 'Acessórios' },
};

// [id, nome, categoria, forma, preço, preço "de", cores, tamanhos, estoque por cor, descrição, dias desde o cadastro]
const RAW = [
  ['demo-01', 'Camiseta Essential Algodão Pima - Preta', 'camisetas', 'tee', 129.9, 179.9, ['Preta'], ['P', 'M', 'G', 'GG'], { Preta: [3, 6, 4, 1] }, 'Camiseta em algodão pima com toque macio, gola canelada reforçada e modelagem regular.', 2],
  ['demo-02', 'Camiseta Essential Algodão Pima - Branca', 'camisetas', 'tee', 129.9, 179.9, ['Branca'], ['P', 'M', 'G', 'GG'], { Branca: [2, 5, 5, 2] }, 'Camiseta em algodão pima com toque macio, gola canelada reforçada e modelagem regular.', 2],
  ['demo-03', 'Camiseta Oversized Heavy - Cinza Mescla', 'camisetas', 'tee', 149.9, 199.9, ['Cinza mescla'], ['P', 'M', 'G', 'GG'], { 'Cinza mescla': [1, 3, 2, 0] }, 'Malha encorpada 260 g, ombro caído e caimento amplo.', 6],
  ['demo-04', 'Polo Piquet Classic - Azul Marinho', 'camisetas', 'polo', 189.9, 259.9, ['Azul marinho', 'Branca'], ['P', 'M', 'G', 'GG'], { 'Azul marinho': [2, 4, 3, 1], Branca: [0, 2, 2, 0] }, 'Polo em piquet com botões perolados e acabamento reforçado.', 12],
  ['demo-05', 'Camiseta Listrada Slim Fit - Branca/Preta', 'camisetas', 'tee', 94.0, 150.0, ['Branca'], ['P', 'M', 'G', 'GG'], { Branca: [5, 3, 2, 0] }, 'Camiseta listrada em malha leve com elastano e modelagem slim.', 4],
  ['demo-06', 'Camiseta Básica Gola V - Verde Militar', 'camisetas', 'tee', 79.9, null, ['Verde militar'], ['P', 'M', 'G'], { 'Verde militar': [0, 0, 0] }, 'Gola V, malha penteada e costura dupla.', 40],
  ['demo-07', 'Jaqueta Corta-Vento Urban - Preta', 'blusas', 'jacket', 349.9, 459.9, ['Preta'], ['P', 'M', 'G', 'GG'], { Preta: [1, 2, 2, 1] }, 'Corta-vento leve com capuz embutido e bolsos com zíper.', 3],
  ['demo-08', 'Moletom Canguru Fleece - Off White', 'blusas', 'hoodie', 279.9, 349.9, ['Off white', 'Preta'], ['P', 'M', 'G', 'GG'], { 'Off white': [2, 3, 2, 1], Preta: [1, 2, 3, 0] }, 'Moletom flanelado por dentro, capuz forrado e punhos canelados.', 8],
  ['demo-09', 'Jaqueta Jeans Trucker - Azul Médio', 'blusas', 'jacket', 299.9, null, ['Jeans'], ['P', 'M', 'G', 'GG'], { Jeans: [1, 1, 2, 0] }, 'Jaqueta trucker em jeans rígido com botões metálicos.', 15],
  ['demo-10', 'Moletom Half Zip - Verde', 'blusas', 'hoodie', 259.9, 329.9, ['Verde'], ['P', 'M', 'G'], { Verde: [2, 2, 1] }, 'Moletom com meio zíper, gola alta e tecido peletizado.', 20],
  ['demo-11', 'Calça Alfaiataria Wide - Preta', 'calcas', 'pants', 229.9, 299.9, ['Preta', 'Caqui'], ['38', '40', '42', '44'], { Preta: [2, 4, 3, 1], Caqui: [1, 2, 0, 0] }, 'Cintura alta, pregas frontais e pernas amplas.', 5],
  ['demo-12', 'Calça Jeans Reta - Azul Escuro', 'calcas', 'pants', 199.9, 249.9, ['Jeans'], ['38', '40', '42', '44', '46'], { Jeans: [2, 5, 4, 2, 1] }, 'Jeans com elastano, lavagem escura e modelagem reta.', 18],
  ['demo-13', 'Bermuda Sarja Chino - Bege', 'calcas', 'shorts', 139.9, 179.9, ['Bege', 'Azul marinho'], ['38', '40', '42', '44'], { Bege: [3, 4, 3, 1], 'Azul marinho': [0, 2, 2, 0] }, 'Sarja com elastano, bolsos faca e barra italiana.', 9],
  ['demo-14', 'Shorts Linho Alfaiataria - Off White', 'calcas', 'shorts', 115.7, 180.0, ['Off white'], ['P', 'M', 'G'], { 'Off white': [3, 3, 2] }, 'Shorts de linho com cós elástico e cordão de ajuste.', 7],
  ['demo-15', 'Boné Aba Curva Classic - Preto', 'bones', 'cap', 129.9, 169.9, ['Preta'], ['Único'], { Preta: [6] }, 'Boné de seis gomos com fecho regulável em metal.', 11],
  ['demo-16', 'Boné Aba Curva Classic - Bege', 'bones', 'cap', 129.9, 169.9, ['Bege'], ['Único'], { Bege: [2] }, 'Boné de seis gomos com fecho regulável em metal.', 11],
  ['demo-17', 'Boné Dad Hat Lavado - Azul Marinho', 'bones', 'cap', 99.9, null, ['Azul marinho'], ['Único'], { 'Azul marinho': [3] }, 'Aba curva, tecido lavado e regulagem traseira.', 25],
  ['demo-18', 'Boné Trucker Tela - Branco', 'bones', 'cap', 109.9, 139.9, ['Branca'], ['Único'], { Branca: [0] }, 'Frente estruturada e tela traseira respirável.', 30],
  ['demo-19', 'Tênis Court Couro - Branco', 'tenis', 'sneaker', 459.9, 599.9, ['Branca'], ['38', '39', '40', '41', '42', '43'], { Branca: [1, 2, 3, 2, 1, 0] }, 'Cabedal em couro, solado de borracha costurado e palmilha macia.', 1],
  ['demo-20', 'Tênis Runner Knit - Preto', 'tenis', 'sneaker', 389.9, 499.9, ['Preta'], ['38', '39', '40', '41', '42'], { Preta: [0, 1, 2, 1, 0] }, 'Cabedal em tricô respirável e entressola com amortecimento.', 14],
  ['demo-21', 'Slide Comfort - Preto', 'tenis', 'sneaker', 149.9, 199.9, ['Preta'], ['37/38', '39/40', '41/42', '43/44'], { Preta: [3, 4, 3, 2] }, 'Chinelo slide com palmilha anatômica em EVA.', 22],
  ['demo-22', 'Bolsa Shoulder Bag Nylon - Preta', 'acessorios', 'bag', 159.9, 199.9, ['Preta'], ['Único'], { Preta: [4] }, 'Shoulder bag em nylon resistente com alça regulável.', 10],
  ['demo-23', 'Mochila Urbana 20L - Cinza', 'acessorios', 'bag', 249.9, null, ['Cinza mescla'], ['Único'], { 'Cinza mescla': [2] }, 'Compartimento acolchoado para notebook de 15" e bolsos laterais.', 35],
];

function build(row) {
  const [id, name, catKey, shape, price, compareAt, colors, sizes, stock, description, daysAgo] = row;
  const variants = [];
  const images = [];
  colors.forEach((color) => {
    sizes.forEach((size, i) => {
      const qty = (stock[color] || [])[i] || 0;
      variants.push({ id: `${id}-${color}-${size}`.toLowerCase().replace(/[^a-z0-9]+/g, '-'), size, color, stock: stockFromQty(qty), maxQty: Math.min(qty, MAX_PURCHASE_QTY) });
    });
    images.push({ url: productPhoto(shape, colorHex(color), 0), alt: `${name} — ${color}`, color });
    images.push({ url: productPhoto(shape, colorHex(color), 1), alt: `${name} — detalhe`, color });
  });
  return { id, name, description, category: CAT[catKey], price, compareAtPrice: compareAt, images, variants, createdAt: new Date(Date.UTC(2026, 10, 30) - daysAgo * 86400000).toISOString() };
}

export const DEMO_PRODUCTS = RAW.map(build);

const t = (shape, color, x, y, s, r) => ({ shape, color, x, y, s, r });

export const DEMO_STORE = {
  id: 'demo-store',
  slug: 'demo',
  name: 'NORTE Store',
  logoUrl: logoImage('NORTE', '#ffffff'),
  template: 'modern',
  theme: { headerBg: '#000000', headerText: '#ffffff', primary: '#000000', accent: '#fbff2e', background: '#ffffff', text: '#000000', footerBg: '#000000', footerText: '#ffffff' },
  topbar: { enabled: true, messages: ['Enviamos para todo o Brasil!', 'Produtos 100% originais', '5% de desconto no Pix'] },
  banners: [
    { id: 'b1', alt: 'Seja bem-vindo — 5% de desconto no Pix', href: 'produtos', imageUrl: bannerArt({ kicker: 'NORTE STORE', title: 'BEM-VINDO', subtitle: 'Moda urbana com envio para todo o Brasil', note: '5% OFF NO PIX', shapes: [t('hoodie', '#1d1d1d', 690, 170, 1.15, -6), t('jacket', '#2f6b45', 880, 210, 1.05, 8), t('sneaker', '#f2f2f2', 700, 560, 0.9, -4)] }) },
    { id: 'b2', alt: 'Coleção de inverno', href: 'categoria/blusas-jaquetas', imageUrl: bannerArt({ kicker: 'NOVA COLEÇÃO', title: 'INVERNO', subtitle: 'Jaquetas e moletons para passar o frio', note: 'VER COLEÇÃO', shapes: [t('jacket', '#e9e6df', 700, 180, 1.2, -5), t('hoodie', '#5b6236', 900, 230, 1.0, 7)] }) },
  ],
  sideBanners: [
    { id: 's1', alt: 'Entregamos em todo o Brasil', href: 'entrega', imageUrl: bannerArt({ w: 900, h: 870, kicker: 'NORTE STORE', title: 'ENVIO', subtitle: 'Para todo o Brasil', align: 'center', shapes: [t('tee', '#f5f5f2', 250, 380, 1.0, -8)] }) },
  ],
  promoBanners: [
    { id: 'p1', alt: 'Nossa coleção de calçados', href: 'categoria/tenis-calcados', imageUrl: bannerArt({ w: 1280, h: 620, kicker: 'NORTE STORE', title: 'CALÇADOS', subtitle: 'Nossa coleção de tênis', tone: 'light', shapes: [t('sneaker', '#111111', 640, 150, 1.3, -6)] }) },
    { id: 'p2', alt: 'Jaquetas e moletons', href: 'categoria/blusas-jaquetas', imageUrl: bannerArt({ w: 1280, h: 620, kicker: 'NORTE STORE', title: 'MOLETONS', subtitle: 'Para passar o frio', shapes: [t('hoodie', '#2b2b2b', 700, 60, 1.2, -6), t('hoodie', '#e9e6df', 880, 90, 1.1, 8)] }) },
  ],
  categories: [
    { slug: 'camisetas', imageUrl: categoryIcon('tee') },
    { slug: 'tenis-calcados', imageUrl: categoryIcon('sneaker') },
    { slug: 'blusas-jaquetas', imageUrl: categoryIcon('hoodie') },
    { slug: 'bones', imageUrl: categoryIcon('cap') },
    { slug: 'calcas-bermudas', imageUrl: categoryIcon('pants') },
    { slug: 'acessorios', imageUrl: categoryIcon('bag') },
  ],
  showcases: [
    { id: 'v1', title: 'Camisetas', source: 'category', categorySlug: 'camisetas', layout: 'carousel' },
    { id: 'promo-1', type: 'promoBanners' },
    { id: 'v2', title: 'Blusas', source: 'category', categorySlug: 'blusas-jaquetas', layout: 'carousel' },
    { id: 'trust', type: 'trust' },
    { id: 'v3', title: 'Calças', source: 'category', categorySlug: 'calcas-bermudas', layout: 'carousel' },
    { id: 'v4', title: 'Tênis', source: 'category', categorySlug: 'tenis-calcados', layout: 'carousel' },
    { id: 'v5', title: 'Bonés', source: 'category', categorySlug: 'bones', layout: 'list' },
    { id: 'v6', title: 'Ofertas', source: 'sale', layout: 'carousel', limit: 10 },
  ],
  featuredProductIds: ['demo-19', 'demo-07', 'demo-01', 'demo-08'],
  trust: [
    { icon: 'truck', title: 'Envios para todo o Brasil', text: 'Via Correios e transportadoras.' },
    { icon: 'shield', title: 'Compra 100% segura', text: 'Site protegido e pagamento seguro.' },
    { icon: 'whatsapp', title: 'Suporte via WhatsApp', text: 'Atendimento de segunda a sábado.' },
    { icon: 'refresh', title: 'Trocas e devoluções', text: 'Primeira troca por nossa conta.' },
  ],
  payments: { pixDiscountPercent: 5, maxInstallments: 12, minInstallmentValue: 7.5, methods: ['pix', 'visa', 'mastercard', 'elo', 'amex', 'hipercard', 'boleto'] },
  shipping: {
    freeShippingAbove: 299,
    carriers: ['Correios', 'Retirada na loja'],
    options: [
      { name: 'Retirar na loja', price: 0, days: 'Pronto em até 1 dia útil', cepPrefixes: '29', freeEligible: false },
      { name: 'Entrega expressa (Grande Vitória)', price: 14.9, days: '1 a 2 dias úteis', cepPrefixes: '290 291 292' },
      { name: 'Correios PAC (estimativa)', price: 24.9, days: '5 a 10 dias úteis', cepPrefixes: '' },
      { name: 'Correios SEDEX (estimativa)', price: 39.9, days: '2 a 5 dias úteis', cepPrefixes: '' },
    ],
  },
  // tabela de frete do checkout (mesmo formato configurado no CONTROL)
  shippingTable: {
    pickup: { enabled: true, days: 'Pronto em até 1 dia útil' },
    national: { enabled: true, price: 24.9, days: '5 a 10 dias úteis' },
    regions: [{ name: 'Entrega expressa (Grande Vitória)', ufs: ['ES'], cities: ['Vitória', 'Vila Velha', 'Serra', 'Cariacica'], price: 14.9, days: '1 a 2 dias úteis' }],
    freeAbove: 299,
  },
  newsletter: { enabled: true, title: 'Faça parte da NORTE Store!', subtitle: 'Quer receber nossas ofertas? Cadastre seu e-mail.' },
  texts: {
    about: 'A NORTE Store é uma loja de moda urbana que seleciona peças de qualidade, com estilo atual e preço justo.\n\nEnviamos para todo o Brasil e atendemos pelo WhatsApp para tirar dúvidas sobre tamanhos, trocas e pedidos.',
    exchanges: 'Você pode solicitar a troca ou devolução em até 30 dias após o recebimento, com a peça sem uso e com etiqueta.\n\nA primeira troca é por nossa conta. Para solicitar, fale com a gente pelo WhatsApp informando o número do pedido.',
    shipping: 'Enviamos para todo o Brasil pelos Correios. O prazo começa a contar após a confirmação do pagamento.\n\nPedidos acima de R$ 299,00 têm frete grátis (exceto retirada). Clientes da Grande Vitória podem receber por entrega expressa ou retirar na loja.',
    privacy: 'Usamos seus dados apenas para processar pedidos, entregar produtos e falar com você sobre a sua compra. Não vendemos nem compartilhamos suas informações com terceiros para fins de marketing.\n\nVocê pode pedir a correção ou exclusão dos seus dados a qualquer momento pelos nossos canais de atendimento.',
    terms: 'Ao comprar na NORTE Store você concorda com as condições de venda, prazos de entrega e política de trocas publicadas nesta loja.\n\nPreços e disponibilidade podem mudar sem aviso prévio e são confirmados no momento da finalização da compra.',
    footer: 'Moda urbana com envio para todo o Brasil.',
  },
  company: { legalName: 'NORTE Store (loja fictícia de demonstração)', document: '' },
  contact: { whatsapp: '27999990000', email: 'contato@norte.exemplo', phone: '(27) 99999-0000', address: 'Vitória/ES', hours: 'Seg a sex, 9h às 18h · Sáb, 9h às 13h' },
  social: { instagram: 'https://instagram.com/', facebook: 'https://facebook.com/', tiktok: 'https://tiktok.com/' },
  demo: true,
};

// Cupom de DEMONSTRAÇÃO (na loja real, cupons são validados no servidor — Etapa 5).
export const DEMO_COUPONS = { BEMVINDO5: { kind: 'percent', value: 5, label: '5% de desconto' } };
