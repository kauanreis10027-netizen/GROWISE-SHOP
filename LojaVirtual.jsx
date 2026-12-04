// GROWISE CONTROL — Loja Virtual (editor visual, Etapa 3.2)
// O lojista monta a loja em etapas, com explicação em cada uma e a PRÉVIA AO VIVO da loja real ao lado.
// Tudo passa pelas funções já existentes do banco (shop_*) e pela Edge Function shop-publish-image.
// A vitrine pública (GROWISE SHOP) mostra a versão PUBLICADA; a prévia mostra o que está sendo editado.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { supabase } from './supabase'
import { brl } from './format'
import { ACCEPT, ImageError, prepareImage, uploadImage } from './image'
import { DB_ERR, dbError, imagePublish, slugify } from './shopApi'
import PreviewFrame, { SHOP_URL } from './PreviewFrame.jsx'
import { FASHION_CATEGORIES, addFashionCategories, clearCategoryImage, factoryShapeFor, isFactoryImage, refreshFactoryImages, seedFactoryCategories, setCategoryImage, useFactoryImage } from './lojaPadroes.js'
import Pedidos from './Pedidos.jsx'
import { Empty, HomeSection, IdentitySection, InfoSection, PagesSection, checkDraft, fromDraft, toDraft, uploadAsset, uploadVideo } from './Aparencia.jsx'

const num = (v) => { const n = parseFloat(String(v).replace(',', '.')); return Number.isFinite(n) ? n : null }
const STATUS = { rascunho: ['Ainda não publicada', 'badge-warn'], publicada: ['No ar', 'badge-ok'], pausada: ['Pausada', 'badge-bad'] }
const PUBLIC_BASE = 'https://bhndakkaewlgwqaeijsi.supabase.co/storage/v1/object/public/shop-public/'

// ------------------------------------------------------------------ etapas do editor
const STEPS = [
  { id: 'identidade', n: 1, title: 'Identidade', short: 'Logo e cores', area: 'header', focus: 'header', path: '',
    what: 'O logotipo e as cores dão a cara da sua loja.', where: 'Aparecem no topo, nos botões e no rodapé de todas as páginas.' },
  { id: 'produtos', n: 2, title: 'Produtos', short: 'O que vender', area: 'products', focus: 'showcase', path: '',
    what: 'Escolha quais produtos do seu Estoque aparecem na loja. Preço, fotos e estoque vêm do CONTROL.', where: 'Aparecem nas vitrines da página inicial, no catálogo e na página de cada produto.' },
  { id: 'categorias', n: 3, title: 'Categorias', short: 'Organizar', area: 'categories', focus: 'category-circles', path: '', optional: true,
    what: 'Agrupe os produtos (ex.: Camisetas, Bermudas) para o cliente achar mais rápido.', where: 'Aparecem como círculos na página inicial, no menu “Categorias” e no rodapé.' },
  { id: 'inicio', n: 4, title: 'Página inicial', short: 'Banners e vitrines', area: 'banner', focus: 'hero', path: '',
    what: 'Monte a primeira página que o cliente vê: banners, ordem dos blocos, promoções e benefícios.', where: 'É a página principal da loja (o link que você divulga).' },
  { id: 'informacoes', n: 5, title: 'Contato e entrega', short: 'WhatsApp e políticas', area: 'footer', focus: 'footer', path: 'contato',
    what: 'Como o cliente fala com você e como funcionam entrega e troca.', where: 'Aparecem no topo (WhatsApp), no rodapé e nas páginas Contato e Entrega.' },
  { id: 'paginas', n: 6, title: 'Páginas e dúvidas', short: 'Sobre nós, perguntas', area: 'pages', focus: 'footer', path: '', optional: true,
    what: 'Textos que passam confiança: Sobre nós, Como comprar, Perguntas frequentes.', where: 'Os links ficam no rodapé de todas as páginas.' },
  { id: 'publicar', n: 7, title: 'Publicar', short: 'Colocar no ar', area: 'all', focus: null, path: '',
    what: 'Confira o que falta e coloque a loja no ar com um clique.', where: 'Depois de publicar, qualquer pessoa com o link vê a loja.' },
]

/** Mini desenho da loja destacando onde a etapa aparece */
function Where({ area }) {
  const hi = (a) => (area === a || area === 'all' ? 'hi' : '')
  return (
    <svg className="lv2-where" viewBox="0 0 120 92" role="img" aria-label="Onde aparece na loja">
      <rect x="1" y="1" width="118" height="90" rx="6" className="frame" />
      <rect x="6" y="6" width="108" height="9" rx="2" className={'blk ' + hi('header')} />
      <rect x="9" y="9" width="18" height="3" rx="1" className="txt" />
      <rect x="6" y="18" width="108" height="20" rx="2" className={'blk ' + hi('banner')} />
      {[0, 1, 2, 3].map((i) => <circle key={i} cx={22 + i * 25} cy="45" r="4.2" className={'blk ' + hi('categories')} />)}
      {[0, 1, 2, 3].map((i) => <rect key={i} x={8 + i * 27} y="53" width="23" height="18" rx="2" className={'blk ' + hi('products')} />)}
      <rect x="6" y="75" width="108" height="12" rx="2" className={'blk ' + hi('footer') + ' ' + hi('pages')} />
      {area === 'pages' && <><rect x="70" y="78" width="16" height="2" rx="1" className="txt" /><rect x="70" y="82" width="12" height="2" rx="1" className="txt" /></>}
    </svg>
  )
}

function StepIntro({ step }) {
  return (
    <div className="lv2-intro">
      <Where area={step.area} />
      <div>
        <span className="lv2-intro-kicker">Etapa {step.n} de {STEPS.length}{step.optional ? ' · opcional' : ''}</span>
        <h2>{step.title}</h2>
        <p>{step.what}</p>
        <p className="lv2-intro-where"><b>Onde aparece:</b> {step.where}</p>
      </div>
    </div>
  )
}

