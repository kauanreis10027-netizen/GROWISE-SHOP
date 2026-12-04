// GROWISE CONTROL — Loja Virtual › seções do editor visual (Etapa 3.2)
// Todos os campos da configuração da loja num estado único (f), editado pelas etapas do editor.
// O estado alimenta a prévia ao vivo e é gravado no RASCUNHO com shop_save_draft (sem mudar o banco).
// Imagens: enviadas ao store-assets, registradas em shop_assets e publicadas pela Edge Function.
import { supabase } from './supabase'
import { ACCEPT, prepareImage, uploadImage } from './image'
import { dbError, imagePublish, slugify } from './shopApi'

// ------------------------------------------------------------------ contrato (mesmo validado pelo banco)
export const THEME = [
  ['primary', 'Botões e destaques', '#111827'], ['accent', 'Selos e detalhes', '#16a34a'],
  ['headerBg', 'Fundo do topo', '#ffffff'], ['headerText', 'Texto do topo', '#111827'],
  ['background', 'Fundo da página', '#ffffff'], ['text', 'Texto da página', '#111827'],
  ['footerBg', 'Fundo do rodapé', '#111827'], ['footerText', 'Texto do rodapé', '#ffffff'],
  ['topbarBg', 'Fundo da barra de avisos', '#111111'], ['topbarText', 'Texto da barra de avisos', '#ffffff'],
  ['navBg', 'Fundo da faixa do menu', '#111111'], ['navText', 'Texto da faixa do menu', '#ffffff'],
]
const PALETTES = [
  { name: 'Clássico', c: { primary: '#111827', accent: '#16a34a', headerBg: '#ffffff', headerText: '#111827', background: '#ffffff', text: '#111827', footerBg: '#111827', footerText: '#ffffff', topbarBg: '#111827', topbarText: '#ffffff', navBg: '#111827', navText: '#ffffff' } },
  { name: 'Preto total', c: { primary: '#000000', accent: '#facc15', headerBg: '#000000', headerText: '#ffffff', background: '#ffffff', text: '#111111', footerBg: '#000000', footerText: '#ffffff', topbarBg: '#facc15', topbarText: '#000000', navBg: '#111111', navText: '#ffffff' } },
  { name: 'Verde', c: { primary: '#166534', accent: '#22c55e', headerBg: '#ffffff', headerText: '#14532d', background: '#ffffff', text: '#1f2937', footerBg: '#14532d', footerText: '#ffffff', topbarBg: '#14532d', topbarText: '#ffffff', navBg: '#166534', navText: '#ffffff' } },
  { name: 'Azul', c: { primary: '#1d4ed8', accent: '#f59e0b', headerBg: '#0f172a', headerText: '#ffffff', background: '#ffffff', text: '#0f172a', footerBg: '#0f172a', footerText: '#ffffff', topbarBg: '#1d4ed8', topbarText: '#ffffff', navBg: '#1e293b', navText: '#ffffff' } },
  { name: 'Rosa', c: { primary: '#be185d', accent: '#f472b6', headerBg: '#fff1f5', headerText: '#831843', background: '#ffffff', text: '#3f1d2b', footerBg: '#831843', footerText: '#ffffff', topbarBg: '#831843', topbarText: '#ffffff', navBg: '#be185d', navText: '#ffffff' } },
  { name: 'Areia', c: { primary: '#78350f', accent: '#d97706', headerBg: '#fdf8f0', headerText: '#422006', background: '#fffdf9', text: '#292524', footerBg: '#422006', footerText: '#fdf8f0', topbarBg: '#422006', topbarText: '#fdf8f0', navBg: '#78350f', navText: '#fdf8f0' } },
]
export const SECTIONS = {
  hero: ['Banners principais', 'As imagens grandes logo abaixo do topo'],
  categories: ['Categorias', 'Círculos com as categorias da loja'],
  products: ['Vitrines de produtos', 'Novidades, ofertas e uma vitrine por categoria'],
  promo_banners: ['Imagens promocionais', 'Artes de campanha entre as vitrines'],
  benefits: ['Informações de confiança', 'Envio, compra segura, WhatsApp, trocas'],
  text_image: ['Texto com imagem', 'Um bloco para contar a história da loja'],
}
const DEFAULT_SECTIONS = ['hero', 'categories', 'products', 'promo_banners', 'benefits'].map((type) => ({ type, enabled: true, title: '', text: '', imagePath: '' }))
const ICONS = [['truck', 'Entrega'], ['shield', 'Compra segura'], ['whatsapp', 'WhatsApp'], ['refresh', 'Trocas'], ['card', 'Pagamento'],
  ['tag', 'Preço'], ['store', 'Loja'], ['star', 'Qualidade'], ['gift', 'Presente'], ['clock', 'Rapidez'], ['check', 'Garantia']]
export const SOCIAL = [['instagram', 'Instagram'], ['facebook', 'Facebook'], ['tiktok', 'TikTok'], ['youtube', 'YouTube']]
// Imagens promocionais que já vêm prontas: arte de fábrica (desenhada pela loja) + texto editável por cima.
export const PROMO_PRESETS = { calcados: 'Arte padrão: tênis', ofertas: 'Arte padrão: roupas', jaquetas: 'Arte padrão: jaquetas', bones: 'Arte padrão: bonés',
  acessorios: 'Arte padrão: acessórios', camisetas: 'Arte padrão: camisetas', calcas: 'Arte padrão: calças' }
export const DEFAULT_PROMOS = [
  { preset: 'calcados', title: 'CALÇADOS', subtitle: 'Os modelos mais procurados da loja', href: 'categoria/tenis-calcados', enabled: true },
  { preset: 'ofertas', title: 'OFERTAS', subtitle: 'Descontos especiais por tempo limitado', href: 'produtos', enabled: true },
]
// Informações de confiança que já vêm prontas. Textos neutros: o lojista confere e ajusta ao que a loja oferece.
export const DEFAULT_BENEFITS = [
  { icon: 'truck', title: 'Enviamos para todo o Brasil', text: 'Consulte prazos e valores de entrega.', enabled: true },
  { icon: 'shield', title: 'Compra 100% segura', text: 'Site protegido e seus dados seguros.', enabled: true },
  { icon: 'whatsapp', title: 'Suporte via WhatsApp', text: 'Fale com a gente sempre que precisar.', enabled: true },
  { icon: 'refresh', title: 'Trocas e devoluções', text: 'Veja como funciona a nossa política.', enabled: true },
]
const LIM = { banners: 10, promoBanners: 12, brands: 16, pages: 20, faq: 50, benefits: 8, menu: 12 }
const HTTPS = /^https:\/\/[A-Za-z0-9.-]+(:[0-9]{1,5})?([/?#][^\s<>"'`\\]*)?$/
const INTERNAL = /^[a-z0-9][a-z0-9/_?=&.-]*$/
const str = (v) => (typeof v === 'string' ? v : '')
const on = (v) => v !== false
const arr = (v) => (Array.isArray(v) ? v.filter((x) => x && typeof x === 'object') : [])
const clean = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== '' && v !== null && v !== undefined))

// ---------- frete por tabela (Etapa 5.2): o mesmo formato que o banco usa para calcular o frete do pedido
export const UFS = 'AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO'.split(' ')
const money = (v) => { const n = parseFloat(String(v ?? '').replace(/\./g, '').replace(',', '.')); return Number.isFinite(n) ? Math.round(n * 100) / 100 : null }
const moneyTxt = (n) => (n === null || n === undefined || n === '' ? '' : String(n).replace('.', ','))
function shipFromDraft(t) {
  const x = t && typeof t === 'object' ? t : {}
  return {
    pickupOn: x.pickup?.enabled !== false, pickupDays: str(x.pickup?.days),
    natOn: t && typeof t === 'object' ? !!x.national?.enabled : true, natPrice: moneyTxt(x.national?.price), natDays: str(x.national?.days),
    freeOn: Number(x.freeAbove) > 0, freeAbove: moneyTxt(Number(x.freeAbove) > 0 ? x.freeAbove : ''),
    regions: arr(x.regions).map((r) => ({ name: str(r.name), ufs: Array.isArray(r.ufs) ? r.ufs.filter((u) => UFS.includes(u)) : [], cities: Array.isArray(r.cities) ? r.cities.join(', ') : '', price: moneyTxt(r.price), days: str(r.days) })),
  }
}
function shipToDraft(m) {
  return {
    pickup: clean({ enabled: m.pickupOn, days: m.pickupDays.trim() }),
    national: clean({ enabled: m.natOn, price: m.natOn ? money(m.natPrice) ?? 0 : money(m.natPrice), days: m.natDays.trim() }),
    regions: m.regions.map((r) => clean({ name: r.name.trim(), ufs: r.ufs, cities: r.cities.split(',').map((c) => c.trim()).filter((c) => c.length >= 2).slice(0, 50), price: money(r.price) ?? 0, days: r.days.trim() }))
      .map((r) => (r.cities && r.cities.length ? r : (({ cities, ...rest }) => rest)(r))),
    freeAbove: m.freeOn ? money(m.freeAbove) : null,
  }
}

/** Rascunho salvo → estado do editor */
export function fromDraft(d) {
  d = d || {}
  const secs = arr(d.sections).filter((x) => SECTIONS[x.type])
  return {
    logoPath: str(d.identity?.logoPath),
    logoShape: d.identity?.logoShape === 'round' ? 'round' : 'original',
    logoMedia: str(d.identity?.logoVideoPath) ? 'video' : 'image',
    logoVideoPath: str(d.identity?.logoVideoPath), logoPosterPath: str(d.identity?.logoPosterPath),
    menu: arr(d.menu).map((m) => ({ label: str(m.label), href: str(m.href) })),
    footerAbout: str(d.footer?.about),
    theme: Object.fromEntries(THEME.map(([k, , def]) => [k, /^#[0-9A-Fa-f]{6}$/.test(str(d.theme?.[k])) ? d.theme[k] : def])),
    topbarOn: d.topbar?.enabled === true,
    topbarMsgs: Array.isArray(d.topbar?.messages) ? d.topbar.messages.filter((m) => typeof m === 'string').join('\n') : '',
    sections: (secs.length ? secs : DEFAULT_SECTIONS).map((x) => ({ type: x.type, enabled: on(x.enabled), title: str(x.title), text: str(x.text), imagePath: str(x.imagePath) })),
    banners: arr(d.banners).map((b) => ({
      media: str(b.videoPath) ? 'video' : 'image',
      videoW: Number(b.videoW) || 0, videoH: Number(b.videoH) || 0,
      imagePath: str(b.imagePath), mobileImagePath: str(b.mobileImagePath),
      videoPath: str(b.videoPath), mobileVideoPath: str(b.mobileVideoPath), posterPath: str(b.posterPath), mobilePosterPath: str(b.mobilePosterPath),
      title: str(b.title), subtitle: str(b.subtitle), buttonText: str(b.buttonText), href: str(b.href), enabled: on(b.enabled),
    })),
    sideBanners: arr(d.sideBanners).slice(0, 1).map((b) => ({ imagePath: str(b.imagePath), href: str(b.href) || 'produtos', enabled: on(b.enabled) })),
    // sempre 2 imagens promocionais FIXAS: o lojista troca a imagem e o texto, mas não apaga nem esconde.
    // Vaga sem imagem própria usa a arte padrão daquela posição (Calçados / Ofertas).
    // o 1º par é fixo (não apaga nem esconde); a loja pode adicionar mais pares, que aparecem entre as vitrines
    promoBanners: (() => {
      const own = Array.isArray(d.promoBanners) ? arr(d.promoBanners) : []
      const n = Math.max(DEFAULT_PROMOS.length, own.length - (own.length % 2))
      return Array.from({ length: Math.min(n, LIM.promoBanners) }, (_, i) => {
        const b = own[i]; const def = DEFAULT_PROMOS[i] || DEFAULT_PROMOS[i % 2]
        if (!b) return { imagePath: '', preset: def.preset, title: def.title, subtitle: def.subtitle, href: def.href, enabled: true }
        return { imagePath: str(b.imagePath), preset: PROMO_PRESETS[b.preset] ? b.preset : (i < 2 ? def.preset : ''), title: str(b.title), subtitle: str(b.subtitle), href: str(b.href) || def.href, enabled: i < 2 ? true : on(b.enabled) }
      })
    })(),
    brands: arr(d.brands).slice(0, LIM.brands).map((b) => ({ name: str(b.name), imagePath: str(b.imagePath), href: str(b.href), enabled: on(b.enabled) })),
    benefits: (Array.isArray(d.benefits) ? arr(d.benefits) : DEFAULT_BENEFITS).map((b) => ({ icon: str(b.icon) || 'check', title: str(b.title), text: str(b.text), enabled: on(b.enabled) })),
    whatsapp: str(d.contact?.whatsapp), email: str(d.contact?.email),
    social: Object.fromEntries(SOCIAL.map(([k]) => [k, str(d.social?.[k])])),
    company: { name: str(d.company?.name), cnpj: str(d.company?.cnpj), address: str(d.company?.address) },
    shipping: str(d.shipping?.text),
    ship: shipFromDraft(d.shipping?.table),
    pages: arr(d.pages).map((p) => ({ title: str(p.title), slug: str(p.slug), body: str(p.body), enabled: on(p.enabled) })),
    faq: arr(d.faq).map((x) => ({ q: str(x.q), a: str(x.a) })),
    seoTitle: str(d.seo?.title), seoDesc: str(d.seo?.description),
  }
}

/** Estado do editor → rascunho (sem campos vazios; preserva o que o editor não conhece) */
export function toDraft(base, f) {
  const out = { ...(base || {}) }
  const put = (k, v) => { if (v && (Array.isArray(v) ? v.length : Object.keys(v).length)) out[k] = v; else delete out[k] }
  const identity = { ...((base || {}).identity || {}) }
  if (f.logoPath) identity.logoPath = f.logoPath; else delete identity.logoPath
  if (f.logoShape === 'round') identity.logoShape = 'round'; else delete identity.logoShape
  if (f.logoMedia === 'video' && f.logoVideoPath) { identity.logoVideoPath = f.logoVideoPath; if (f.logoPosterPath) identity.logoPosterPath = f.logoPosterPath; else delete identity.logoPosterPath }
  else { delete identity.logoVideoPath; delete identity.logoPosterPath }
  put('identity', identity)
  put('menu', f.menu.map((m) => ({ label: m.label.trim(), href: m.href.trim() })))
  put('footer', clean({ ...((base || {}).footer || {}), about: f.footerAbout.trim() }))
  put('theme', { ...f.theme })
  const msgs = f.topbarMsgs.split('\n').map((m) => m.trim()).filter(Boolean).slice(0, 5)
  put('topbar', msgs.length || f.topbarOn ? { enabled: f.topbarOn, messages: msgs } : null)
  out.sections = f.sections.map((x) => clean(x.type === 'text_image'
    ? { type: x.type, enabled: x.enabled, title: x.title.trim(), text: x.text.trim(), imagePath: x.imagePath }
    : { type: x.type, enabled: x.enabled, title: x.title.trim() }))
  put('banners', f.banners.map(({ media, imagePath, mobileImagePath, videoPath, mobileVideoPath, posterPath, mobilePosterPath, videoW, videoH, ...b }) => clean({
    ...(media === 'video'
      // só o vídeo do celular foi enviado: ele também vale para o computador
      ? (videoPath ? { videoPath, mobileVideoPath: mobileVideoPath || '', posterPath, mobilePosterPath: mobileVideoPath ? mobilePosterPath : '', videoW: videoW || undefined, videoH: videoH || undefined }
        : { videoPath: mobileVideoPath, posterPath: mobilePosterPath })
      : { imagePath, mobileImagePath }),
    ...b, title: b.title.trim(), subtitle: b.subtitle.trim(), buttonText: b.buttonText.trim(), href: b.href.trim(),
  })))
  put('sideBanners', f.sideBanners.map((b) => clean({ ...b, href: b.href.trim() })))
  // as 2 vagas fixas são sempre gravadas (e sempre visíveis)
  out.promoBanners = f.promoBanners.map((b) => clean({ ...b, title: b.title.trim(), subtitle: b.subtitle.trim(), href: b.href.trim() }))
  put('brands', f.brands.filter((b) => b.imagePath).map((b) => clean({ name: b.name.trim(), imagePath: b.imagePath, href: b.href.trim(), enabled: b.enabled })))
  // lista vazia também é gravada: assim os itens prontos não voltam se o lojista apagar todos
  out.benefits = f.benefits.filter((b) => b.title.trim()).map((b) => clean({ icon: b.icon, title: b.title.trim(), text: b.text.trim(), enabled: b.enabled }))
  put('contact', clean({ whatsapp: f.whatsapp.replace(/\D/g, ''), email: f.email.trim() }))
  put('social', clean(Object.fromEntries(Object.entries(f.social).map(([k, v]) => [k, v.trim()]))))
  put('company', clean({ name: f.company.name.trim(), cnpj: f.company.cnpj.trim(), address: f.company.address.trim() }))
  out.shipping = { ...clean({ text: f.shipping.trim() }), table: shipToDraft(f.ship) }
  put('pages', f.pages.map((p) => clean({ title: p.title.trim(), slug: p.slug, body: p.body.trim(), enabled: p.enabled })))
  put('faq', f.faq.filter((x) => x.q.trim()).map((x) => clean({ q: x.q.trim(), a: x.a.trim() })))
  put('seo', clean({ title: f.seoTitle.trim(), description: f.seoDesc.trim() }))
  return out
}

/** Erros que impedem salvar: { step, text } ou null */
export function checkDraft(f, opts = {}) {
  const link = (h) => !h.trim() || HTTPS.test(h.trim()) || (INTERNAL.test(h.trim()) && !h.includes('//') && !h.includes('..'))
  for (const [i, b] of f.banners.entries()) {
    if (b.media === 'video' && !b.videoPath && !b.mobileVideoPath) return { step: 'inicio', text: `Banner ${i + 1}: envie o vídeo (ou volte para imagem).` }
    if (b.media !== 'video' && !b.imagePath) return { step: 'inicio', text: `Banner ${i + 1}: escolha uma imagem (ou remova o banner).` }
    if (!link(b.href)) return { step: 'inicio', text: `Banner ${i + 1}: o link precisa ser uma página da loja ou começar com https://` }
  }
  for (const b of f.sideBanners) {
    if (!b.imagePath) return { step: 'inicio', text: 'Banner lateral: escolha a imagem (ou apague no ✕).' }
    if (!link(b.href)) return { step: 'inicio', text: 'Banner lateral: o link precisa ser uma página da loja ou começar com https://' }
  }
  if (!opts.meReady) {   // com o Melhor Envio conectado, a entrega em casa é calculada por ele (a tabela não é usada)
    const m = f.ship
    if (!m.natOn && !m.regions.length) return { step: 'informacoes', anchor: 'frete', text: 'Frete: ative a entrega em casa (“Entrega para todo o Brasil” ou uma região com valor). Sem isso o cliente só consegue retirar na loja.' }
    if (m.natOn && (money(m.natPrice) === null || money(m.natPrice) < 0 || money(m.natPrice) > 10000)) return { step: 'informacoes', anchor: 'frete', text: 'Frete para todo o Brasil: informe o valor (pode ser 0).' }
    if (m.freeOn && !(money(m.freeAbove) > 0)) return { step: 'informacoes', text: 'Frete grátis: informe a partir de qual valor.' }
    for (const [i, r] of m.regions.entries()) {
      if (!r.ufs.length) return { step: 'informacoes', text: `Frete, região ${i + 1}: escolha pelo menos um estado.` }
      if (money(r.price) === null || money(r.price) < 0 || money(r.price) > 10000) return { step: 'informacoes', text: `Frete, região ${i + 1}: informe o valor (pode ser 0).` }
    }
  }
  for (const [i, b] of f.promoBanners.entries()) {
    if (!b.imagePath && !b.preset) return { step: 'inicio', text: `Imagem promocional ${i + 1}: escolha a imagem.` }
    if (!link(b.href)) return { step: 'inicio', text: `Imagem promocional ${i + 1}: o link precisa ser uma página da loja ou começar com https://` }
  }
  if (f.promoBanners.length % 2) return { step: 'inicio', text: 'Imagens promocionais: elas aparecem em pares. Adicione a outra imagem do par ou apague o par.' }
  for (const [i, b] of f.brands.entries()) {
    if (!b.imagePath) return { step: 'inicio', text: `Marca ${i + 1}: envie o logo (ou apague no ✕).` }
    if (!link(b.href)) return { step: 'inicio', text: `Marca ${i + 1}: o link precisa ser uma página da loja ou começar com https://` }
  }
  for (const [i, m] of f.menu.entries()) {
    if (!m.label.trim()) return { step: 'inicio', text: `Menu, item ${i + 1}: escreva o nome que aparece no menu.` }
    if (!m.href.trim() || !link(m.href)) return { step: 'inicio', text: `Menu, “${m.label}”: escolha para onde o item leva.` }
  }
  const wa = f.whatsapp.replace(/\D/g, '')
  if (wa && (wa.length < 10 || wa.length > 13)) return { step: 'informacoes', text: 'WhatsApp inválido. Use DDD + número (ex.: 11999998888).' }
  if (f.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email.trim())) return { step: 'informacoes', text: 'E-mail inválido.' }
  for (const [k, l] of SOCIAL) if (f.social[k].trim() && !HTTPS.test(f.social[k].trim())) return { step: 'informacoes', text: `O link do ${l} precisa começar com https://` }
  const slugs = new Set()
  for (const [i, p] of f.pages.entries()) {
    if (!p.title.trim()) return { step: 'paginas', text: `Página ${i + 1}: falta o título.` }
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(p.slug)) return { step: 'paginas', text: `Página "${p.title}": endereço inválido.` }
    if (slugs.has(p.slug)) return { step: 'paginas', text: `Duas páginas com o mesmo endereço: ${p.slug}.` }
    slugs.add(p.slug)
  }
  return null
}

/** Envia uma imagem da loja: store-assets → shop_assets → cópia pública. Devolve o caminho. */
export async function uploadAsset(storeId, file, onStep) {
  onStep('Preparando a imagem…')
  const prepared = await prepareImage(file)
  const path = `${storeId}/shop/assets/${crypto.randomUUID()}.${prepared.ext}`
  onStep('Enviando a imagem…')
  await uploadImage(path, prepared, { onProgress: (p) => onStep(`Enviando a imagem… ${p}%`) })
  const { data, error } = await supabase.from('shop_assets').insert({ store_id: storeId, path }).select('id').single()
  if (error) { await supabase.storage.from('store-assets').remove([path]); throw new Error(dbError(error)) }
  onStep('Publicando a imagem…')
  await imagePublish('asset', data.id, true)
  return path
}

// ------------------------------------------------------------------ vídeo de banner (Etapa 4.2)
// O vídeo vai para o bucket privado store-videos, é registrado em shop_videos e a Edge Function copia para o
// público shop-video. Não há conversão no servidor: por isso o painel confere formato, peso e duração ANTES
// de enviar, e gera no aparelho uma imagem de capa (primeiro quadro) que a loja mostra enquanto o vídeo carrega
// e no lugar dele quando o visitante pede menos animação ou está economizando dados.
export const VIDEO_BASE = 'https://bhndakkaewlgwqaeijsi.supabase.co/storage/v1/object/public/shop-video/'
export const VIDEO_ACCEPT = 'video/mp4,video/webm'
export const VIDEO_LIMITS = { maxBytes: 10 * 1024 * 1024, warnBytes: 6 * 1024 * 1024, mobileWarnBytes: 3 * 1024 * 1024, maxSeconds: 30 }
const mbs = (b) => (b / 1024 / 1024).toFixed(1).replace('.', ',') + ' MB'
const VIDEO_ERR = {
  unauthorized: 'Sua sessão expirou. Entre de novo no sistema.',
  module_disabled: 'A Loja Virtual não está ligada para esta loja. Fale com a GROWISE.',
  not_found: 'Vídeo não encontrado.', source_not_found: 'O arquivo do vídeo não foi encontrado. Envie de novo.',
  file_too_large: 'O vídeo passa de 10 MB.', invalid_type: 'O vídeo precisa ser MP4 (ou WebM).',
}

/** Lê duração, tamanho e um quadro do vídeo no próprio aparelho (nada é enviado ainda). */
export function readVideo(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const v = document.createElement('video')
    v.muted = true; v.playsInline = true; v.preload = 'auto'; v.src = url
    const fail = () => { URL.revokeObjectURL(url); reject(new Error('Não foi possível ler este vídeo. Exporte em MP4 (H.264) e tente de novo.')) }
    const timer = setTimeout(fail, 20000)
    v.onerror = () => { clearTimeout(timer); fail() }
    // capa: tenta alguns momentos do vídeo e fica com o primeiro quadro que não está escuro
    const tries = []
    let k = 0
    v.onloadedmetadata = () => {
      const d = v.duration || 1
      tries.push(...[0.25, 0.4, 0.15, 0.6, 0.05].map((x) => Math.min(d - 0.05, Math.max(0.1, d * x))))
      v.currentTime = tries[k++]
    }
    const brightness = (ctx, w, h) => {
      const px = ctx.getImageData(0, 0, w, h).data
      let sum = 0, n = 0
      for (let i = 0; i < px.length; i += 4 * 97) { sum += px[i] * 0.299 + px[i + 1] * 0.587 + px[i + 2] * 0.114; n += 1 }
      return n ? sum / n : 0
    }
    v.onseeked = () => {
      const w = v.videoWidth; const h = v.videoHeight
      if (!w || !h) { clearTimeout(timer); return fail() }
      const kk = Math.min(1, 1280 / Math.max(w, 1))
      const cv = document.createElement('canvas'); cv.width = Math.round(w * kk); cv.height = Math.round(h * kk)
      const ctx = cv.getContext('2d')
      ctx.drawImage(v, 0, 0, cv.width, cv.height)
      if (brightness(ctx, cv.width, cv.height) < 18 && k < tries.length) { v.currentTime = tries[k++]; return }
      clearTimeout(timer)
      cv.toBlob((blob) => {
        URL.revokeObjectURL(url)
        if (!blob) return reject(new Error('Não foi possível gerar a capa do vídeo.'))
        resolve({ duration: v.duration, width: w, height: h, poster: new File([blob], 'capa.jpg', { type: 'image/jpeg' }) })
      }, 'image/jpeg', 0.82)
    }
  })
}