// ------------------------------------------------------------------ página
export default function LojaVirtual({ access }) {
  const storeId = access.store_id
  const [s, setS] = useState(null)
  const [err, setErr] = useState(null)
  const [f, setF] = useState(null)
  const [step, setStep] = useState('identidade')
  // Melhor Envio conectado (com remetente): a entrega em casa é dele, e a tabela de frete some do editor
  const [meSt, setMeSt] = useState(null)
  useEffect(() => { supabase.rpc('shop_me_status').then(({ data }) => setMeSt(data || { connected: false }), () => setMeSt({ connected: false })) }, [])
  const meReady = !!(meSt?.connected && meSt?.sender?.postal_code)
  const [saving, setSaving] = useState(false)
  const [msg, setMsg] = useState(null)
  const [busy, setBusy] = useState(null) // texto de andamento de envio de imagem
  const [urls, setUrls] = useState({})
  const [catalog, setCatalog] = useState({ products: [], categories: [], counts: { total: 0, published: 0 } })
  const [previewPath, setPreviewPath] = useState('')
  const [focus, setFocus] = useState(null)
  const [showPreview, setShowPreview] = useState(false) // telas estreitas: prévia em tela cheia
  // Etapa 5: "Montar a loja" (editor) ou "Pedidos" (pedidos feitos na loja virtual)
  const [mode, setMode] = useState(() => (typeof location !== 'undefined' && /pedidos/.test(location.hash) ? 'pedidos' : 'loja'))
  const [newOrders, setNewOrders] = useState(0)
  useEffect(() => {
    if (!storeId) return
    supabase.from('shop_orders').select('id', { count: 'exact', head: true }).eq('store_id', storeId).eq('status', 'novo')
      .then(({ count }) => setNewOrders(count || 0), () => {})
  }, [storeId, mode])
  const seeded = useRef(false)
  const [catVersion, setCatVersion] = useState(0)

  const load = useCallback(async () => {
    setErr(null)
    const { data, error } = await supabase.rpc('shop_get_settings')
    if (error) return setErr(dbError(error))
    setS(data)
    setF((cur) => cur || fromDraft(data.draft))
    if (data.enabled && !seeded.current) {
      seeded.current = true
      seedFactoryCategories(storeId, setBusy).then((n) => { setBusy(null); if (n) { setCatVersion((v) => v + 1); setMsg({ type: 'ok', text: 'Sua loja já vem com categorias prontas, com imagem (Camisetas, Bonés, Calçados e outras). Em “Categorias” você escolhe quais produtos ficam em cada uma.' }) } }).catch(() => setBusy(null))
    }
  }, [storeId])
  useEffect(() => { load() }, [load])

  // catálogo da prévia: produtos PUBLICADOS no formato que a loja usa (sem custo; estoque só em faixas)
  const loadCatalog = useCallback(async () => {
    const [{ data: prods }, { data: cats }, { count }] = await Promise.all([
      supabase.from('products')
        .select('id, name, description, shop_description, price, compare_at_price, image_path, published_at, created_at, shop_category_id, product_variants(id, size, color, quantity, reserved_quantity), product_images(public_path, color, position, alt)')
        .eq('shop_published', true).order('published_at', { ascending: false }).limit(500),
      supabase.from('shop_categories').select('id, name, slug, active, image_path, position').order('position'),
      supabase.from('products').select('id', { count: 'exact', head: true }),
    ])
    const catById = new Map((cats || []).filter((c) => c.active).map((c) => [c.id, c]))
    const products = (prods || []).map((p) => {
      const c = catById.get(p.shop_category_id)
      const extra = (p.product_images || []).filter((i) => i.public_path).sort((a, b) => a.position - b.position)
        .map((i) => ({ path: i.public_path, alt: i.alt || p.name, color: i.color }))
      return {
        id: p.id, name: p.name,
        description: (p.shop_description || '').trim() || (p.description || '').trim() || null,
        category: c ? { slug: c.slug, name: c.name } : null,
        price: Number(p.price), compare_at_price: p.compare_at_price > p.price ? Number(p.compare_at_price) : null,
        created_at: p.published_at || p.created_at,
        images: [...(p.image_path ? [{ path: p.image_path, alt: p.name }] : []), ...extra],
        variants: (p.product_variants || []).map((v) => {
          const a = v.quantity - (v.reserved_quantity || 0)
          return { id: v.id, size: v.size, color: v.color, stock: a <= 0 ? 'out' : a <= 3 ? 'low' : 'available', max_qty: Math.max(0, Math.min(a, 10)) }
        }),
      }
    })
    setCatalog({
      products,
      categories: (cats || []).filter((c) => c.active).map((c) => ({ slug: c.slug, name: c.name, image_path: c.image_path || null })),
      counts: { total: count || 0, published: products.length },
    })
  }, [])
  useEffect(() => { loadCatalog() }, [loadCatalog, catVersion])

  // miniaturas das imagens usadas na configuração
  const imgPaths = useMemo(() => {
    if (!f) return []
    return [...new Set([f.logoPath, f.logoPosterPath, ...f.banners.flatMap((b) => [b.imagePath, b.mobileImagePath, b.posterPath, b.mobilePosterPath]), ...f.promoBanners.map((b) => b.imagePath), ...f.sideBanners.map((b) => b.imagePath), ...f.sections.map((x) => x.imagePath)].filter(Boolean))]
  }, [f])
  useEffect(() => {
    const miss = imgPaths.filter((p) => !urls[p])
    if (!miss.length) return
    supabase.storage.from('store-assets').createSignedUrls(miss, 3600).then(({ data }) => {
      setUrls((u) => ({ ...u, ...Object.fromEntries((data || []).filter((x) => x.signedUrl).map((x) => [x.path, x.signedUrl])) }))
    })
  }, [imgPaths]) // eslint-disable-line react-hooks/exhaustive-deps

  const savedF = useMemo(() => (s ? JSON.stringify(fromDraft(s.draft)) : ''), [s])
  const dirty = !!f && JSON.stringify(f) !== savedF
  const liveDraft = useMemo(() => (f && s ? toDraft(s.draft, f) : null), [f, s])

  // dados enviados à prévia: mesmo formato da resposta pública da loja
  const payload = useMemo(() => (liveDraft && s ? {
    store: { slug: s.slug || 'sua-loja', name: s.store_name },
    config: liveDraft,
    capabilities: s.capabilities,
    categories: catalog.categories,
    products: catalog.products,
  } : null), [liveDraft, s, catalog])

  // links prontos para banners e faixas
  const linkOptions = useMemo(() => [
    { v: '', l: 'Nada (só a imagem)' }, { v: 'produtos', l: 'Todos os produtos' },
    ...catalog.categories.map((c) => ({ v: 'categoria/' + c.slug, l: 'Categoria: ' + c.name })),
    ...(f?.pages || []).filter((p) => p.slug).map((p) => ({ v: 'p/' + p.slug, l: 'Página: ' + (p.title || p.slug) })),
    { v: 'contato', l: 'Página de contato' },
  ], [catalog.categories, f?.pages])

  const ctx = {
    urls, working: !!busy || saving, linkOptions,
    upload: async (e, onPicked) => {
      const file = e.target.files?.[0]; e.target.value = ''
      if (!file) return
      setMsg(null)
      try {
        const path = await uploadAsset(storeId, file, setBusy)
        setUrls((u) => ({ ...u, [path]: PUBLIC_BASE + path }))
        onPicked(path)
      } catch (ex) { setMsg({ type: 'error', text: ex.message || 'Não foi possível enviar a imagem.' }) }
      setBusy(null)
    },
    uploadVideo: async (e, onPicked, mobile, kind) => {
      const file = e.target.files?.[0]; e.target.value = ''
      if (!file) return
      setMsg(null)
      try {
        const r = await uploadVideo(storeId, file, setBusy, mobile, kind)
        setUrls((u) => ({ ...u, [r.posterPath]: PUBLIC_BASE + r.posterPath }))
        onPicked(r)
        setMsg({ type: r.warn ? 'warn' : 'ok', text: (kind === 'logo' ? 'Logo animada enviada — já aparece na prévia.' : 'Vídeo enviado — já aparece na prévia.') + ` (${r.info})` + (r.warn ? ' ' + r.warn : '') + ' Depois clique em Salvar e em Publicar na loja.' })
      } catch (ex) { setMsg({ type: 'error', text: ex.message || 'Não foi possível enviar o vídeo.' }) }
      setBusy(null)
    },
  }

  function goStep(id) {
    const st = STEPS.find((x) => x.id === id)
    setStep(id)
    let path = st.path
    if (id === 'paginas') {
      const pg = f?.pages?.find((p) => p.enabled && p.slug && p.body.trim())
      path = f?.faq?.some((x) => x.q.trim()) ? 'perguntas-frequentes' : pg ? 'p/' + pg.slug : ''
    }
    setPreviewPath(path)
    if (st.focus) setFocus({ target: st.focus, t: Date.now() })
    document.querySelector('.lv2-editor')?.scrollTo?.({ top: 0, behavior: 'smooth' })
  }

  async function save({ quiet } = {}) {
    setMsg(null)
    const e = checkDraft(f, { meReady })
    if (e) {
      goStep(e.step); setMsg({ type: 'error', text: e.text })
      if (e.anchor) setTimeout(() => { const el = document.getElementById('lv2-g-' + e.anchor); if (el) { el.scrollIntoView({ behavior: 'smooth', block: 'start' }); el.classList.remove('lv2-flash'); void el.offsetWidth; el.classList.add('lv2-flash') } }, 150)
      return false
    }
    setSaving(true)
    const { data, error } = await supabase.rpc('shop_save_draft', { p_draft: liveDraft, p_expected_updated_at: s.draft_updated_at || null })
    setSaving(false)
    if (error) { setMsg({ type: 'error', text: dbError(error) }); return false }
    setS((x) => ({ ...x, draft: liveDraft, draft_updated_at: data?.draft_updated_at }))
    setF(fromDraft(liveDraft))
    if (!quiet) setMsg({ type: 'ok', text: s.has_published ? 'Alterações salvas. Elas ainda NÃO estão na loja: clique em “Publicar na loja” (barra de baixo) para o cliente ver.' : 'Alterações salvas. Quando quiser colocar a loja no ar, vá na etapa “Publicar”.' })
    return true
  }

  // salvo ≠ publicado: o cliente só vê depois de publicar. Este botão publica sem precisar ir até a última etapa.
  const [publishing, setPublishing] = useState(false)
  async function publishNow() {
    if (!s.has_published) return goStep('publicar')
    if (dirty && !(await save({ quiet: true }))) return
    setPublishing(true); setMsg(null)
    const { error } = await supabase.rpc('shop_publish_store')
    setPublishing(false)
    if (error) return setMsg({ type: 'error', text: dbError(error) })
    setMsg({ type: 'ok', text: 'Publicado! A loja já mostra as alterações (se a página da loja já estava aberta, recarregue).' })
    load()
  }

  if (err) return <div className="card empty"><p>{err}</p><button className="btn btn-primary" onClick={load}>Tentar de novo</button></div>
  if (!s || !f) return <p className="muted">Carregando a Loja Virtual…</p>
  if (!s.enabled) return <div className="card empty"><p>{DB_ERR.module_disabled}</p></div>

  const notPublished = !!(s.has_published && s.draft_updated_at && (!s.published_at || new Date(s.draft_updated_at) > new Date(s.published_at)))
  // progresso: o que cada etapa precisa para estar "pronta"
  const done = {
    identidade: !!f.logoPath,
    produtos: catalog.counts.published > 0,
    categorias: catalog.categories.length > 0,
    inicio: f.banners.some((b) => b.imagePath && b.enabled),
    informacoes: !!(f.whatsapp.trim() || f.email.trim()),
    paginas: f.pages.length > 0 || f.faq.length > 0,
    publicar: s.status === 'publicada',
  }
  const essentials = ['identidade', 'produtos', 'inicio', 'informacoes', 'publicar']
  const doneCount = essentials.filter((k) => done[k]).length
  const cur = STEPS.find((x) => x.id === step)
  const idx = STEPS.indexOf(cur)
  const pendingPublish = s.has_published && s.published_at && s.draft_updated_at && new Date(s.draft_updated_at) > new Date(s.published_at)
  const [label, cls] = STATUS[s.status] || STATUS.rascunho
  const publicUrl = s.slug && s.status === 'publicada' ? `${SHOP_URL}/${s.slug}` : null
  const usesForm = ['identidade', 'inicio', 'informacoes', 'paginas'].includes(step)

  return (
    <div className="lv2">
      <header className="lv2-head">
        <div>
          <h1 className="h1">Loja Virtual</h1>
          <div className="lv2-head-sub">
            <span className={'badge ' + cls}>{label}</span>
            {publicUrl && <a href={publicUrl} target="_blank" rel="noopener noreferrer" className="lv2-head-link">{publicUrl.replace('https://', '')} ↗</a>}
            {pendingPublish && <button type="button" className="badge badge-warn lv2-badge-btn" onClick={() => goStep('publicar')}>Há alterações salvas que ainda não estão no ar</button>}
          </div>
        </div>
        <div className="lv2-progress" title="Etapas essenciais concluídas">
          <div className="lv2-progress-bar"><i style={{ width: `${(doneCount / essentials.length) * 100}%` }} /></div>
          <span><b>{doneCount}</b> de {essentials.length} etapas essenciais</span>
        </div>
      </header>

      {s.capabilities?.orders && (
        <div className="lv2-mode" role="tablist" aria-label="Loja Virtual">
          <button type="button" role="tab" aria-selected={mode === 'loja'} className={mode === 'loja' ? 'on' : ''} onClick={() => setMode('loja')}>Montar a loja</button>
          <button type="button" role="tab" aria-selected={mode === 'pedidos'} className={mode === 'pedidos' ? 'on' : ''} onClick={() => setMode('pedidos')} data-testid="tab-pedidos">
            Pedidos{newOrders > 0 && <span className="lv2-mode-n" title="Aguardando pagamento">{newOrders}</span>}
          </button>
          <button type="button" role="tab" aria-selected={mode === 'emails'} className={mode === 'emails' ? 'on' : ''} onClick={() => setMode('emails')} data-testid="tab-emails">E-mails</button>
        </div>
      )}

      {mode === 'emails' && s.capabilities?.orders ? (
        <Newsletter storeId={storeId} />
      ) : mode === 'pedidos' && s.capabilities?.orders ? (
        <Pedidos storeId={storeId} store={{ name: s.store_name, slug: s.status === 'publicada' ? s.slug : null, shopUrl: SHOP_URL, company: f.company, logoUrl: f.logoPath ? PUBLIC_BASE + f.logoPath : null }} />
      ) : (<>
      <div className="lv2-body">
        <nav className="lv2-steps" aria-label="Etapas da configuração">
          {STEPS.map((st) => (
            <button key={st.id} type="button" className={'lv2-step' + (st.id === step ? ' on' : '') + (done[st.id] ? ' done' : '')} aria-current={st.id === step ? 'step' : undefined} onClick={() => goStep(st.id)}>
              <span className="lv2-step-n">{done[st.id] ? '✓' : st.n}</span>
              <span className="lv2-step-txt"><strong>{st.title}</strong><small>{st.optional ? 'Opcional · ' : ''}{st.short}</small></span>
            </button>
          ))}
        </nav>

        <div className="lv2-editor">
          <StepIntro step={cur} />
          {msg && <p className={'alert alert-' + msg.type} role="status">{msg.text}</p>}

          {step === 'identidade' && <IdentitySection f={f} setF={setF} ctx={ctx} />}
          {step === 'produtos' && <Produtos storeId={storeId} onChanged={loadCatalog} onPreview={(p) => setPreviewPath(`produto/${p.id}/${slugify(p.name) || 'produto'}`)} />}
          {step === 'categorias' && <Categorias storeId={storeId} onChanged={loadCatalog} />}
          {step === 'inicio' && <HomeSection f={f} setF={setF} ctx={ctx} />}
          {step === 'informacoes' && <InfoSection f={f} setF={setF} me={meSt} />}
          {step === 'paginas' && <PagesSection f={f} setF={setF} />}
          {step === 'publicar' && <Publicar s={s} f={f} done={done} dirty={dirty} saveFirst={() => save({ quiet: true })} reload={load} goTo={goStep} />}

          <div className="lv2-nav">
            {idx > 0 ? <button type="button" className="btn btn-ghost" onClick={() => goStep(STEPS[idx - 1].id)}>← {STEPS[idx - 1].title}</button> : <span />}
            {idx < STEPS.length - 1 && <button type="button" className="btn btn-ghost" onClick={() => goStep(STEPS[idx + 1].id)}>Próxima: {STEPS[idx + 1].title} →</button>}
          </div>

          {(usesForm || dirty) && (
            <div className={'lv2-savebar' + (dirty ? ' dirty' : '')}>
              <span className="small" role="status">
                {busy || (dirty ? 'Alterações ainda não salvas — a prévia já mostra como vai ficar.'
                  : notPublished ? 'Salvo, mas ainda não está na loja.'
                  : s.draft_updated_at ? `Tudo salvo e publicado · ${new Date(s.draft_updated_at).toLocaleString('pt-BR')}` : 'Nada salvo ainda.')}
              </span>
              <div className="inline" style={{ gap: 8 }}>
                <button type="button" className="btn btn-ghost btn-sm lv2-only-narrow" onClick={() => setShowPreview(true)}>Ver prévia</button>
                <button type="button" className={'btn ' + (dirty ? 'btn-primary' : 'btn-ghost')} disabled={!dirty || saving || !!busy} onClick={() => save()}>{saving ? 'Salvando…' : 'Salvar alterações'}</button>
                {s.has_published && (dirty || notPublished) && (
                  <button type="button" className="btn btn-primary lv2-publish-now" disabled={publishing || saving || !!busy} onClick={publishNow}>{publishing ? 'Publicando…' : dirty ? 'Salvar e publicar' : 'Publicar na loja'}</button>
                )}
              </div>
            </div>
          )}
        </div>

        <aside className={'lv2-side' + (showPreview ? ' open' : '')} aria-label="Prévia da loja">
          <PreviewFrame payload={payload} path={previewPath} focus={focus} publicUrl={publicUrl} onClose={showPreview ? () => setShowPreview(false) : null}
            onEdit={(target) => {
              // "inicio:promo" = etapa Página inicial, grupo Imagens promocionais
              const [id, anchor] = String(target).split(':')
              if (!STEPS.some((x) => x.id === id)) return
              setShowPreview(false); goStep(id)
              if (anchor) setTimeout(() => {
                const el = document.getElementById('lv2-g-' + anchor)
                if (!el) return
                el.scrollIntoView({ behavior: 'smooth', block: 'start' })
                el.classList.remove('lv2-flash'); void el.offsetWidth; el.classList.add('lv2-flash')
              }, 120)
            }} />
        </aside>
      </div>
      {!showPreview && !usesForm && !dirty && <button type="button" className="lv2-fab lv2-only-narrow" onClick={() => setShowPreview(true)}>Ver prévia da loja</button>}
      </>)}
    </div>
  )
}