/** Confere o vídeo antes de enviar. Devolve { error } ou { warn } (aviso não impede). */
export function checkVideo(file, meta, mobile) {
  if (!['video/mp4', 'video/webm'].includes(file.type)) {
    return { error: file.type === 'video/quicktime' ? 'Vídeos .MOV (iPhone) não tocam em todos os navegadores. No Canva ou no celular, exporte em MP4.' : 'Use um vídeo MP4 (é o formato que o Canva exporta).' }
  }
  if (file.size > VIDEO_LIMITS.maxBytes) return { error: `O vídeo tem ${mbs(file.size)}. O limite é 10 MB — exporte em 1080p e com menos duração.` }
  if (meta && meta.duration > VIDEO_LIMITS.maxSeconds + 0.5) return { error: `O vídeo tem ${Math.round(meta.duration)} s. Use até ${VIDEO_LIMITS.maxSeconds} s — vídeos curtos (6 a 15 s) ficam melhores em repetição.` }
  const warn = []
  if (file.size > (mobile ? VIDEO_LIMITS.mobileWarnBytes : VIDEO_LIMITS.warnBytes)) warn.push(`está com ${mbs(file.size)}; o ideal é até ${mobile ? '3' : '6'} MB para a loja abrir rápido no 4G`)
  if (meta && Math.max(meta.width, meta.height) > 1920) warn.push('tem resolução acima de 1080p, que pesa sem melhorar a imagem')
  return warn.length ? { warn: 'Enviado, mas atenção: o vídeo ' + warn.join(' e ') + '.' } : {}
}

/** Logo animada: vídeo bem curto e leve, porque aparece em todas as páginas. */
export function checkLogoVideo(file, meta) {
  if (!['video/mp4', 'video/webm'].includes(file.type)) return { error: 'Para logo animada, use um vídeo MP4 (no Canva: Baixar → MP4). GIF fica pesado e com cores piores.' }
  if (file.size > 3 * 1024 * 1024) return { error: `A logo animada tem ${mbs(file.size)}. Use até 3 MB (o ideal é menos de 1 MB): exporte curta e pequena, como 600 × 600.` }
  if (meta && meta.duration > 10.5) return { error: `A animação tem ${Math.round(meta.duration)} s. Use até 10 s — ela repete sozinha.` }
  const warn = []
  if (file.size > 1024 * 1024) warn.push(`está com ${mbs(file.size)}; abaixo de 1 MB a loja abre mais rápido`)
  if (meta && Math.max(meta.width, meta.height) > 1000) warn.push('é maior que o necessário (600 × 600 já fica nítido)')
  return warn.length ? { warn: 'Enviada, mas atenção: a logo animada ' + warn.join(' e ') + '.' } : {}
}

/** Envia o vídeo do banner + a capa. Devolve { path, posterPath, info, warn }. */
export async function uploadVideo(storeId, file, onStep, mobile = false, kind = 'banner') {
  onStep('Conferindo o vídeo…')
  if (!['video/mp4', 'video/webm'].includes(file.type) || file.size > VIDEO_LIMITS.maxBytes) throw new Error((kind === 'logo' ? checkLogoVideo : checkVideo)(file, null, mobile).error || 'Vídeo grande demais.')
  const meta = await readVideo(file)
  const chk = kind === 'logo' ? checkLogoVideo(file, meta) : checkVideo(file, meta, mobile)
  if (chk.error) throw new Error(chk.error)
  const ext = file.type === 'video/webm' ? 'webm' : 'mp4'
  const path = `${storeId}/shop/videos/${crypto.randomUUID()}.${ext}`
  onStep(`Enviando o vídeo (${mbs(file.size)})… pode levar alguns segundos`)
  const up = await supabase.storage.from('store-videos').upload(path, file, { contentType: file.type, cacheControl: '31536000', upsert: false })
  if (up.error) throw new Error(/size|large|exceed/i.test(up.error.message || '') ? VIDEO_ERR.file_too_large : 'Não foi possível enviar o vídeo. Verifique a internet e tente de novo.')
  const { data: row, error } = await supabase.from('shop_videos')
    .insert({ store_id: storeId, path, bytes: file.size, duration_s: Math.round(meta.duration * 100) / 100, width: meta.width, height: meta.height })
    .select('id').single()
  if (error) { await supabase.storage.from('store-videos').remove([path]); throw new Error(dbError(error)) }
  onStep('Publicando o vídeo…')
  const { data, error: fnErr } = await supabase.functions.invoke('shop-publish-image', { body: { kind: 'video', id: row.id, publish: true } })
  if (fnErr || !data?.ok) {
    let code = data?.error
    if (!code && fnErr?.context && typeof fnErr.context.json === 'function') { try { code = (await fnErr.context.json())?.error } catch { /* sem corpo */ } }
    throw new Error(VIDEO_ERR[code] || 'Não foi possível publicar o vídeo agora. Tente de novo.')
  }
  onStep('Gerando a capa do vídeo…')
  const posterPath = await uploadAsset(storeId, meta.poster, () => onStep('Gerando a capa do vídeo…'))
  const portrait = meta.height > meta.width * 1.05
  const tip = kind === 'banner' && !mobile && portrait ? ' Este vídeo está em pé: no computador ele aparece no centro do banner, com o fundo desfocado. Para ocupar o banner inteiro, use um vídeo horizontal (1920 × 1080) aqui e deixe o vídeo em pé no campo do celular.' : ''
  return { path, posterPath, w: meta.width, h: meta.height, warn: [chk.warn, tip.trim()].filter(Boolean).join(' ') || null, info: `${Math.round(meta.duration)} s · ${mbs(file.size)} · ${meta.width}×${meta.height}` }
}

// ------------------------------------------------------------------ peças reutilizáveis
const upd = (setF, list, i, patch) => setF((x) => ({ ...x, [list]: x[list].map((it, j) => (j === i ? { ...it, ...patch } : it)) }))
const add = (setF, list, item) => setF((x) => ({ ...x, [list]: [...x[list], item] }))
const del = (setF, list, i) => setF((x) => ({ ...x, [list]: x[list].filter((_, j) => j !== i) }))
const move = (setF, list, i, d) => setF((x) => {
  const a = [...x[list]]; const j = i + d
  if (j < 0 || j >= a.length) return x
  ;[a[i], a[j]] = [a[j], a[i]]
  return { ...x, [list]: a }
})

/** Card de um grupo de campos, com título, explicação curta e (opcional) contador */
export function Group({ title, hint, count, children, id }) {
  return (
    <section className="lv2-group" id={id}>
      <header className="lv2-group-head">
        <div><h3>{title}</h3>{hint && <p>{hint}</p>}</div>
        {count && <span className="lv2-count">{count}</span>}
      </header>
      <div className="lv2-group-body">{children}</div>
    </section>
  )
}

export function Empty({ icon = '＋', title, text, action }) {
  return (
    <div className="lv2-empty">
      <span className="lv2-empty-ic" aria-hidden="true">{icon}</span>
      <strong>{title}</strong>
      <span>{text}</span>
      {action}
    </div>
  )
}

function ItemBar({ label, onUp, onDown, onDel, visible, onVisible, first, last }) {
  return (
    <div className="lv2-itembar">
      <strong>{label}</strong>
      <div className="lv2-itembar-acts">
        {onVisible && (
          <label className="lv2-switch" title={visible ? 'Aparece na loja' : 'Escondido da loja'}>
            <input type="checkbox" checked={visible} onChange={(e) => onVisible(e.target.checked)} />
            <span>{visible ? 'Visível' : 'Escondido'}</span>
          </label>
        )}
        <button type="button" className="lv2-icbtn" aria-label="Subir" disabled={first} onClick={onUp}>↑</button>
        <button type="button" className="lv2-icbtn" aria-label="Descer" disabled={last} onClick={onDown}>↓</button>
        <button type="button" className="lv2-icbtn danger" aria-label="Remover" onClick={onDel}>✕</button>
      </div>
    </div>
  )
}

function ImagePick({ ctx, path, label, hint, ratio = 'wide', onPicked, onClear }) {
  const { urls, working, upload } = ctx
  return (
    <div className={'lv2-imgpick ' + ratio}>
      <div className="lv2-imgbox">{path ? (urls[path] ? <img src={urls[path]} alt="" /> : <span className="muted small">carregando…</span>) : <span className="lv2-imgph">🖼<small>{label}</small></span>}</div>
      <div className="lv2-imgpick-side">
        <label className={'btn btn-ghost btn-sm pick-btn' + (working ? ' disabled' : '')}>{path ? '↻ Substituir imagem' : 'Escolher imagem'}
          <input type="file" accept={ACCEPT} hidden disabled={working} onChange={(e) => upload(e, onPicked)} />
        </label>
        {path && onClear && <button type="button" className="btn btn-ghost btn-sm lv2-remove" onClick={onClear}>✕ Remover imagem</button>}
        {hint && <span className="muted small">{hint}</span>}
      </div>
    </div>
  )
}

function VideoPick({ ctx, path, poster, label, hint, mobile, logo, onPicked, onClear }) {
  const { working, uploadVideo } = ctx
  return (
    <div className={'lv2-imgpick lv2-videopick' + (logo ? ' logo' : mobile ? ' tall' : ' wide')}>
      <div className="lv2-imgbox">
        {path
          ? <video src={VIDEO_BASE + path} poster={poster ? ctx.urls[poster] : undefined} muted loop autoPlay playsInline disablePictureInPicture aria-label={label} />
          : <span className="lv2-imgph">🎬<small>{label}</small></span>}
      </div>
      <div className="lv2-imgpick-side">
        <label className={'btn btn-ghost btn-sm pick-btn' + (working ? ' disabled' : '')}>{path ? '↻ Substituir vídeo' : 'Enviar vídeo'}
          <input type="file" accept={VIDEO_ACCEPT} hidden disabled={working} onChange={(e) => uploadVideo(e, onPicked, mobile, logo ? 'logo' : 'banner')} />
        </label>
        {path && onClear && <button type="button" className="btn btn-ghost btn-sm lv2-remove" onClick={onClear}>✕ Remover vídeo</button>}
        {hint && <span className="muted small">{hint}</span>}
      </div>
    </div>
  )
}