// ------------------------------------------------------------------ etapa 7: publicar
function Publicar({ s, f, done, dirty, saveFirst, reload, goTo }) {
  const [slug, setSlug] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState(null)
  const [copied, setCopied] = useState(false)
  const run = async (fn, okText) => {
    setBusy(true); setMsg(null)
    const { error } = await fn()
    setBusy(false)
    if (error) return setMsg({ type: 'error', text: dbError(error) })
    setMsg({ type: 'ok', text: okText }); reload()
  }
  const publish = async () => {
    if (dirty && !(await saveFirst())) return
    run(() => supabase.rpc('shop_publish_store'), s.has_published ? 'Alterações publicadas! O cliente já vê a nova versão.' : 'Sua loja está no ar! Copie o link e divulgue.')
  }
  const checks = [
    { ok: !!s.slug, text: 'Endereço da loja definido', go: null },
    { ok: done.produtos, text: 'Pelo menos um produto na loja', go: 'produtos' },
    { ok: done.informacoes, text: 'WhatsApp ou e-mail para contato', go: 'informacoes' },
  ]
  const recommended = [
    { ok: done.identidade, text: 'Logotipo enviado', go: 'identidade' },
    { ok: done.inicio, text: 'Pelo menos um banner na página inicial', go: 'inicio' },
    { ok: done.categorias, text: 'Categorias criadas', go: 'categorias' },
    { ok: !!(f.company.name.trim() && f.company.cnpj.trim() && f.company.address.trim()), text: 'Razão social, CNPJ/CPF e endereço (exigidos por lei para vender online)', go: 'informacoes' },
  ]
  const ready = checks.every((c) => c.ok)
  const url = s.slug ? `${SHOP_URL}/${s.slug}` : null

  return (
    <div className="stack">
      {msg && <p className={'alert alert-' + msg.type} role="status">{msg.text}</p>}
      <section className="lv2-group">
        <header className="lv2-group-head"><div><h3>Endereço da loja</h3><p>É o link que você vai divulgar no Instagram, no WhatsApp e nos cartões.</p></div></header>
        <div className="lv2-group-body">
          {s.slug ? (
            <div className="lv2-url"><span>{SHOP_URL.replace('https://', '')}/</span><strong>{s.slug}</strong>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => { navigator.clipboard?.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 2000) }}>{copied ? 'Copiado!' : 'Copiar link'}</button>
            </div>
          ) : (
            <>
              <div className="lv2-url input"><span>{SHOP_URL.replace('https://', '')}/</span>
                <input aria-label="Endereço da loja" placeholder="minha-loja" value={slug} onChange={(e) => setSlug(slugify(e.target.value).slice(0, 40))} />
              </div>
              <span className="muted small">Use letras minúsculas, números e hífen. Depois de definido, só a GROWISE consegue trocar, para não quebrar links já divulgados.</span>
              <button className="btn btn-primary" style={{ alignSelf: 'flex-start' }} disabled={busy || slug.length < 3}
                onClick={() => run(() => supabase.rpc('shop_set_slug', { p_slug: slug }), 'Endereço definido.')}>Definir endereço</button>
            </>
          )}
          {s.slug && <span className="muted small">Para trocar um endereço já definido, fale com a GROWISE.</span>}
        </div>
      </section>

      <section className="lv2-group">
        <header className="lv2-group-head"><div><h3>Antes de publicar</h3><p>Os três primeiros itens são obrigatórios. Os outros deixam a loja mais bonita e confiável.</p></div></header>
        <div className="lv2-group-body">
          <ul className="lv2-checklist">
            {checks.map((c) => <li key={c.text} className={c.ok ? 'ok' : 'todo'}><span>{c.ok ? '✓' : '!'}</span>{c.text}{!c.ok && c.go && <button className="link" onClick={() => goTo(c.go)}>resolver</button>}</li>)}
            {recommended.map((c) => <li key={c.text} className={c.ok ? 'ok' : 'rec'}><span>{c.ok ? '✓' : '○'}</span>{c.text} <small>recomendado</small>{!c.ok && <button className="link" onClick={() => goTo(c.go)}>fazer agora</button>}</li>)}
          </ul>
        </div>
      </section>

      <section className="lv2-publish">
        <div>
          <h3>{s.has_published ? 'Publicar alterações' : 'Colocar a loja no ar'}</h3>
          <p>{s.has_published ? 'O cliente continua vendo a versão anterior até você publicar.' : 'Ao publicar, qualquer pessoa com o link poderá ver a loja e fazer pedidos pelo WhatsApp.'}
            {dirty && ' Suas alterações ainda não salvas serão salvas antes.'}</p>
          {s.published_at && <span className="muted small">Última publicação: {new Date(s.published_at).toLocaleString('pt-BR')}</span>}
        </div>
        <div className="lv2-publish-acts">
          <button className="btn btn-primary lv2-publish-btn" disabled={busy || !ready} onClick={publish}>
            {busy ? 'Publicando…' : s.has_published ? 'Publicar alterações' : 'Publicar loja'}
          </button>
          {s.status === 'publicada' && <button className="btn btn-ghost btn-sm" disabled={busy} onClick={() => run(() => supabase.rpc('shop_unpublish_store'), 'Loja pausada. O link mostra “loja indisponível” até você publicar de novo.')}>Pausar loja</button>}
          {s.can_undo && <button className="btn btn-ghost btn-sm" disabled={busy}
            onClick={() => { if (window.confirm('Voltar para a publicação anterior? A versão atual fica guardada e pode ser restaurada do mesmo jeito.')) run(() => supabase.rpc('shop_undo_publish'), 'Voltou para a publicação anterior.') }}>Voltar à publicação anterior</button>}
        </div>
      </section>
    </div>
  )
}