function LinkPick({ ctx, value, onChange }) {
  const opts = ctx.linkOptions
  const known = opts.some((o) => o.v === value)
  return (
    <div className="grid2">
      <label className="field"><span>Quando o cliente clicar, abrir</span>
        <select value={known ? value : '__ext'} onChange={(e) => onChange(e.target.value === '__ext' ? 'https://' : e.target.value)}>
          {opts.map((o) => <option key={o.v} value={o.v}>{o.l}</option>)}
          <option value="__ext">Outro site (endereço https://)</option>
        </select>
      </label>
      {!known && <label className="field"><span>Endereço do site</span><input value={value} onChange={(e) => onChange(e.target.value)} placeholder="https://" /></label>}
    </div>
  )
}

// ------------------------------------------------------------------ ETAPA 1: identidade
export function IdentitySection({ f, setF, ctx }) {
  const setTheme = (k, v) => setF((x) => ({ ...x, theme: { ...x.theme, [k]: v } }))
  const current = PALETTES.find((p) => THEME.every(([k]) => p.c[k].toLowerCase() === (f.theme[k] || '').toLowerCase()))
  return (
    <>
      <Group title="Logotipo" hint="Aparece no topo e no rodapé de todas as páginas. Sem logotipo, o nome da loja aparece em letras grandes.">
        <div className="lv2-seg lv2-media" role="tablist" aria-label="Tipo do logotipo">
          {[['image', '🖼 Imagem'], ['video', '✨ Animada (vídeo)']].map(([k, l]) => (
            <button key={k} type="button" role="tab" aria-selected={f.logoMedia === k} className={f.logoMedia === k ? 'on' : ''} onClick={() => setF((x) => ({ ...x, logoMedia: k }))}>{l}</button>
          ))}
        </div>
        {f.logoMedia === 'video' ? (
          <>
            <VideoPick ctx={ctx} logo path={f.logoVideoPath} poster={f.logoPosterPath} label="Logo animada"
              hint="MP4 curto (até 10 s, repete sozinho), quadrado ou horizontal, de preferência com menos de 1 MB. No Canva: anime o logo → Baixar → MP4."
              onPicked={(r) => setF((x) => ({ ...x, logoVideoPath: r.path, logoPosterPath: r.posterPath }))}
              onClear={() => setF((x) => ({ ...x, logoVideoPath: '', logoPosterPath: '' }))} />
            <p className="lv2-tip">A animação toca sem som e em repetição, no espaço do logo. Para não pesar, ela só é baixada depois que a página abre, e quem pediu menos animação no aparelho vê a imagem parada (o primeiro quadro). Também dá para usar uma imagem <b>WebP animada</b> na opção “Imagem”. <b>GIF</b> não é aceito: pesa até 10× mais que o mesmo efeito em MP4.</p>
          </>
        ) : (
          <ImagePick ctx={ctx} path={f.logoPath} label="Seu logotipo" ratio={f.logoShape === 'round' ? 'round' : 'logo'}
            hint={f.logoShape === 'round' ? 'Para o formato redondo, use uma imagem quadrada (ex.: 500 × 500) com a marca no centro.' : 'Use PNG com fundo transparente, de preferência horizontal (ex.: 600 × 200).'}
            onPicked={(p) => setF((x) => ({ ...x, logoPath: p }))} onClear={() => setF((x) => ({ ...x, logoPath: '' }))} />
        )}
        <div className="lv2-choice" role="radiogroup" aria-label="Formato do logotipo">
          {[['original', 'Original', 'Mostra a imagem inteira, como foi enviada'], ['round', 'Redondo', 'Recorta em círculo, como nas lojas de referência']].map(([v, t, d]) => (
            <button key={v} type="button" role="radio" aria-checked={f.logoShape === v} className={'lv2-choice-opt' + (f.logoShape === v ? ' on' : '')} onClick={() => setF((x) => ({ ...x, logoShape: v }))}>
              <span className={'lv2-choice-ic ' + v} aria-hidden="true" />
              <strong>{t}</strong><small>{d}</small>
            </button>
          ))}
        </div>
        <p className="muted small">O logotipo também vira o ícone da aba do navegador quando alguém abre a sua loja.</p>
      </Group>
      <Group title="Cores da loja" hint="Escolha uma combinação pronta e ajuste o que quiser. A prévia ao lado muda na hora.">
        <div className="lv2-palettes">
          {PALETTES.map((p) => (
            <button key={p.name} type="button" className={'lv2-palette' + (current?.name === p.name ? ' on' : '')} onClick={() => setF((x) => ({ ...x, theme: { ...p.c } }))}>
              <span className="lv2-swatches">
                <i style={{ background: p.c.topbarBg }} /><i style={{ background: p.c.headerBg }} /><i style={{ background: p.c.navBg }} /><i style={{ background: p.c.primary }} /><i style={{ background: p.c.accent }} /><i style={{ background: p.c.footerBg }} />
              </span>
              <span>{p.name}</span>
            </button>
          ))}
        </div>
        <details className="lv2-more">
          <summary>Ajustar cada cor</summary>
          {[['Topo e menu', ['topbarBg', 'topbarText', 'headerBg', 'headerText', 'navBg', 'navText']], ['Página e botões', ['background', 'text', 'primary', 'accent']], ['Rodapé', ['footerBg', 'footerText']]].map(([g, keys]) => (
            <div key={g} className="lv2-colorgroup">
              <span className="lv2-colorgroup-t">{g}</span>
              <div className="lv-colors">
                {THEME.filter(([k]) => keys.includes(k)).map(([k, l]) => (
                  <label key={k} className="lv-color"><input type="color" value={f.theme[k]} onChange={(e) => setTheme(k, e.target.value)} /><span className="small">{l}</span></label>
                ))}
              </div>
            </div>
          ))}
        </details>
      </Group>
    </>
  )
}

// ------------------------------------------------------------------ menu do topo
const MENU_START = [{ label: 'Início', href: 'inicio' }, { label: 'Produtos', href: 'produtos' }, { label: 'Contato', href: 'contato' }]
function MenuGroup({ f, setF, ctx }) {
  const opts = [{ v: 'inicio', l: 'Página inicial' }, ...ctx.linkOptions.filter((o) => o.v), { v: 'perguntas-frequentes', l: 'Perguntas frequentes' }]
  const known = (v) => opts.some((o) => o.v === v)
  return (
    <Group title="Menu do topo" count={`${f.menu.length}/${LIM.menu}`}
      hint="Os links da faixa escura logo abaixo do logotipo (no celular, ficam no ☰). Sem itens aqui, a loja monta o menu sozinha: Início, Produtos, Contato e as suas páginas.">
      {f.menu.length === 0 && (
        <Empty icon="☰" title="Menu automático ligado" text="Quer escolher os nomes e a ordem? Comece pelo menu atual e ajuste."
          action={<button type="button" className="btn btn-ghost btn-sm" onClick={() => setF((x) => ({ ...x, menu: [...MENU_START, ...x.pages.filter((p) => p.slug && p.enabled).slice(0, 5).map((p) => ({ label: p.title || p.slug, href: 'p/' + p.slug }))] }))}>Personalizar o menu</button>} />
      )}
      {f.menu.map((m, i) => (
        <div key={i} className="lv2-item compact">
          <ItemBar label={m.label || `Item ${i + 1}`} onUp={() => move(setF, 'menu', i, -1)} onDown={() => move(setF, 'menu', i, 1)} onDel={() => del(setF, 'menu', i)} first={i === 0} last={i === f.menu.length - 1} />
          <div className="grid2">
            <label className="field"><span>Nome no menu</span><input maxLength={40} placeholder="Ex.: Lançamentos" value={m.label} onChange={(e) => upd(setF, 'menu', i, { label: e.target.value })} /></label>
            <label className="field"><span>Leva para</span>
              <select value={known(m.href) ? m.href : '__ext'} onChange={(e) => upd(setF, 'menu', i, { href: e.target.value === '__ext' ? 'https://' : e.target.value })}>
                {opts.map((o) => <option key={o.v} value={o.v}>{o.l}</option>)}
                <option value="__ext">Outro site (https://)</option>
              </select>
            </label>
          </div>
          {!known(m.href) && <label className="field"><span>Endereço do site</span><input value={m.href} placeholder="https://" onChange={(e) => upd(setF, 'menu', i, { href: e.target.value })} /></label>}
        </div>
      ))}
      {f.menu.length > 0 && (
        <div className="inline lv-wrap">
          {f.menu.length < LIM.menu && <button type="button" className="btn btn-ghost lv2-add" onClick={() => add(setF, 'menu', { label: '', href: 'produtos' })}>＋ Adicionar item</button>}
          <button type="button" className="link" onClick={() => setF((x) => ({ ...x, menu: [] }))}>Voltar ao menu automático</button>
        </div>
      )}
    </Group>
  )
}

// ------------------------------------------------------------------ ETAPA 4: página inicial
export function HomeSection({ f, setF, ctx }) {
  const missing = Object.keys(SECTIONS).filter((t) => !f.sections.some((x) => x.type === t))
  return (
    <>
      <Group id="lv2-g-avisos" title="Barra de avisos" hint="A faixa fina no topo do site, acima do logotipo. Ideal para frete grátis, cupom ou troca fácil.">
        <label className="lv2-switch big"><input type="checkbox" checked={f.topbarOn} onChange={(e) => setF((x) => ({ ...x, topbarOn: e.target.checked }))} /><span>{f.topbarOn ? 'Barra ligada' : 'Barra desligada'}</span></label>
        {f.topbarOn && (
          <label className="field"><span>Mensagens (uma por linha, até 5 — elas se alternam sozinhas)</span>
            <textarea rows={3} value={f.topbarMsgs} onChange={(e) => setF((x) => ({ ...x, topbarMsgs: e.target.value }))} placeholder={'Frete grátis acima de R$ 199\nTroca fácil em 7 dias'} />
          </label>
        )}
        {f.topbarOn && !f.topbarMsgs.trim() && <p className="lv2-warn">Escreva ao menos uma mensagem — sem mensagem a barra não aparece.</p>}
      </Group>

      <MenuGroup f={f} setF={setF} ctx={ctx} />

      <Group id="lv2-g-banners" title="Banners principais" count={`${f.banners.length}/${LIM.banners}`}
        hint="As imagens (ou vídeos) grandes logo abaixo do topo — a primeira coisa que o cliente vê. Com mais de um, eles passam sozinhos.">
        <p className="lv2-promo-help"><b>Carrossel automático:</b> adicione 2, 3 ou mais banners (foto ou vídeo) no botão <b>“＋ Adicionar mais um banner”</b> lá embaixo. Na loja eles trocam sozinhos a cada <b>10 segundos</b>, sem setas nem bolinhas (no celular o cliente também pode arrastar com o dedo). Pode usar qualquer tamanho de imagem: ela aparece inteira, sem cortar.{f.banners.length === 1 ? ' Hoje você tem só 1 banner, então ele fica parado.' : ''}</p>
        {f.banners.length === 0 && <Empty icon="🖼" title="Nenhum banner ainda" text="Use uma foto da coleção, uma promoção ou a fachada da loja. Tamanho ideal: 1920 × 640 no computador e 1080 × 1350 no celular." />}
        {f.banners.map((b, i) => (
          <div key={i} className="lv2-item">
            <ItemBar label={`Banner ${i + 1}`} visible={b.enabled} onVisible={(v) => upd(setF, 'banners', i, { enabled: v })}
              onUp={() => move(setF, 'banners', i, -1)} onDown={() => move(setF, 'banners', i, 1)} onDel={() => del(setF, 'banners', i)} first={i === 0} last={i === f.banners.length - 1} />
            <div className="lv2-seg lv2-media" role="tablist" aria-label="Tipo do banner">
              {[['image', '🖼 Imagem'], ['video', '🎬 Vídeo em repetição']].map(([k, l]) => (
                <button key={k} type="button" role="tab" aria-selected={b.media === k} className={b.media === k ? 'on' : ''} onClick={() => upd(setF, 'banners', i, { media: k })}>{l}</button>
              ))}
            </div>
            {b.media === 'video' ? (
              <>
                <div className="lv2-videos">
                  <VideoPick ctx={ctx} path={b.videoPath} poster={b.posterPath} label="Vídeo principal" hint="MP4, de preferência horizontal (1920 × 640 ou 1920 × 1080) · até 30 s · ideal até 6 MB. Aparece no computador e, se você não enviar outro, também no celular."
                    onPicked={(r) => upd(setF, 'banners', i, { videoPath: r.path, posterPath: r.posterPath, videoW: r.w, videoH: r.h })}
                    onClear={() => upd(setF, 'banners', i, b.mobileVideoPath
                      ? { videoPath: b.mobileVideoPath, posterPath: b.mobilePosterPath, mobileVideoPath: '', mobilePosterPath: '' }
                      : { videoPath: '', posterPath: '' })} />
                  <VideoPick ctx={ctx} mobile path={b.mobileVideoPath} poster={b.mobilePosterPath} label="Vídeo do celular (opcional)" hint="Só se quiser um vídeo diferente no celular: MP4 em pé, 1080 × 1350 · ideal até 3 MB."
                    // sem vídeo principal ainda, o primeiro vídeo enviado vira o principal (vale para os dois)
                    onPicked={(r) => upd(setF, 'banners', i, b.videoPath ? { mobileVideoPath: r.path, mobilePosterPath: r.posterPath } : { videoPath: r.path, posterPath: r.posterPath, videoW: r.w, videoH: r.h })}
                    onClear={() => upd(setF, 'banners', i, { mobileVideoPath: '', mobilePosterPath: '' })} />
                </div>
                <p className="lv2-tip">O vídeo toca sozinho, sem som e em repetição, sem botões na tela. Enquanto carrega, e para quem pediu menos animação ou está economizando dados, a loja mostra a capa (o primeiro quadro do vídeo). <b>Canva:</b> Compartilhar → Baixar → MP4, qualidade 1080p.</p>
              </>
            ) : (
              <div className="grid2">
                <ImagePick ctx={ctx} path={b.imagePath} label="Computador" hint="1920 × 640 (faixa larga)" onPicked={(p) => upd(setF, 'banners', i, { imagePath: p })}
                  onClear={() => upd(setF, 'banners', i, { imagePath: '' })} />
                <ImagePick ctx={ctx} path={b.mobileImagePath} label="Celular (opcional)" hint="1080 × 1350 (em pé) · se vazio, usa a do computador" ratio="tall"
                  onPicked={(p) => upd(setF, 'banners', i, { mobileImagePath: p })} onClear={() => upd(setF, 'banners', i, { mobileImagePath: '' })} />
              </div>
            )}
            <div className="grid2">
              <label className="field"><span>Título sobre a imagem (opcional)</span><input maxLength={80} placeholder="Ex.: Coleção Verão" value={b.title} onChange={(e) => upd(setF, 'banners', i, { title: e.target.value })} /></label>
              <label className="field"><span>Frase de apoio (opcional)</span><input maxLength={140} placeholder="Ex.: Até 30% off" value={b.subtitle} onChange={(e) => upd(setF, 'banners', i, { subtitle: e.target.value })} /></label>
            </div>
            <label className="field"><span>Texto do botão (opcional)</span><input maxLength={30} placeholder="Ex.: Ver coleção" value={b.buttonText} onChange={(e) => upd(setF, 'banners', i, { buttonText: e.target.value })} /></label>
            <LinkPick ctx={ctx} value={b.href} onChange={(v) => upd(setF, 'banners', i, { href: v })} />
          </div>
        ))}
        {f.banners.length < LIM.banners && <button type="button" className="btn btn-ghost lv2-add" onClick={() => add(setF, 'banners', { media: 'image', imagePath: '', mobileImagePath: '', videoPath: '', mobileVideoPath: '', posterPath: '', mobilePosterPath: '', title: '', subtitle: '', buttonText: '', href: 'produtos', enabled: true })} data-testid="add-banner">＋ Adicionar mais um banner (troca a cada 10 s)</button>}
      </Group>

      <Group title="Ordem da página inicial" hint="Os blocos aparecem de cima para baixo nesta ordem. Use as setas para reorganizar e o botão para esconder.">
        <ol className="lv2-order">
          {f.sections.map((x, i) => (
            <li key={x.type} className={x.enabled ? '' : 'off'}>
              <span className="lv2-order-n">{i + 1}</span>
              <div className="lv2-order-txt"><strong>{SECTIONS[x.type][0]}</strong><span>{SECTIONS[x.type][1]}</span></div>
              <label className="lv2-switch"><input type="checkbox" checked={x.enabled} onChange={(e) => upd(setF, 'sections', i, { enabled: e.target.checked })} /><span>{x.enabled ? 'Visível' : 'Escondido'}</span></label>
              <button type="button" className="lv2-icbtn" aria-label="Subir" disabled={i === 0} onClick={() => move(setF, 'sections', i, -1)}>↑</button>
              <button type="button" className="lv2-icbtn" aria-label="Descer" disabled={i === f.sections.length - 1} onClick={() => move(setF, 'sections', i, 1)}>↓</button>
              {x.type === 'products' && x.enabled && (
                <input className="lv-in lv2-order-extra" aria-label="Título da primeira vitrine" maxLength={80} placeholder="Título da primeira vitrine (padrão: Novidades)" value={x.title} onChange={(e) => upd(setF, 'sections', i, { title: e.target.value })} />
              )}
              {x.type === 'text_image' && x.enabled && (
                <div className="lv2-order-extra stack" style={{ gap: 8 }}>
                  <input className="lv-in" maxLength={80} placeholder="Título (ex.: Nossa história)" value={x.title} onChange={(e) => upd(setF, 'sections', i, { title: e.target.value })} />
                  <textarea className="lv-in" rows={3} maxLength={2000} placeholder="Conte em poucas linhas quem é a loja" value={x.text} onChange={(e) => upd(setF, 'sections', i, { text: e.target.value })} />
                  <ImagePick ctx={ctx} path={x.imagePath} label="Imagem do bloco" onPicked={(p) => upd(setF, 'sections', i, { imagePath: p })} onClear={() => upd(setF, 'sections', i, { imagePath: '' })} />
                </div>
              )}
            </li>
          ))}
        </ol>
        {missing.length > 0 && (
          <div className="inline lv-wrap">
            {missing.map((t) => <button key={t} type="button" className="btn btn-ghost btn-sm" onClick={() => add(setF, 'sections', { type: t, enabled: true, title: '', text: '', imagePath: '' })}>＋ {SECTIONS[t][0]}</button>)}
          </div>
        )}
      </Group>

      <Group id="lv2-g-lateral" title="Banner lateral" count={`${f.sideBanners.length}/1`}
        hint="A imagem em pé ao lado do banner principal, no computador (no celular ela aparece logo abaixo). Boa para frete, cupom ou uma coleção.">
        {f.sideBanners.length === 0 ? (
          <Empty icon="▮" title="Sem banner lateral" text="Opcional. Tamanho ideal: 600 × 870 px (em pé), JPG ou PNG. Sem ele, o banner principal ocupa a largura toda."
            action={<button type="button" className="btn btn-ghost btn-sm" onClick={() => add(setF, 'sideBanners', { imagePath: '', href: 'produtos', enabled: true })}>＋ Adicionar banner lateral</button>} />
        ) : f.sideBanners.slice(0, 1).map((b, i) => (
          <div key={i} className="lv2-item">
            <ItemBar label="Banner lateral" visible={b.enabled} onVisible={() => upd(setF, 'sideBanners', i, { enabled: !b.enabled })} onDel={() => del(setF, 'sideBanners', i)} first last />
            <ImagePick ctx={ctx} path={b.imagePath} label="Banner lateral" hint="600 × 870 px (em pé) · JPG ou PNG" ratio="tall"
              onPicked={(p) => upd(setF, 'sideBanners', i, { imagePath: p })} onClear={() => upd(setF, 'sideBanners', i, { imagePath: '' })} />
            <label className="field"><span>Ao clicar, leva para</span><LinkPick ctx={ctx} value={b.href} onChange={(v) => upd(setF, 'sideBanners', i, { href: v })} /></label>
          </div>
        ))}
      </Group>

      <Group id="lv2-g-promo" title="Imagens promocionais" count={`${f.promoBanners.length}/${LIM.promoBanners}`}
        hint="Artes de campanha que aparecem no meio da página inicial, entre as vitrines de produtos. Deixam a loja com cara de vitrine montada.">
        <div className="lv2-promo-help">
          <svg viewBox="0 0 120 92" className="lv2-promo-map" aria-hidden="true">
            <rect x="1" y="1" width="118" height="90" rx="5" className="frame" />
            <rect x="8" y="7" width="104" height="6" rx="1.5" className="blk" />
            <rect x="8" y="17" width="104" height="18" rx="2" className="blk" />
            {[0, 1, 2, 3].map((k) => <rect key={'a' + k} x={8 + k * 26.5} y="39" width="22" height="14" rx="1.5" className="blk" />)}
            <rect x="8" y="57" width="50" height="16" rx="2" className="hot" /><rect x="62" y="57" width="50" height="16" rx="2" className="hot" />
            {[0, 1, 2, 3].map((k) => <rect key={'b' + k} x={8 + k * 26.5} y="77" width="22" height="9" rx="1.5" className="blk" />)}
          </svg>
          <div>
            <p><b>Onde aparece:</b> no meio da página inicial (em verde no desenho), duas lado a lado no computador e uma embaixo da outra no celular.</p>
            <p><b>Como criar:</b> no Canva, crie um design de <b>1280 × 620 px</b> (horizontal, proporção 2:1). Coloque o texto na própria arte, centralizado e longe das bordas. Baixe em <b>JPG ou PNG</b> (até 2 MB).</p>
            <p><b>Ideias:</b> lançamento, nova coleção, liquidação, desconto especial, frete grátis, Dia das Mães, Black Friday, Natal.</p>
            <p><b>As 2 primeiras são fixas</b> (já vêm com as artes Calçados e Ofertas). Você pode <b>adicionar mais pares</b> (ex.: bonés + acessórios): eles aparecem entre as vitrines de categoria. Se não adicionar, a loja mostra sozinha artes “Nossa coleção de…” para as suas categorias. Para mudar: envie a sua imagem no lugar da arte e/ou troque o texto, clique em <b>Salvar</b> e depois em <b>Publicar na loja</b>. Para voltar à arte da GROWISE, use “Voltar para a arte padrão”.</p>
          </div>
        </div>
        {f.promoBanners.map((b, i) => (
          <div key={i} className="lv2-item">
            {i < 2 ? <div className="lv2-itembar"><strong>Imagem promocional {i + 1} {i % 2 === 0 ? '(esquerda)' : '(direita)'}</strong></div>
              : <ItemBar label={`Par ${Math.floor(i / 2) + 1} · imagem ${i % 2 === 0 ? 'da esquerda' : 'da direita'}`} visible={b.enabled} onVisible={(v) => upd(setF, 'promoBanners', i, { enabled: v })}
                  onDel={() => setF((x) => { const k = i - (i % 2); return { ...x, promoBanners: x.promoBanners.filter((_, j) => j !== k && j !== k + 1) } })} first last />}
            {i >= 2 && !b.imagePath && (
              <label className="field"><span>Arte pronta da GROWISE</span>
                <select value={b.preset} onChange={(e) => upd(setF, 'promoBanners', i, { preset: e.target.value })}>
                  <option value="">Vou enviar a minha imagem</option>
                  {Object.entries(PROMO_PRESETS).map(([k, l]) => <option key={k} value={k}>{l.replace('Arte padrão: ', '')}</option>)}
                </select>
              </label>
            )}
            {!b.imagePath && b.preset ? (
              <div className="lv2-imgpick wide">
                <div className="lv2-imgbox lv2-preset"><span className="lv2-preset-k">{PROMO_PRESETS[b.preset]}</span><strong>{b.title || ' '}</strong><small>{b.subtitle}</small></div>
                <div className="lv2-imgpick-side">
                  <label className={'btn btn-ghost btn-sm pick-btn' + (ctx.working ? ' disabled' : '')}>↻ Usar minha imagem
                    <input type="file" accept="image/jpeg,image/png,image/webp" hidden disabled={ctx.working} onChange={(e) => ctx.upload(e, (p) => upd(setF, 'promoBanners', i, { imagePath: p }))} />
                  </label>
                  <span className="muted small">Esta já vem pronta, com arte da GROWISE. Troque só o texto abaixo, ou envie a sua imagem (1280 × 620 px).</span>
                </div>
              </div>
            ) : (
              <ImagePick ctx={ctx} path={b.imagePath} label="Imagem promocional" hint="1280 × 620 px (2:1) · JPG ou PNG" onPicked={(p) => upd(setF, 'promoBanners', i, { imagePath: p })}
                onClear={() => upd(setF, 'promoBanners', i, { imagePath: '' })} />
            )}
            {b.imagePath && <button type="button" className="link" style={{ alignSelf: 'flex-start' }} onClick={() => upd(setF, 'promoBanners', i, { imagePath: '' })}>Voltar para a arte padrão</button>}
            <div className="grid2">
              <label className="field"><span>Texto grande</span><input maxLength={40} placeholder="Ex.: LIQUIDAÇÃO" value={b.title} onChange={(e) => upd(setF, 'promoBanners', i, { title: e.target.value })} /></label>
              <label className="field"><span>Frase (opcional)</span><input maxLength={70} placeholder="Ex.: Até 50% off em camisetas" value={b.subtitle} onChange={(e) => upd(setF, 'promoBanners', i, { subtitle: e.target.value })} /></label>
            </div>
            <span className="muted small">Se a sua imagem já tem o texto escrito nela, deixe os dois campos vazios.</span>
            <label className="field"><span>Ao clicar, leva para</span><LinkPick ctx={ctx} value={b.href} onChange={(v) => upd(setF, 'promoBanners', i, { href: v })} /></label>
          </div>
        ))}
        {f.promoBanners.length < LIM.promoBanners && (
          <button type="button" className="btn btn-ghost lv2-add" data-testid="add-promo-pair" onClick={() => setF((x) => ({ ...x, promoBanners: [...x.promoBanners,
            { imagePath: '', preset: 'bones', title: 'NOSSA COLEÇÃO DE BONÉS', subtitle: '', href: 'produtos', enabled: true },
            { imagePath: '', preset: 'acessorios', title: 'NOSSA COLEÇÃO DE ACESSÓRIOS', subtitle: '', href: 'produtos', enabled: true }] }))}>＋ Adicionar mais um par de imagens</button>
        )}
      </Group>

      <Group id="lv2-g-marcas" title="Marcas" count={`${f.brands.length}/${LIM.brands}`}
        hint="Os logos das marcas que você vende, em círculos pretos, logo acima das informações de confiança. Opcional: sem logos, a faixa não aparece.">
        <p className="lv2-tip">Use o logo <b>branco com fundo transparente (PNG)</b>, quadrado (ex.: 400 × 400 px). Ele fica centralizado dentro do círculo preto. Só use logos de marcas que você realmente vende.</p>
        {f.brands.length === 0 && <Empty icon="◉" title="Nenhuma marca ainda" text="Ex.: as marcas de tênis, bonés e roupas que a loja trabalha." />}
        {f.brands.map((b, i) => (
          <div key={i} className="lv2-item compact">
            <ItemBar label={b.name || `Marca ${i + 1}`} visible={b.enabled} onVisible={(v) => upd(setF, 'brands', i, { enabled: v })}
              onUp={() => move(setF, 'brands', i, -1)} onDown={() => move(setF, 'brands', i, 1)} onDel={() => del(setF, 'brands', i)} first={i === 0} last={i === f.brands.length - 1} />
            <ImagePick ctx={ctx} path={b.imagePath} label="Logo da marca" hint="PNG transparente, quadrado" ratio="brand"
              onPicked={(p) => upd(setF, 'brands', i, { imagePath: p })} onClear={() => upd(setF, 'brands', i, { imagePath: '' })} />
            <label className="field"><span>Nome da marca</span><input maxLength={40} placeholder="Ex.: Nome da marca" value={b.name} onChange={(e) => upd(setF, 'brands', i, { name: e.target.value })} /></label>
          </div>
        ))}
        {f.brands.length < LIM.brands && <button type="button" className="btn btn-ghost lv2-add" data-testid="add-brand" onClick={() => add(setF, 'brands', { name: '', imagePath: '', href: '', enabled: true })}>＋ Adicionar marca</button>}
      </Group>

      <Group id="lv2-g-confianca" title="Informações de confiança" count={`${f.benefits.length}/${LIM.benefits}`} hint="Os ícones que mostram por que é seguro comprar com você. Eles já vêm prontos — confira se cada um vale para a sua loja, ajuste o texto ou esconda o que não vale.">
        <p className="lv2-warn">Não prometa o que a loja não faz: se você não envia para todo o Brasil ou não aceita trocas, mude o texto (ex.: “Entregamos em Vitória e região”) ou esconda o item.</p>
        {f.benefits.length === 0 && <Empty icon="✓" title="Nenhum benefício ainda" text="Ex.: “Entrega rápida”, “Troca fácil”, “Compra segura”." />}
        {f.benefits.map((b, i) => (
          <div key={i} className="lv2-item compact">
            <ItemBar label={b.title || `Benefício ${i + 1}`} visible={b.enabled} onVisible={(v) => upd(setF, 'benefits', i, { enabled: v })}
              onUp={() => move(setF, 'benefits', i, -1)} onDown={() => move(setF, 'benefits', i, 1)} onDel={() => del(setF, 'benefits', i)} first={i === 0} last={i === f.benefits.length - 1} />
            <div className="lv2-benefit">
              <select aria-label="Ícone" value={b.icon} onChange={(e) => upd(setF, 'benefits', i, { icon: e.target.value })}>{ICONS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
              <input aria-label="Título" placeholder="Título (ex.: Troca fácil)" maxLength={60} value={b.title} onChange={(e) => upd(setF, 'benefits', i, { title: e.target.value })} />
              <input aria-label="Texto" placeholder="Texto curto (opcional)" maxLength={120} value={b.text} onChange={(e) => upd(setF, 'benefits', i, { text: e.target.value })} />
            </div>
          </div>
        ))}
        {f.benefits.length < LIM.benefits && <button type="button" className="btn btn-ghost lv2-add" onClick={() => add(setF, 'benefits', { icon: 'truck', title: '', text: '', enabled: true })}>＋ Adicionar benefício</button>}
      </Group>
    </>
  )
}

// ------------------------------------------------------------------ ETAPA 5: informações
function ShippingGroup({ f, setF, me }) {
  const m = f.ship
  const meReady = !!(me?.connected && me?.sender?.postal_code)
  const setM = (patch) => setF((x) => ({ ...x, ship: { ...x.ship, ...patch } }))
  const setR = (i, patch) => setM({ regions: m.regions.map((r, j) => (j === i ? { ...r, ...patch } : r)) })
  const toggleUf = (i, u) => { const r = m.regions[i]; setR(i, { ufs: r.ufs.includes(u) ? r.ufs.filter((x) => x !== u) : [...r.ufs, u] }) }
  return (
    <Group id="lv2-g-frete" title={meReady ? 'Retirada na loja' : 'Frete e retirada'} hint={meReady ? 'A entrega em casa é calculada sozinha pelo Melhor Envio. Aqui você só escolhe se o cliente também pode retirar na loja.' : 'O cliente vê o valor e o prazo no checkout, antes de pagar. O valor do pedido é calculado pelo sistema com esta tabela — não precisa combinar nada pelo WhatsApp.'}>
      <div className="lv2-ship">
        {meReady && <p className="lv2-ok" data-testid="ship-me"><b>Entrega em casa: automática pelo Melhor Envio.</b> O cliente digita o CEP no checkout e escolhe entre Correios, Loggi e J&amp;T, com preço e prazo reais. O remetente e o tamanho do pacote ficam em <b>Pedidos → Melhor Envio</b>.</p>}
        {me && !meReady && <p className="lv2-warn" data-testid="ship-me-off"><b>Dica:</b> conecte o Melhor Envio em <b>Pedidos</b> e a entrega em casa passa a ser calculada sozinha (Correios, Loggi e J&amp;T). Enquanto isso, use a tabela abaixo.</p>}
        {!meReady && !m.natOn && !m.regions.length && <p className="lv2-warn" data-testid="ship-warn"><b>Sua loja ainda não entrega em casa.</b> Ative “Entrega para todo o Brasil” (e/ou adicione uma região) e informe o valor — senão o cliente só vê “Retirar na loja”.</p>}
        <label className="lv2-ship-row"><input type="checkbox" checked={m.pickupOn} onChange={(e) => setM({ pickupOn: e.target.checked })} />
          <span><strong>Retirada na loja (grátis)</strong><small>Usa o endereço dos “Dados da empresa”.</small></span></label>
        {m.pickupOn && <label className="field lv2-ship-sub"><span>Prazo para retirar (opcional)</span><input maxLength={60} placeholder="Ex.: Pronto em até 1 dia útil" value={m.pickupDays} onChange={(e) => setM({ pickupDays: e.target.value })} /></label>}

        {!meReady && <>
        <label className="lv2-ship-row"><input type="checkbox" checked={m.natOn} onChange={(e) => setM({ natOn: e.target.checked })} data-testid="ship-national" />
          <span><strong>Entrega em casa para todo o Brasil</strong><small>Valor único para qualquer endereço que não esteja numa região abaixo.</small></span></label>
        {m.natOn && (
          <div className="grid2 lv2-ship-sub">
            <label className="field"><span>Valor (R$)</span><input inputMode="decimal" placeholder="Ex.: 29,90" value={m.natPrice} onChange={(e) => setM({ natPrice: e.target.value })} /></label>
            <label className="field"><span>Prazo</span><input maxLength={60} placeholder="Ex.: 5 a 10 dias úteis" value={m.natDays} onChange={(e) => setM({ natDays: e.target.value })} /></label>
          </div>
        )}

        <div className="lv2-ship-title"><strong>Preços por região</strong><small>Para cobrar diferente no seu estado ou na sua cidade. Regra com cidade vale primeiro; depois a do estado; depois a do Brasil todo.</small></div>
        {m.regions.map((r, i) => (
          <div key={i} className="lv2-item compact">
            <div className="lv2-itembar"><strong>{r.name || `Região ${i + 1}`}</strong>
              <div className="lv2-itembar-acts"><button type="button" className="lv2-icbtn danger" aria-label="Remover região" onClick={() => setM({ regions: m.regions.filter((_, j) => j !== i) })}>✕</button></div></div>
            <div className="grid2">
              <label className="field"><span>Nome que o cliente vê</span><input maxLength={60} placeholder="Ex.: Entrega expressa (Grande Vitória)" value={r.name} onChange={(e) => setR(i, { name: e.target.value })} /></label>
              <label className="field"><span>Cidades (opcional, separe por vírgula)</span><input maxLength={600} placeholder="Ex.: Vitória, Vila Velha, Serra" value={r.cities} onChange={(e) => setR(i, { cities: e.target.value })} /></label>
              <label className="field"><span>Valor (R$)</span><input inputMode="decimal" placeholder="Ex.: 12,90" value={r.price} onChange={(e) => setR(i, { price: e.target.value })} /></label>
              <label className="field"><span>Prazo</span><input maxLength={60} placeholder="Ex.: 1 a 2 dias úteis" value={r.days} onChange={(e) => setR(i, { days: e.target.value })} /></label>
            </div>
            <span className="small muted">Estados:</span>
            <div className="lv2-ufs">{UFS.map((u) => <button key={u} type="button" className={'lv2-uf' + (r.ufs.includes(u) ? ' on' : '')} aria-pressed={r.ufs.includes(u)} onClick={() => toggleUf(i, u)}>{u}</button>)}</div>
          </div>
        ))}
        {m.regions.length < 30 && <button type="button" className="btn btn-ghost lv2-add" onClick={() => setM({ regions: [...m.regions, { name: '', ufs: [], cities: '', price: '', days: '' }] })} data-testid="ship-add-region">＋ Adicionar região</button>}

        <label className="lv2-ship-row"><input type="checkbox" checked={m.freeOn} onChange={(e) => setM({ freeOn: e.target.checked })} />
          <span><strong>Frete grátis acima de um valor</strong><small>Vale para as entregas (Brasil e regiões).</small></span></label>
        {m.freeOn && <label className="field lv2-ship-sub" style={{ maxWidth: 260 }}><span>A partir de (R$)</span><input inputMode="decimal" placeholder="Ex.: 299,90" value={m.freeAbove} onChange={(e) => setM({ freeAbove: e.target.value })} /></label>}
        </>}
      </div>
    </Group>
  )
}

export function InfoSection({ f, setF, me }) {
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }))
  const setIn = (g, k) => (e) => setF((x) => ({ ...x, [g]: { ...x[g], [k]: e.target.value } }))
  return (
    <>
      <Group title="Contato" hint="O WhatsApp é o canal de suporte da loja (tirar dúvidas). Aparece no topo, no botão verde flutuante e no rodapé. Os pedidos são feitos no próprio site.">
        <div className="grid2">
          <label className="field"><span>WhatsApp com DDD</span><input inputMode="tel" placeholder="11999998888" value={f.whatsapp} onChange={set('whatsapp')} /></label>
          <label className="field"><span>E-mail (opcional)</span><input type="email" value={f.email} onChange={set('email')} /></label>
        </div>
      </Group>
      <Group title="Redes sociais" hint="Os ícones aparecem no rodapé e na página de contato. Cole o link completo do perfil.">
        <div className="grid2">
          {SOCIAL.map(([k, l]) => <label key={k} className="field"><span>{l}</span><input placeholder={`https://${k}.com/sualoja`} value={f.social[k]} onChange={setIn('social', k)} /></label>)}
        </div>
      </Group>
      <Group title="Rodapé" hint="O texto curto que aparece no fim de todas as páginas, abaixo do logotipo. Diga em uma ou duas frases quem é a loja.">
        <textarea className="lv2-textarea" rows={3} maxLength={400} value={f.footerAbout} onChange={set('footerAbout')} placeholder="Ex.: Moda masculina com envio para todo o Brasil. Atendimento de segunda a sábado." />
        <span className="muted small">{f.footerAbout.length}/400 · Os links do rodapé (categorias, páginas, contato e redes sociais) entram sozinhos.</span>
      </Group>
      <Group id="lv2-g-empresa" title="Dados da empresa (obrigatório por lei)" hint="Quem vende pela internet precisa mostrar no site o nome empresarial, o CNPJ (ou o CPF do responsável) e um endereço físico, além de um contato (Decreto 7.962/2013). Eles aparecem no rodapé e entram sozinhos nas políticas da loja.">
        <div className="grid2">
          <label className="field"><span>Razão social (ou nome do responsável)</span><input maxLength={120} placeholder="Ex.: Kauan Reis Moda LTDA" value={f.company.name} onChange={setIn('company', 'name')} /></label>
          <label className="field"><span>CNPJ (ou CPF)</span><input maxLength={20} placeholder="00.000.000/0001-00" value={f.company.cnpj} onChange={setIn('company', 'cnpj')} /></label>
        </div>
        <label className="field"><span>Endereço</span><input maxLength={300} placeholder="Rua, número, bairro, cidade/UF" value={f.company.address} onChange={setIn('company', 'address')} /></label>
      </Group>
      <Group title="Políticas da loja" hint="Já vêm prontas e aparecem no rodapé: Política de privacidade (LGPD), Política de cookies, Termos de uso, Trocas e devoluções (com os 7 dias de arrependimento do CDC) e Segurança. Elas usam os dados acima automaticamente.">
        <p className="lv2-warn">São modelos gerais, escritos com base no Código de Defesa do Consumidor, no Decreto 7.962/2013 e na LGPD. Eles deixam a loja muito mais protegida, mas não substituem a revisão de um advogado. A loja também mostra um aviso de cookies na primeira visita.</p>
      </Group>
      <ShippingGroup f={f} setF={setF} me={me} />
      <Group title="Entrega e trocas" hint="Vira a página “Entrega e frete” da loja. Explique prazos, retirada na loja e como funciona a troca.">
        <textarea className="lv2-textarea" rows={6} maxLength={5000} value={f.shipping} onChange={set('shipping')} placeholder={'Enviamos em até 2 dias úteis para todo o Brasil.\nRetirada grátis na loja.\nTrocas em até 7 dias após o recebimento.'} />
      </Group>
    </>
  )
}