// ------------------------------------------------------------------ etapa 2: produtos
function Produtos({ storeId, onChanged, onPreview }) {
  const [list, setList] = useState(null)
  const [cats, setCats] = useState([])
  const [urls, setUrls] = useState({})
  const [err, setErr] = useState(null)
  const [msg, setMsg] = useState(null)
  const [busyId, setBusyId] = useState(null)
  const [q, setQ] = useState('')
  const [only, setOnly] = useState('todos')
  const [editing, setEditing] = useState(null)

  const load = useCallback(async () => {
    setErr(null)
    const [{ data, error }, { data: c }] = await Promise.all([
      supabase.from('products')
        .select('id, name, price, category, image_path, shop_published, shop_slug, shop_category_id, compare_at_price, shop_description, product_variants(quantity, reserved_quantity)')
        .order('name'),
      supabase.from('shop_categories').select('id, name, active').order('position'),
    ])
    if (error) return setErr('Não foi possível carregar os produtos.')
    setList(data); setCats(c || [])
    const paths = data.map((p) => p.image_path).filter(Boolean)
    if (paths.length) {
      const { data: signed } = await supabase.storage.from('store-assets').createSignedUrls(paths, 3600)
      setUrls(Object.fromEntries((signed || []).filter((x) => x.signedUrl).map((x) => [x.path, x.signedUrl])))
    }
  }, [])
  useEffect(() => { load() }, [load])

  const avail = (p) => p.product_variants.reduce((t, v) => t + Math.max(0, v.quantity - (v.reserved_quantity || 0)), 0)
  const shown = (list || []).filter((p) => (!q.trim() || slugify(p.name).includes(slugify(q)))
    && (only === 'todos' || (only === 'sim') === p.shop_published))

  async function toggle(p) {
    setBusyId(p.id); setMsg(null)
    try {
      const publish = !p.shop_published
      // a foto principal vai junto: precisa estar pública antes do produto aparecer na vitrine
      if (publish && p.image_path) await imagePublish('product_main', p.id, true)
      const { error } = await supabase.rpc('shop_set_product_published', { p_product_id: p.id, p_published: publish })
      if (error) throw new Error(dbError(error))
      if (!publish && p.image_path) await imagePublish('product_main', p.id, false).catch(() => {})
      setMsg({ type: 'ok', text: publish ? `“${p.name}” agora aparece na loja — veja na prévia.` : `“${p.name}” saiu da loja.` })
      await load(); await onChanged?.()
      if (publish) onPreview?.(p)
    } catch (e) {
      setMsg({ type: 'error', text: e.message })
    }
    setBusyId(null)
  }

  if (err) return <div className="card empty"><p>{err}</p><button className="btn btn-primary" onClick={load}>Tentar de novo</button></div>
  if (!list) return <p className="muted">Carregando produtos…</p>
  if (!list.length) return <Empty icon="📦" title="Seu Estoque ainda não tem produtos" text="Cadastre os produtos no menu Estoque (com foto, preço e tamanhos). Depois volte aqui para escolher quais aparecem na loja." />

  const pubCount = list.filter((p) => p.shop_published).length
  return (
    <div className="stack">
      <div className="lv2-tip"><b>Como funciona:</b> clique em <b>Colocar na loja</b> nos produtos que quiser vender online. O estoque é o mesmo do CONTROL: vendeu na loja física, diminui na loja virtual também.</div>
      {msg && <p className={'alert alert-' + msg.type} role="status">{msg.text}</p>}
      <div className="lv2-filters">
        <input type="search" placeholder="Buscar produto pelo nome" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Buscar" />
        <div className="lv2-seg" role="tablist">
          {[['todos', `Todos (${list.length})`], ['sim', `Na loja (${pubCount})`], ['nao', `Fora (${list.length - pubCount})`]].map(([k, l]) => (
            <button key={k} type="button" role="tab" aria-selected={only === k} className={only === k ? 'on' : ''} onClick={() => setOnly(k)}>{l}</button>
          ))}
        </div>
      </div>
      {shown.length === 0 && <Empty icon="🔎" title="Nenhum produto encontrado" text="Tente outro nome ou mude o filtro." />}
      <div className="lv2-plist">
        {shown.map((p) => {
          const a = avail(p)
          return (
            <div key={p.id} className={'lv2-pcard' + (p.shop_published ? ' on' : '')}>
              <span className="lv2-pimg">{urls[p.image_path] ? <img src={urls[p.image_path]} alt="" /> : <span>{p.name.slice(0, 1).toUpperCase()}</span>}</span>
              <div className="lv2-pinfo">
                <strong>{p.name}</strong>
                <span className="small">{p.compare_at_price > p.price && <s className="muted">{brl(p.compare_at_price)} </s>}<b>{brl(p.price)}</b> · <span className={a === 0 ? 'neg' : 'muted'}>{a === 0 ? 'Esgotado' : `${a} em estoque`}</span></span>
                {!p.image_path && <span className="lv2-warn small">Sem foto — adicione no Estoque para vender melhor</span>}
                <div className="lv2-pacts">
                  <button className={'btn btn-sm ' + (p.shop_published ? 'btn-ghost' : 'btn-primary')} disabled={busyId === p.id} onClick={() => toggle(p)}>
                    {busyId === p.id ? 'Aguarde…' : p.shop_published ? 'Tirar da loja' : 'Colocar na loja'}
                  </button>
                  <button className="btn btn-ghost btn-sm" onClick={() => setEditing(p)}>Detalhes e fotos</button>
                  {p.shop_published && <button className="link small" onClick={() => onPreview?.(p)}>ver na prévia</button>}
                </div>
              </div>
              {p.shop_published && <span className="lv2-pbadge">Na loja</span>}
            </div>
          )
        })}
      </div>
      {editing && <ProdutoLoja storeId={storeId} product={editing} cats={cats} imageUrl={urls[editing.image_path]}
        onClose={() => { setEditing(null); onChanged?.() }} onSaved={(t) => { setEditing(null); setMsg({ type: 'ok', text: t }); load(); onChanged?.() }} />}
    </div>
  )
}

const MAX_PHOTOS = 8
function ProdutoLoja({ storeId, product, cats, imageUrl, onClose, onSaved }) {
  const [f, setF] = useState({
    cat: product.shop_category_id || '',
    compare: product.compare_at_price != null ? String(product.compare_at_price) : '',
    desc: product.shop_description || '',
  })
  const [photos, setPhotos] = useState(null)
  const [purls, setPurls] = useState({})
  const [busy, setBusy] = useState(false)
  const [up, setUp] = useState(null) // texto de andamento do envio
  const [err, setErr] = useState(null)

  const loadPhotos = useCallback(async () => {
    const { data, error } = await supabase.from('product_images').select('id, path, public_path, color, position').eq('product_id', product.id).order('position')
    if (error) return setErr('Não foi possível carregar as fotos.')
    setPhotos(data)
    if (data.length) {
      const { data: signed } = await supabase.storage.from('store-assets').createSignedUrls(data.map((x) => x.path), 3600)
      setPurls(Object.fromEntries((signed || []).filter((x) => x.signedUrl).map((x) => [x.path, x.signedUrl])))
    }
  }, [product.id])
  useEffect(() => { loadPhotos() }, [loadPhotos])

  async function addPhoto(e) {
    const file = e.target.files?.[0]; e.target.value = ''
    if (!file) return
    setErr(null)
    try {
      setUp('Preparando a foto…')
      const prepared = await prepareImage(file)
      const path = `${storeId}/shop/${product.id}/${crypto.randomUUID()}.${prepared.ext}`
      setUp('Enviando a foto…')
      await uploadImage(path, prepared, { onProgress: (pct) => setUp(`Enviando a foto… ${pct}%`) })
      const pos = (photos || []).reduce((m, x) => Math.max(m, x.position + 1), 0)
      const { data: row, error } = await supabase.from('product_images')
        .insert({ store_id: storeId, product_id: product.id, path, position: pos }).select('id').single()
      if (error) { await supabase.storage.from('store-assets').remove([path]); throw new Error(dbError(error)) }
      setUp('Publicando a foto…')
      try { await imagePublish('product_image', row.id, true) } catch (pe) { setErr('A foto foi salva, mas não foi publicada: ' + pe.message + ' Use "Publicar foto" para tentar de novo.') }
    } catch (ex) {
      setErr(ex instanceof ImageError ? ex.message : ex.message || 'Não foi possível enviar a foto.')
    }
    setUp(null); loadPhotos()
  }

  async function retryPhoto(ph) {
    setErr(null); setUp('Publicando a foto…')
    try { await imagePublish('product_image', ph.id, true) } catch (ex) { setErr(ex.message) }
    setUp(null); loadPhotos()
  }

  async function removePhoto(ph) {
    if (!window.confirm('Excluir esta foto?')) return
    setErr(null); setUp('Excluindo…')
    if (ph.public_path) await imagePublish('product_image', ph.id, false).catch(() => {})
    const { error } = await supabase.from('product_images').delete().eq('id', ph.id)
    if (error) setErr(dbError(error))
    else await supabase.storage.from('store-assets').remove([ph.path])
    setUp(null); loadPhotos()
  }

  async function move(i, d) {
    const a = photos[i], b = photos[i + d]
    if (!a || !b) return
    setUp('Reordenando…')
    await supabase.from('product_images').update({ position: b.position }).eq('id', a.id)
    await supabase.from('product_images').update({ position: a.position }).eq('id', b.id)
    setUp(null); loadPhotos()
  }

  async function save(e) {
    e.preventDefault(); setErr(null)
    const compare = f.compare.trim() === '' ? null : num(f.compare)
    if (f.compare.trim() !== '' && (compare === null || compare < 0)) return setErr('Preço "de" inválido.')
    if (compare !== null && compare <= Number(product.price)) return setErr(`O preço "de" precisa ser maior que o preço atual (${brl(product.price)}). Deixe em branco se não houver promoção.`)
    if (f.desc.length > 5000) return setErr('A descrição passa de 5.000 caracteres.')
    setBusy(true)
    const { error } = await supabase.from('products')
      .update({ shop_category_id: f.cat || null, compare_at_price: compare, shop_description: f.desc.trim() || null })
      .eq('id', product.id)
    setBusy(false)
    if (error) return setErr(dbError(error))
    onSaved(`"${product.name}" atualizado na loja virtual.`)
  }

  return (
    <div className="modal-wrap" role="dialog" aria-modal="true">
      <form className="modal modal-lg stack" onSubmit={save}>
        <div className="row-between"><strong className="h2">{product.name}</strong><span className="muted small">{brl(product.price)}</span></div>
        <span className="muted small">Nome, preço, foto principal e estoque são editados no Estoque. Aqui ficam só os dados da loja virtual.</span>
        <label className="field"><span>Categoria na loja virtual</span>
          <select value={f.cat} onChange={(e) => setF({ ...f, cat: e.target.value })}>
            <option value="">Sem categoria</option>
            {cats.map((c) => <option key={c.id} value={c.id}>{c.name}{c.active ? '' : ' (oculta)'}</option>)}
          </select>
        </label>
        <label className="field"><span>Preço "de" (opcional, para mostrar promoção)</span>
          <input inputMode="decimal" placeholder={`maior que ${brl(product.price)}`} value={f.compare} onChange={(e) => setF({ ...f, compare: e.target.value })} />
        </label>
        <label className="field"><span>Descrição na loja virtual (opcional)</span>
          <textarea rows={4} maxLength={5000} value={f.desc} onChange={(e) => setF({ ...f, desc: e.target.value })} placeholder="Tecido, caimento, medidas, cuidados…" />
        </label>

        <div className="stack" style={{ gap: 8 }}>
          <strong className="field-title">Fotos</strong>
          <div className="lv-photos">
            <figure className="lv-photo main">
              {imageUrl ? <img src={imageUrl} alt="" /> : <span className="muted small">Sem foto principal</span>}
              <figcaption className="small">Principal (do Estoque)</figcaption>
            </figure>
            {(photos || []).map((ph, i) => (
              <figure key={ph.id} className="lv-photo">
                {purls[ph.path] ? <img src={purls[ph.path]} alt="" /> : <span className="muted small">…</span>}
                <figcaption className="small">
                  {ph.public_path ? <span className="badge badge-ok">Publicada</span> : <button type="button" className="link" onClick={() => retryPhoto(ph)}>Publicar foto</button>}
                </figcaption>
                <div className="lv-photo-acts">
                  <button type="button" className="btn btn-ghost btn-sm" aria-label="Mover para a esquerda" disabled={!!up || i === 0} onClick={() => move(i, -1)}>‹</button>
                  <button type="button" className="btn btn-ghost btn-sm" aria-label="Mover para a direita" disabled={!!up || i === photos.length - 1} onClick={() => move(i, 1)}>›</button>
                  <button type="button" className="btn btn-danger btn-sm" aria-label="Excluir foto" disabled={!!up} onClick={() => removePhoto(ph)}>×</button>
                </div>
              </figure>
            ))}
          </div>
          {photos && photos.length < MAX_PHOTOS && (
            <label className={'btn btn-ghost pick-btn' + (up ? ' disabled' : '')}>+ Adicionar foto
              <input type="file" accept={ACCEPT} hidden disabled={!!up} onChange={addPhoto} />
            </label>
          )}
          {up && <span className="muted small" role="status">{up}</span>}
          <span className="muted small">Até {MAX_PHOTOS} fotos extras. Elas ficam públicas para aparecer na loja virtual.</span>
        </div>

        {err && <p className="alert alert-error" role="alert">{err}</p>}
        <div className="row-between">
          <span />
          <div className="inline">
            <button type="button" className="btn btn-ghost" onClick={onClose} disabled={!!up}>Fechar</button>
            <button className="btn btn-primary" disabled={busy || !!up}>{busy ? 'Salvando…' : 'Salvar'}</button>
          </div>
        </div>
      </form>
    </div>
  )
}