// ------------------------------------------------------------------ ETAPA 6: páginas, dúvidas e Google
export function PagesSection({ f, setF }) {
  return (
    <>
      <Group title="Páginas da loja" count={`${f.pages.length}/${LIM.pages}`} hint="Textos como “Sobre nós”, “Como comprar” ou “Política de privacidade”. Os links aparecem no rodapé.">
        {f.pages.length === 0 && <Empty icon="📄" title="Nenhuma página ainda" text="Uma página “Sobre nós” ajuda o cliente a confiar na loja." />}
        {f.pages.map((p, i) => (
          <div key={i} className="lv2-item">
            <ItemBar label={p.title || `Página ${i + 1}`} visible={p.enabled} onVisible={(v) => upd(setF, 'pages', i, { enabled: v })}
              onUp={() => move(setF, 'pages', i, -1)} onDown={() => move(setF, 'pages', i, 1)} onDel={() => del(setF, 'pages', i)} first={i === 0} last={i === f.pages.length - 1} />
            <div className="grid2">
              <label className="field"><span>Título</span><input maxLength={80} value={p.title}
                onChange={(e) => upd(setF, 'pages', i, { title: e.target.value, ...(p.slug === '' || p.slug === slugify(p.title).slice(0, 60) ? { slug: slugify(e.target.value).slice(0, 60) } : {}) })} /></label>
              <label className="field"><span>Endereço da página</span><input maxLength={60} value={p.slug} onChange={(e) => upd(setF, 'pages', i, { slug: slugify(e.target.value) })} /></label>
            </div>
            <label className="field"><span>Texto</span><textarea rows={6} maxLength={20000} value={p.body} onChange={(e) => upd(setF, 'pages', i, { body: e.target.value })} /></label>
          </div>
        ))}
        {f.pages.length < LIM.pages && (
          <div className="inline lv-wrap">
            <button type="button" className="btn btn-ghost lv2-add" onClick={() => add(setF, 'pages', { title: '', slug: '', body: '', enabled: true })}>＋ Nova página</button>
            {!f.pages.some((p) => p.slug === 'sobre-nos') && <button type="button" className="btn btn-ghost btn-sm" onClick={() => add(setF, 'pages', { title: 'Sobre nós', slug: 'sobre-nos', body: '', enabled: true })}>＋ Sobre nós</button>}
            {!f.pages.some((p) => p.slug === 'como-comprar') && <button type="button" className="btn btn-ghost btn-sm" onClick={() => add(setF, 'pages', { title: 'Como comprar', slug: 'como-comprar', body: '1. Escolha o produto, o tamanho e a cor.\n2. Coloque no carrinho.\n3. Clique em “Finalizar pedido pelo WhatsApp”.\n4. Combinamos frete e pagamento com você.', enabled: true })}>＋ Como comprar</button>}
          </div>
        )}
      </Group>
      <Group title="Perguntas frequentes" count={`${f.faq.length}/${LIM.faq}`} hint="Viram a página “Perguntas frequentes”, com cada resposta abrindo ao clicar na pergunta.">
        {f.faq.length === 0 && <Empty icon="?" title="Nenhuma pergunta ainda" text="Responda o que os clientes mais perguntam no WhatsApp: prazo, troca, tamanhos…" />}
        {f.faq.map((x, i) => (
          <div key={i} className="lv2-item compact">
            <ItemBar label={x.q || `Pergunta ${i + 1}`} onUp={() => move(setF, 'faq', i, -1)} onDown={() => move(setF, 'faq', i, 1)} onDel={() => del(setF, 'faq', i)} first={i === 0} last={i === f.faq.length - 1} />
            <label className="field"><span>Pergunta</span><input maxLength={200} value={x.q} onChange={(e) => upd(setF, 'faq', i, { q: e.target.value })} /></label>
            <label className="field"><span>Resposta</span><textarea rows={3} maxLength={2000} value={x.a} onChange={(e) => upd(setF, 'faq', i, { a: e.target.value })} /></label>
          </div>
        ))}
        {f.faq.length < LIM.faq && <button type="button" className="btn btn-ghost lv2-add" onClick={() => add(setF, 'faq', { q: '', a: '' })}>＋ Adicionar pergunta</button>}
      </Group>
      <Group title="Como a loja aparece no Google e no WhatsApp" hint="O título e a descrição que aparecem quando alguém busca a loja ou compartilha o link.">
        <div className="lv2-serp">
          <span className="lv2-serp-t">{f.seoTitle || 'Nome da loja | Loja virtual'}</span>
          <span className="lv2-serp-u">growiseshop.vercel.app/…</span>
          <span className="lv2-serp-d">{f.seoDesc || 'Escreva uma frase curta sobre o que a loja vende.'}</span>
        </div>
        <label className="field"><span>Título ({f.seoTitle.length}/70)</span><input maxLength={70} value={f.seoTitle} onChange={(e) => setF((x) => ({ ...x, seoTitle: e.target.value }))} /></label>
        <label className="field"><span>Descrição ({f.seoDesc.length}/160)</span><textarea rows={2} maxLength={160} value={f.seoDesc} onChange={(e) => setF((x) => ({ ...x, seoDesc: e.target.value }))} /></label>
      </Group>
    </>
  )
}