// ------------------------------------------------------------------ categorias
function Categorias({ storeId, onChanged }) {
  const [list, setList] = useState(null)
  const [counts, setCounts] = useState({})
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(null) // texto do que está acontecendo
  const [msg, setMsg] = useState(null)
  const [edit, setEdit] = useState(null) // { id, name }
  const [del, setDel] = useState(null) // { cat, count, moveTo }
  const [prods, setProds] = useState([]) // produtos da loja (para escolher a categoria de cada um)
  const [pick, setPick] = useState(null) // id da categoria com a lista de produtos aberta ('none' = sem categoria)
  const [q, setQ] = useState('')

  const load = useCallback(async () => {
    const [{ data, error }, { data: prods }] = await Promise.all([
      supabase.from('shop_categories').select('id, name, slug, position, active, image_path').order('position').order('name'),
      supabase.from('products').select('id, name, image_path, shop_published, shop_category_id').order('name'),
    ])
    if (error) return setMsg({ type: 'error', text: 'Não foi possível carregar as categorias.' })
    setList(data)
    setProds(prods || [])
    const c = {}; for (const p of prods || []) if (p.shop_category_id) c[p.shop_category_id] = (c[p.shop_category_id] || 0) + 1
    setCounts(c)
  }, [])
  useEffect(() => { load() }, [load])

  const done = () => { load(); onChanged?.() }
  const act = async (fn, okText, label = 'Salvando…') => {
    setBusy(label); setMsg(null)
    const { error } = await fn()
    setBusy(null)
    if (error) setMsg({ type: 'error', text: dbError(error) })
    else if (okText) setMsg({ type: 'ok', text: okText })
    done()
    return !error
  }

  async function add(e) {
    e.preventDefault()
    const n = name.trim(), slug = slugify(n)
    if (!n || !slug) return setMsg({ type: 'error', text: 'Digite um nome com letras ou números.' })
    const pos = (list || []).reduce((m, c) => Math.max(m, c.position + 1), 0)
    if (await act(() => supabase.from('shop_categories').insert({ store_id: storeId, name: n, slug, position: pos }), `Categoria "${n}" criada. Clique no círculo para pôr uma imagem.`)) setName('')
  }
  async function rename(e) {
    e.preventDefault()
    const n = edit.name.trim(), slug = slugify(n)
    if (!n || !slug) return
    if (await act(() => supabase.from('shop_categories').update({ name: n, slug }).eq('id', edit.id), 'Categoria renomeada.')) setEdit(null)
  }
  async function move(i, d) {
    const a = list[i], b = list[i + d]
    if (!a || !b) return
    setBusy('Reorganizando…')
    // posições iguais (cadastros antigos) recebem o índice para a troca funcionar
    const pa = a.position === b.position ? i : a.position, pb = a.position === b.position ? i + d : b.position
    await supabase.from('shop_categories').update({ position: pb }).eq('id', a.id)
    await supabase.from('shop_categories').update({ position: pa }).eq('id', b.id)
    setBusy(null); done()
  }
  async function pickImage(c, e) {
    const file = e.target.files?.[0]; e.target.value = ''
    if (!file) return
    setBusy('Enviando a imagem…'); setMsg(null)
    try { await setCategoryImage(storeId, c.id, file, c.image_path); setMsg({ type: 'ok', text: `Imagem de "${c.name}" atualizada.` }) }
    catch (ex) { setMsg({ type: 'error', text: ex.message || 'Não foi possível enviar a imagem.' }) }
    setBusy(null); done()
  }
  async function dropImage(c) {
    setBusy('Removendo a imagem…'); setMsg(null)
    try { await clearCategoryImage(c.id, c.image_path); setMsg({ type: 'ok', text: 'Imagem removida.' }) }
    catch (ex) { setMsg({ type: 'error', text: ex.message }) }
    setBusy(null); done()
  }
  async function addDefaults() {
    setBusy('Criando categorias…'); setMsg(null)
    try {
      const n = await addFashionCategories(storeId, setBusy)
      setMsg({ type: 'ok', text: n ? `${n} categorias criadas, com imagem. Renomeie, troque a imagem ou exclua as que não usar.` : 'Você já tem todas as categorias prontas.' })
    } catch (ex) { setMsg({ type: 'error', text: ex.message }) }
    setBusy(null); done()
  }
  // excluir: os produtos NUNCA são apagados. O lojista escolhe para onde vão (ou ficam sem categoria).
  async function confirmDelete() {
    const { cat, moveTo } = del
    setBusy('Excluindo…'); setMsg(null)
    if (moveTo) {
      const { error } = await supabase.from('products').update({ shop_category_id: moveTo }).eq('shop_category_id', cat.id)
      if (error) { setBusy(null); return setMsg({ type: 'error', text: 'Não foi possível mudar os produtos de categoria. Nada foi excluído.' }) }
    }
    try { if (cat.image_path) await clearCategoryImage(cat.id, cat.image_path) } catch { /* segue */ }
    setDel(null)
    await act(() => supabase.from('shop_categories').delete().eq('id', cat.id), `Categoria "${cat.name}" excluída.${moveTo ? ' Os produtos foram para a categoria escolhida.' : ''}`, 'Excluindo…')
  }

  // marcar/desmarcar um produto nesta categoria (o produto só fica em UMA categoria)
  async function toggleProduct(p, catId) {
    const to = p.shop_category_id === catId ? null : catId
    setProds((all) => all.map((x) => (x.id === p.id ? { ...x, shop_category_id: to } : x)))
    const { error } = await supabase.from('products').update({ shop_category_id: to }).eq('id', p.id)
    if (error) { setMsg({ type: 'error', text: 'Não foi possível mudar a categoria do produto.' }); load() }
    else { load(); onChanged?.() }
  }
  const catName = (id) => list?.find((c) => c.id === id)?.name
  const noCat = prods.filter((p) => !p.shop_category_id).length
  // função comum (não componente): assim o campo de busca não perde o foco a cada letra
  const renderPicker = (cat) => {
    const shown = prods.filter((p) => !q.trim() || p.name.toLowerCase().includes(q.trim().toLowerCase()))
    return (
      <div className="lv2-catprods" style={{ gridColumn: '1 / -1' }}>
        <div className="lv2-catprods-head">
          <strong>Quais produtos ficam em “{cat.name}”?</strong>
          <span className="muted small">Marque os produtos. Cada produto fica em uma categoria só: marcar aqui tira ele da outra.</span>
          {prods.length > 6 && <input placeholder="Buscar produto…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Buscar produto" />}
        </div>
        {!prods.length ? <p className="muted small">Você ainda não tem produtos no Estoque.</p> : (
          <ul>
            {shown.map((p) => {
              const on = p.shop_category_id === cat.id
              const other = !on && p.shop_category_id ? catName(p.shop_category_id) : null
              return (
                <li key={p.id}>
                  <label className={on ? 'on' : ''}>
                    <input type="checkbox" checked={on} onChange={() => toggleProduct(p, cat.id)} />
                    <span className="lv2-catprods-img">{p.shop_published && p.image_path ? <img src={PUBLIC_BASE + p.image_path} alt="" loading="lazy" /> : '👕'}</span>
                    <span className="lv2-catprods-name">{p.name}
                      <small>{other ? `hoje em ${other}` : !p.shop_category_id ? 'sem categoria' : 'nesta categoria'}{p.shop_published ? '' : ' · ainda não está na loja'}</small>
                    </span>
                  </label>
                </li>
              )
            })}
            {!shown.length && <li className="muted small">Nenhum produto com esse nome.</li>}
          </ul>
        )}
        <button type="button" className="btn btn-primary btn-sm" style={{ alignSelf: 'flex-start' }} onClick={() => { setPick(null); setQ('') }}>Pronto</button>
      </div>
    )
  }

  const oldFactory = (list || []).filter((c) => factoryShapeFor(c.slug) && c.image_path && !isFactoryImage(c.image_path))
  async function refreshImages() {
    setBusy('Atualizando imagens…'); setMsg(null)
    const n = await refreshFactoryImages(storeId, oldFactory, setBusy)
    setBusy(null); setMsg({ type: 'ok', text: `${n} imagem(ns) atualizada(s).` }); done()
  }
  async function factoryImage(c) {
    setBusy('Colocando a imagem padrão…'); setMsg(null)
    try { await useFactoryImage(storeId, c); setMsg({ type: 'ok', text: `“${c.name}” voltou para a imagem padrão.` }) } catch (ex) { setMsg({ type: 'error', text: ex.message }) }
    setBusy(null); done()
  }

  const missingDefaults = list ? FASHION_CATEGORIES.filter((d) => !list.some((c) => c.slug === d.slug)).length : 0
  return (
    <div className="stack">
      <div className="lv2-tip">Organize seus produtos em categorias para facilitar a navegação dos clientes. Por exemplo: <b>Camisetas</b>, <b>Calças</b> e <b>Acessórios</b>. Seus clientes poderão acessar cada categoria e encontrar os produtos com mais facilidade. Depois, na etapa <b>Produtos</b>, abra “Detalhes e fotos” de cada produto para escolher a categoria.</div>
      {msg && <p className={'alert alert-' + msg.type} role="status">{msg.text}</p>}
      {busy && <p className="alert alert-warn" role="status">{busy}</p>}
      {list && missingDefaults > 0 && (
        <div className="lv2-item compact">
          <div className="lv2-itembar"><strong>Categorias prontas para loja de roupas</strong></div>
          <span className="muted small">Camisetas, Bonés, Tênis e Calçados, Calças e Bermudas, Blusas e Jaquetas e Acessórios — já com imagem. Use para recolocar alguma que você excluiu.</span>
          <button type="button" className="btn btn-primary btn-sm" style={{ alignSelf: 'flex-start' }} disabled={!!busy} onClick={addDefaults}>
            {!list.length ? '＋ Usar categorias prontas' : missingDefaults === 1 ? '＋ Adicionar a que falta' : `＋ Adicionar as ${missingDefaults} que faltam`}
          </button>
        </div>
      )}
      {list && list.length > 0 && noCat > 0 && (
        <p className="lv2-warn">{noCat === 1 ? '1 produto está' : `${noCat} produtos estão`} sem categoria. Em cada categoria abaixo, clique em <b>Escolher produtos</b> e marque os que ficam nela.</p>
      )}
      {oldFactory.length > 0 && (
        <div className="lv2-item compact">
          <div className="lv2-itembar"><strong>Imagens novas para as categorias de fábrica</strong></div>
          <span className="muted small">Redesenhamos as ilustrações padrão. Isto troca a imagem de: <b>{oldFactory.map((c) => c.name).join(', ')}</b>. Se alguma delas tem uma foto que você mesmo enviou, troque só as outras, uma a uma, pelo link “Usar imagem padrão”.</span>
          <button type="button" className="btn btn-primary btn-sm" style={{ alignSelf: 'flex-start' }} disabled={!!busy} onClick={refreshImages}>Atualizar as {oldFactory.length} imagens</button>
        </div>
      )}
      <form className="card inline" onSubmit={add}>
        <input aria-label="Nova categoria" placeholder="Nova categoria (ex.: Camisetas)" maxLength={60} value={name} onChange={(e) => setName(e.target.value)} />
        <button className="btn btn-primary" disabled={!!busy || !name.trim()}>Adicionar</button>
      </form>
      {!list ? <p className="muted">Carregando…</p> : !list.length ? (
        <Empty icon="🗂" title="Nenhuma categoria ainda" text="Use as categorias prontas acima ou crie as suas." />
      ) : (
        <div className="lv2-cat-list">
          {list.map((c, i) => (
            <div key={c.id} className={'lv2-cat-row' + (c.active ? '' : ' off')}>
              <label className="lv2-cat-img" title="Trocar a imagem">
                {c.image_path ? <img src={PUBLIC_BASE + c.image_path} alt="" /> : <span>🖼</span>}
                <input type="file" accept={ACCEPT} hidden disabled={!!busy} onChange={(e) => pickImage(c, e)} />
              </label>
              <div className="lv2-cat-main">
                {edit?.id === c.id ? (
                  <form className="inline" onSubmit={rename}>
                    <input aria-label="Nome" maxLength={60} value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} autoFocus />
                    <button className="btn btn-primary btn-sm" disabled={!!busy}>Salvar</button>
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => setEdit(null)}>Cancelar</button>
                  </form>
                ) : <strong>{c.name}</strong>}
                <span className="muted small">{counts[c.id] ? `${counts[c.id]} produto(s)` : 'sem produtos ainda'} · {c.active ? 'aparece na loja' : 'escondida da loja'}</span>
                <button type="button" className="btn btn-ghost btn-sm lv2-catprods-btn" disabled={!!busy} aria-expanded={pick === c.id}
                  onClick={() => { setPick(pick === c.id ? null : c.id); setQ('') }}>📦 Escolher produtos{counts[c.id] ? ` (${counts[c.id]})` : ''}</button>
                <div className="lv2-cat-links">
                  <label className="link" style={{ cursor: 'pointer' }}>{c.image_path ? 'Substituir imagem' : 'Pôr imagem'}<input type="file" accept={ACCEPT} hidden disabled={!!busy} onChange={(e) => pickImage(c, e)} /></label>
                  {c.image_path && <button className="link" disabled={!!busy} onClick={() => dropImage(c)}>Remover imagem</button>}
                  {factoryShapeFor(c.slug) && !isFactoryImage(c.image_path) && <button className="link" disabled={!!busy} onClick={() => factoryImage(c)}>Usar imagem padrão</button>}
                  <button className="link" disabled={!!busy} onClick={() => setEdit({ id: c.id, name: c.name })}>Renomear</button>
                  <button className="link" disabled={!!busy} onClick={() => act(() => supabase.from('shop_categories').update({ active: !c.active }).eq('id', c.id))}>{c.active ? 'Esconder' : 'Mostrar'}</button>
                </div>
              </div>
              <div className="lv2-cat-acts">
                <button type="button" className="lv2-icbtn" aria-label="Subir" disabled={!!busy || i === 0} onClick={() => move(i, -1)}>↑</button>
                <button type="button" className="lv2-icbtn" aria-label="Descer" disabled={!!busy || i === list.length - 1} onClick={() => move(i, 1)}>↓</button>
                <button type="button" className="lv2-icbtn danger" aria-label={`Excluir ${c.name}`} disabled={!!busy} onClick={() => setDel({ cat: c, count: counts[c.id] || 0, moveTo: '' })}>✕</button>
              </div>
              {pick === c.id && renderPicker(c)}
              {del?.cat.id === c.id && (
                <div className="lv2-catdel" style={{ gridColumn: '1 / -1' }}>
                  <strong>Excluir “{c.name}”?</strong>
                  {del.count > 0 ? (
                    <>
                      <span>Ela tem {del.count} produto(s). Os produtos <b>não serão apagados</b>. Para onde eles vão?</span>
                      <select value={del.moveTo} onChange={(e) => setDel({ ...del, moveTo: e.target.value })}>
                        <option value="">Ficar sem categoria</option>
                        {list.filter((x) => x.id !== c.id).map((x) => <option key={x.id} value={x.id}>Mover para: {x.name}</option>)}
                      </select>
                    </>
                  ) : <span>Ela não tem produtos. Ela some da loja depois que você publicar.</span>}
                  <div className="inline">
                    <button type="button" className="btn btn-danger btn-sm" disabled={!!busy} onClick={confirmDelete}>Excluir categoria</button>
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => setDel(null)}>Cancelar</button>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}



// ------------------------------------------------------------------ E-mails da newsletter (rodapé da loja)
// Quem se cadastrou em "Faça parte da loja". O lojista copia a lista, baixa em planilha (CSV) ou apaga um e-mail.
function Newsletter({ storeId }) {
  const [rows, setRows] = useState(null)
  const [msg, setMsg] = useState(null)
  const load = useCallback(async () => {
    const { data, error } = await supabase.from('shop_newsletter').select('id, email, created_at').eq('store_id', storeId).order('created_at', { ascending: false }).limit(5000)
    if (error) { setMsg({ type: 'error', text: 'Não foi possível carregar os e-mails agora.' }); setRows([]); return }
    setRows(data || [])
  }, [storeId])
  useEffect(() => { if (storeId) load() }, [storeId, load])
  const copyAll = async () => {
    try { await navigator.clipboard.writeText(rows.map((r) => r.email).join('\n')); setMsg({ type: 'ok', text: `${rows.length} e-mail(s) copiados.` }) }
    catch { setMsg({ type: 'error', text: 'Não foi possível copiar. Use "Baixar planilha".' }) }
  }
  const download = () => {
    const csv = 'email;cadastrado_em\n' + rows.map((r) => `${r.email};${new Date(r.created_at).toLocaleString('pt-BR')}`).join('\n')
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' }))
    a.download = 'emails-da-loja.csv'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000)
  }
  const remove = async (r) => {
    if (!window.confirm(`Apagar ${r.email} da lista?`)) return
    const { error } = await supabase.from('shop_newsletter').delete().eq('id', r.id)
    if (error) return setMsg({ type: 'error', text: 'Não foi possível apagar agora.' })
    setRows((x) => x.filter((y) => y.id !== r.id))
  }
  return (
    <section className="card stack" style={{ gap: 14 }} data-testid="newsletter-list">
      <div className="row-between" style={{ gap: 12, flexWrap: 'wrap' }}>
        <div>
          <h2 style={{ margin: 0 }}>E-mails cadastrados</h2>
          <p className="muted small" style={{ margin: '4px 0 0' }}>Clientes que se cadastraram em “Faça parte da loja”, no rodapé. Use para avisar de promoções e novidades.</p>
        </div>
        {rows?.length > 0 && (
          <div className="inline" style={{ gap: 8 }}>
            <button type="button" className="btn btn-ghost btn-sm" onClick={copyAll}>Copiar todos</button>
            <button type="button" className="btn btn-primary btn-sm" onClick={download}>Baixar planilha</button>
          </div>
        )}
      </div>
      {msg && <div className={'notice ' + (msg.type === 'error' ? 'notice-error' : 'notice-ok')} role="status">{msg.text}</div>}
      {rows === null ? <p className="muted">Carregando…</p>
        : rows.length === 0 ? <p className="muted">Ninguém se cadastrou ainda. O campo aparece no rodapé da loja, no bloco “Faça parte da loja”.</p>
        : (
          <ul className="stack" style={{ gap: 6, listStyle: 'none', margin: 0, padding: 0 }}>
            {rows.map((r) => (
              <li key={r.id} className="row-between" style={{ gap: 12, padding: '8px 0', borderBottom: '1px solid var(--line, #eee)' }}>
                <span><b>{r.email}</b> <span className="muted small">· {new Date(r.created_at).toLocaleDateString('pt-BR')}</span></span>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => remove(r)} aria-label={`Apagar ${r.email}`}>✕</button>
              </li>
            ))}
          </ul>
        )}
      <p className="muted small">{rows?.length ? `${rows.length} e-mail(s) no total.` : ''}</p>
    </section>
  )
}
