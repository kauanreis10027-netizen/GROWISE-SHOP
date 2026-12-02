import { useCallback, useEffect, useMemo, useState } from 'react'
import { supabase } from './supabase'
import { brl } from './format'
import { ACCEPT, ImageError, mb, prepareImage, uploadImage } from './image'
import { fieldsFor, useSegment, words } from './segment'
import CustomFields, { mergeCustom, validateCustom } from './CustomFields.jsx'
import { EntryHistory, PaymentFields, StockEntryForm, entryError, payArgs, unitCost, useSuppliers } from './StockEntry.jsx'
import { todayISO } from './format'
import { AdjustStockModal, StockHistoryModal, stockErrorText } from './AjusteEstoque.jsx'

const num = (v) => parseFloat(String(v).replace(',', '.')) || 0

const VIEW_KEY = 'gw-estoque-view'
const readView = () => { try { return localStorage.getItem(VIEW_KEY) === 'tabela' ? 'tabela' : 'cartoes' } catch { return 'cartoes' } }
const norm = (t) => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim()
const sizeOrder = ['PP', 'P', 'M', 'G', 'GG', 'XG', 'XGG', 'G1', 'G2', 'G3', 'EG', 'EGG']
const bySize = (a, b) => { const i = sizeOrder.indexOf(a.toUpperCase()), j = sizeOrder.indexOf(b.toUpperCase()); if (i >= 0 || j >= 0) return (i < 0 ? 99 : i) - (j < 0 ? 99 : j); const x = parseFloat(a), y = parseFloat(b); return !isNaN(x) && !isNaN(y) ? x - y : a.localeCompare(b, 'pt-BR') }

export default function Estoque({ storeId }) {
  const w = words(useSegment().terms)
  const [products, setProducts] = useState(null)
  const [urls, setUrls] = useState({})
  const [error, setError] = useState(false)
  const [editing, setEditing] = useState(null) // null | 'new' | produto
  const [entry, setEntry] = useState(null)     // null | { id? , product? } entrada de mercadoria
  const [history, setHistory] = useState(false)
  const [toast, setToast] = useState(null)
  const [q, setQ] = useState('')
  const [fSize, setFSize] = useState('')
  const [fColor, setFColor] = useState('')
  const [view, setViewState] = useState(readView)
  const [tick, setTick] = useState(0)
  const setView = (v) => { setViewState(v); try { localStorage.setItem(VIEW_KEY, v) } catch { /* sem armazenamento: só nesta visita */ } }

  const load = useCallback(async () => {
    setError(false)
    const { data, error: e } = await supabase
      .from('products')
      .select('*, product_variants(id, size, color, quantity, reserved_quantity, min_stock, unit_cost)')
      .order('created_at', { ascending: false })
    if (e) return setError(true)
    setProducts(data)
    const paths = data.map((p) => p.image_path).filter(Boolean)
    if (paths.length) {
      const { data: signed } = await supabase.storage.from('store-assets').createSignedUrls(paths, 3600)
      setUrls(Object.fromEntries((signed || []).filter((s) => s.signedUrl).map((s) => [s.path, s.signedUrl])))
    }
  }, [])
  useEffect(() => { load() }, [load])

  const info = (p) => {
    const v = p.product_variants
    const total = v.reduce((s, x) => s + x.quantity, 0)
    return { total, low: v.some((x) => x.quantity <= x.min_stock), out: total === 0 }
  }
  const lowCount = (products || []).filter((p) => info(p).low).length

  // Indicadores: sempre do estoque inteiro (não mudam com a pesquisa/filtros)
  const k = useMemo(() => {
    const r = { registered: 0, available: 0, pieces: 0, invested: 0, potential: 0 }
    for (const p of products || []) {
      r.registered++
      let has = false
      for (const v of p.product_variants) {
        const qn = Math.max(0, Number(v.quantity) || 0)
        if (qn > 0) has = true
        r.pieces += qn; r.invested += qn * unitCost(v, p); r.potential += qn * Number(p.price || 0)
      }
      if (has) r.available++
    }
    return r
  }, [products])

  const sizes = useMemo(() => [...new Set((products || []).flatMap((p) => p.product_variants.map((v) => v.size || '')))].sort((a, b) => (a === '' ? 1 : b === '' ? -1 : bySize(a, b))), [products])
  const colors = useMemo(() => [...new Set((products || []).flatMap((p) => p.product_variants.map((v) => v.color || '')))].sort((a, b) => (a === '' ? 1 : b === '' ? -1 : a.localeCompare(b, 'pt-BR'))), [products])
  const vMatch = (v) => (fSize === '' || (v.size || '') === fSize.slice(1)) && (fColor === '' || (v.color || '') === fColor.slice(1))
  const filtering = fSize !== '' || fColor !== ''
  const shown = (products || []).filter((p) => (!q.trim() || norm(`${p.name} ${p.category || ''} ${p.custom?.barcode || ''}`).includes(norm(q))) && (!filtering || p.product_variants.some(vMatch)))
  const rows = useMemo(() => shown.flatMap((p) => p.product_variants.filter((v) => !filtering || vMatch(v)).map((v) => ({ p, v, cost: unitCost(v, p) })))
    .sort((a, b) => a.p.name.localeCompare(b.p.name, 'pt-BR') || bySize(a.v.size || '', b.v.size || '') || (a.v.color || '').localeCompare(b.v.color || '', 'pt-BR')), [shown, fSize, fColor]) // eslint-disable-line react-hooks/exhaustive-deps
  const rowsQty = rows.reduce((s, r) => s + r.v.quantity, 0), rowsInv = rows.reduce((s, r) => s + r.v.quantity * r.cost, 0)
  const clear = () => { setQ(''); setFSize(''); setFColor('') }
  const done = (msg, type = 'ok') => { setEntry(null); setEditing(null); setToast(msg ? { type, text: msg } : null); setTick((t) => t + 1); load() }

  return (
    <>
      <div className="row-between">
        <h1 className="h1">{w.stock}</h1>
        <div className="inline est-actions">
          <button className="btn btn-ghost" onClick={() => setHistory(true)}><span className="lg-only">Histórico de entradas</span><span className="sm-only">Histórico</span></button>
          <button className="btn btn-ghost" onClick={() => setEntry({})} disabled={!products?.length}><span className="lg-only">+ Entrada de mercadoria</span><span className="sm-only">+ Entrada</span></button>
          <button className="btn btn-primary" onClick={() => setEditing('new')}>{w.newProduct}</button>
        </div>
      </div>
      {toast && <p className={'alert alert-' + toast.type} role="status">{toast.text}</p>}
      {lowCount > 0 && <p className="alert alert-warn">{lowCount} {lowCount === 1 ? 'produto com estoque baixo' : 'produtos com estoque baixo'}.</p>}
      {error ? (
        <div className="card empty"><p>Não foi possível carregar o estoque.</p><button className="btn btn-primary" onClick={load}>Tentar de novo</button></div>
      ) : products === null ? (
        <p className="muted">Carregando…</p>
      ) : products.length === 0 ? (
        <div className="card empty"><p>{w.noProducts}</p><button className="btn btn-primary" onClick={() => setEditing('new')}>{w.firstProduct}</button></div>
      ) : (
        <>
          <div className="kpis4 est-kpis">
            <div className="card kpi"><span className="muted small">Total de peças</span><div className="value">{k.pieces.toLocaleString('pt-BR')}</div><span className="delta muted">unidades em estoque</span></div>
            <div className="card kpi"><span className="muted small">Produtos disponíveis</span><div className="value">{k.available.toLocaleString('pt-BR')}</div><span className="delta muted">com estoque, de {k.registered} cadastrado{k.registered === 1 ? '' : 's'}</span></div>
            <div className="card kpi"><span className="muted small">Valor investido no estoque</span><div className="value">{brl(k.invested)}</div><span className="delta muted">custo das peças na loja</span></div>
            <div className="card kpi"><span className="muted small">Valor potencial de venda</span><div className="value">{brl(k.potential)}</div><span className="delta muted">pelo preço atual · não é lucro realizado</span></div>
          </div>
          <div className="card est-filters">
            <input type="search" placeholder="Pesquisar por nome ou categoria" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Pesquisar" />
            <select value={fSize} onChange={(e) => setFSize(e.target.value)} aria-label={w.Size}><option value="">{w.allSizes}</option>{sizes.map((s) => <option key={s} value={'=' + s}>{s || 'Único'}</option>)}</select>
            <select value={fColor} onChange={(e) => setFColor(e.target.value)} aria-label={w.Color}><option value="">{w.allColors}</option>{colors.map((c) => <option key={c} value={'=' + c}>{c || `Sem ${w.color}`}</option>)}</select>
            <div className="tabs seg est-view" role="tablist" aria-label="Visualização">
              <button role="tab" aria-selected={view === 'cartoes'} className={'tab' + (view === 'cartoes' ? ' active' : '')} onClick={() => setView('cartoes')}>Cartões</button>
              <button role="tab" aria-selected={view === 'tabela'} className={'tab' + (view === 'tabela' ? ' active' : '')} onClick={() => setView('tabela')}>Tabela</button>
            </div>
          </div>
          {(q.trim() || filtering) && <p className="muted small est-count">{rows.length} variaç{rows.length === 1 ? 'ão' : 'ões'} · {rowsQty} peça(s) · {brl(rowsInv)} investidos <button className="link" onClick={clear}>Limpar filtros</button></p>}
          {shown.length === 0 ? (
            <div className="card empty"><p>Nada encontrado com esses filtros.</p><button className="btn btn-ghost" onClick={clear}>Limpar filtros</button></div>
          ) : view === 'tabela' ? (
            <div className="card table-card"><div className="tscroll"><table className="dt dt-est">
              <thead><tr><th>Produto</th><th>{w.Color}</th><th>{w.Size}</th><th className="r">Qtd</th><th className="r">Custo un.</th><th className="r">Investido</th></tr></thead>
              <tbody>{rows.map(({ p, v, cost }) => (
                <tr key={p.id + v.id} onClick={() => setEditing(p)} className={v.quantity === 0 ? 'dim' : ''}>
                  <td data-label="Produto">{p.name}</td>
                  <td data-label="Cor">{v.color || '—'}</td>
                  <td data-label={w.Size}>{v.size || 'Único'}</td>
                  <td data-label="Qtd" className="r"><span className={'badge ' + (v.quantity === 0 ? 'badge-bad' : v.quantity <= v.min_stock ? 'badge-warn' : 'badge-ok')}>{v.quantity}</span>{v.reserved_quantity > 0 && <div className="muted small">{v.reserved_quantity} reservada(s)</div>}</td>
                  <td data-label="Custo un." className="r">{brl(cost)}</td>
                  <td data-label="Investido" className="r"><strong>{brl(v.quantity * cost)}</strong></td>
                </tr>))}</tbody>
              <tfoot><tr><td colSpan={3}>Total {filtering || q.trim() ? 'filtrado' : ''}</td><td className="r">{rowsQty}</td><td /><td className="r"><strong>{brl(rowsInv)}</strong></td></tr></tfoot>
            </table></div></div>
          ) : (
            <div className="pgrid">
              {shown.map((p) => {
                const i = info(p)
                const fq = filtering ? p.product_variants.filter(vMatch).reduce((s, x) => s + x.quantity, 0) : null
                return (
                  <button key={p.id} className="pcard" onClick={() => setEditing(p)}>
                    <div className="pimg">{urls[p.image_path] ? <img src={urls[p.image_path]} alt="" /> : <span>{p.name.slice(0, 1).toUpperCase()}</span>}</div>
                    <div className="pbody">
                      <strong>{p.name}</strong>
                      <span className="muted small">{p.category || 'Sem categoria'}</span>
                      <div className="row-between">
                        <span>{brl(p.price)}</span>
                        {fq === null
                          ? <span className={'badge ' + (i.out ? 'badge-bad' : i.low ? 'badge-warn' : 'badge-ok')}>{i.out ? 'Sem estoque' : `${i.total} un.`}</span>
                          : <span className={'badge ' + (fq === 0 ? 'badge-bad' : 'badge-ok')}>{fq} no filtro</span>}
                      </div>
                    </div>
                  </button>
                )
              })}
            </div>
          )}
        </>
      )}
      {editing && (
        <ProductForm
          storeId={storeId}
          product={editing === 'new' ? null : editing}
          imageUrl={editing !== 'new' ? urls[editing.image_path] : null}
          onClose={() => { setEditing(null); load() }}   // [1.2] recarrega: um ajuste de estoque pode ter sido feito sem salvar o produto
          onSaved={done}
          onEntry={(p) => { setEditing(null); setEntry({ product: p.id }) }}
        />
      )}
      {entry && <StockEntryForm entryId={entry.id} presetProductId={entry.product} onClose={() => setEntry(null)} onSaved={done} />}
      {history && <EntryHistory tick={tick} onClose={() => setHistory(false)} onOpen={(id) => { setHistory(false); setEntry({ id }) }} />}
    </>
  )
}

function ProductForm({ storeId, product, imageUrl, onClose, onSaved, onEntry }) {
  const seg = useSegment(); const w = words(seg.terms)
  const pdefs = fieldsFor(seg, 'product')   // campos próprios do segmento (roupas: nenhum)
  const [custom, setCustom] = useState(() => ({ ...(product?.custom || {}) }))
  const [f, setF] = useState({
    name: product?.name || '', category: product?.category || '', description: product?.description || '',
    cost: product ? String(product.cost) : '', price: product ? String(product.price) : '',
  })
  const [variants, setVariants] = useState(
    (product?.product_variants || []).map((v) => ({ id: v.id, size: v.size, color: v.color, quantity: String(v.quantity), orig: v.quantity, reserved_quantity: v.reserved_quantity || 0 }))
  )
  const [removed, setRemoved] = useState([])
  const [file, setFile] = useState(null)   // foto já tratada (pronta para enviar)
  const [pic, setPic] = useState({ step: 'idle', pct: 0, preview: null, note: '' })
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState(null)
  const [adjusting, setAdjusting] = useState(null) // [1.2] variante existente em ajuste de estoque
  const [historyOf, setHistoryOf] = useState(null) // [1.2] histórico de movimentações de uma variante
  const [note, setNote] = useState(null)
  // peças de tamanhos/cores NOVOS podem ser lançadas como compra: entrada de estoque + despesa automática [1.2]
  const [buy, setBuy] = useState(true)
  const [buyDate, setBuyDate] = useState(todayISO())
  const [pay, setPay] = useState({ supplier: '', paid: true, paid_at: todayISO(), due_date: '' })
  const known = useSuppliers()
  useEffect(() => () => { if (pic.preview) URL.revokeObjectURL(pic.preview) }, [pic.preview])

  async function pickFile(e) {
    const chosen = e.target.files[0]
    e.target.value = ''
    if (!chosen) return
    setErr(null); setFile(null)
    setPic({ step: 'processing', pct: 0, preview: null, note: 'Preparando a foto…' })
    try {
      const ready = await prepareImage(chosen, { onProgress: (pct) => setPic((p) => ({ ...p, pct })) })
      setFile(ready)
      setPic({ step: 'ready', pct: 100, preview: URL.createObjectURL(ready.blob), note: ready.compressed ? `Foto otimizada: ${mb(ready.original)} → ${mb(ready.blob.size)}` : `Foto pronta (${mb(ready.blob.size)})` })
    } catch (ex) {
      setPic({ step: 'error', pct: 0, preview: null, note: '' })
      setErr(ex instanceof ImageError ? ex.message : 'Não foi possível preparar a foto.')
    }
  }
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }))
  const setV = (i, k) => (e) => setVariants((vs) => vs.map((v, j) => (j === i ? { ...v, [k]: e.target.value } : v)))
  const delV = (i) => {
    if (variants[i].id) setRemoved((r) => [...r, variants[i].id])
    setVariants((vs) => vs.filter((_, j) => j !== i))
  }

  async function save(e) {
    e.preventDefault()
    setBusy(true)
    setErr(null)
    try {
      const cErr = validateCustom(pdefs, custom)
      if (cErr) throw new Error(cErr)
      if (asBuy && !pay.paid && !pay.due_date) throw new Error('Informe o vencimento da compra a prazo.')
      let image_path = product?.image_path || null
      if (file) {
        const path = `${storeId}/products/${crypto.randomUUID()}.${file.ext}`
        setPic((p) => ({ ...p, step: 'uploading', pct: 0, note: 'Enviando a foto…' }))
        await uploadImage(path, file, { onProgress: (pct) => setPic((p) => ({ ...p, pct })) })
        setPic((p) => ({ ...p, step: 'ready', pct: 100, note: 'Foto enviada.' }))
        image_path = path
      }
      const payload = {
        name: f.name.trim(), category: f.category.trim() || null, description: f.description.trim() || null,
        cost: num(f.cost), price: num(f.price), image_path,
      }
      // só grava campos extras quando o segmento tem campos (para roupas a gravação continua idêntica)
      if (pdefs.length) payload.custom = mergeCustom(pdefs, product?.custom, custom)
      let id = product?.id
      if (id) {
        const { error } = await supabase.from('products').update(payload).eq('id', id)
        if (error) throw error
      } else {
        const { data, error } = await supabase.from('products').insert({ ...payload, store_id: storeId }).select('id').single()
        if (error) throw error
        id = data.id
      }
      if (removed.length) {
        const { error } = await supabase.from('product_variants').delete().in('id', removed)
        if (error) throw new Error(stockErrorText(error, 'Não foi possível excluir um dos tamanhos/cores.'))
      }
      const items = []
      for (const v of variants) {
        // [1.2] Tamanho/cor que já existe: grava só tamanho e cor. A quantidade muda apenas por venda,
        // entrada de mercadoria ou "Ajustar estoque" (com motivo, registrado no histórico).
        if (v.id) {
          const { error } = await supabase.from('product_variants').update({ size: v.size.trim(), color: v.color.trim() }).eq('id', v.id)
          if (error) throw error
          continue
        }
        const row = { size: v.size.trim(), color: v.color.trim(), quantity: Math.max(0, parseInt(v.quantity, 10) || 0) }
        // Cor e tamanho são opcionais (produto sem cor, ou sem controle de tamanho = "Único").
        // Antes, uma linha sem cor era descartada sem aviso e o produto ficava "Sem estoque".
        // Só a linha totalmente vazia (sem tamanho, sem cor e sem quantidade) é ignorada.
        if (!row.size && !row.color && row.quantity === 0) continue
        const extra = asBuy ? incOf(v) : 0
        row.quantity -= extra   // as peças compradas entram pela entrada de mercadoria (estoque + despesa juntos)
        if (extra) {
          const { data, error } = await supabase.from('product_variants').insert({ ...row, store_id: storeId, product_id: id }).select('id').single()
          if (error) throw error
          items.push({ variant_id: data.id, quantity: extra, unit_cost: cost })
        } else {
          const { error } = await supabase.from('product_variants').insert({ ...row, store_id: storeId, product_id: id })
          if (error) throw error
        }
      }
      if (items.length) {
        const { error } = await supabase.rpc('create_stock_entry', { p_entry_date: buyDate || todayISO(), p_items: items, p_notes: null, ...payArgs(pay) })
        if (error) return onSaved(`Produto salvo, mas a compra não foi lançada: ${entryError(error)} As peças compradas ainda não estão no estoque; use "+ Entrada de mercadoria".`, 'warn')
        return onSaved(`Produto salvo. Entrada de ${incPieces} peça(s) registrada e despesa de ${brl(incTotal)} lançada no Financeiro.`)
      }
      onSaved()
    } catch (x) {
      setPic((p) => (p.step === 'uploading' ? { ...p, step: 'ready', pct: 0, note: 'A foto ainda não foi enviada. Toque em Salvar para tentar de novo.' } : p))
      setErr(String(x.message || '').includes('barcode') ? 'Este código de barras já está em outro produto.' : String(x.message || '').includes('duplicate') ? `Há ${w.size} e ${w.color} repetidos neste produto.` : x.message || 'Não foi possível salvar.')
    } finally {
      setBusy(false)
    }
  }

  async function remove() {
    if (!window.confirm(`Excluir "${product.name}"? As vendas antigas continuam no histórico.`)) return
    const { error } = await supabase.from('products').delete().eq('id', product.id)
    if (error) setErr(stockErrorText(error, 'Não foi possível excluir.'))
    else onSaved()
  }

  const margin = num(f.price) - num(f.cost)
  const cost = Math.round(num(f.cost) * 100) / 100
  const incOf = (v) => (v.id ? 0 : Math.max(0, parseInt(v.quantity, 10) || 0))   // [1.2] só tamanhos/cores novos entram como compra aqui
  const incPieces = variants.reduce((s, v) => s + incOf(v), 0)
  const incTotal = incPieces * cost
  const canBuy = incPieces > 0 && cost > 0
  const asBuy = buy && canBuy
  const avg = (product?.product_variants || []).some((v) => v.unit_cost != null && Number(v.unit_cost) !== Number(product.cost))
  return (
    <div className="modal-wrap" role="dialog" aria-modal="true">
      <form className="modal modal-lg stack" onSubmit={save}>
        <h2 className="h2">{product ? w.editProduct : w.newProduct}</h2>
        <div className="field"><span>Foto</span>
          <label className={'btn btn-ghost pick-btn' + (busy || pic.step === 'processing' ? ' disabled' : '')}>{pic.preview || imageUrl ? 'Trocar foto' : 'Escolher foto'}<input type="file" accept={ACCEPT} onChange={pickFile} hidden disabled={busy || pic.step === 'processing'} /></label>
          {pic.preview ? <img className="thumb thumb-fit" src={pic.preview} alt="Prévia da foto" /> : imageUrl && !file && <img className="thumb" src={imageUrl} alt="" />}
          {(pic.step === 'processing' || pic.step === 'uploading') && <div className="upbar" role="progressbar" aria-valuenow={pic.pct} aria-valuemin={0} aria-valuemax={100}><i style={{ width: `${pic.pct}%` }} /></div>}
          {pic.note && <span className="muted small" aria-live="polite">{pic.note}{(pic.step === 'processing' || pic.step === 'uploading') ? ` ${pic.pct}%` : ''}</span>}
          {pic.step === 'idle' && <span className="muted small">Da galeria, do computador ou da câmera. Fotos grandes são otimizadas automaticamente.</span>}
        </div>
        <label className="field"><span>Nome</span><input required value={f.name} onChange={set('name')} /></label>
        <label className="field"><span>Categoria</span><input value={f.category} onChange={set('category')} placeholder="Ex.: Camisetas" /></label>
        <label className="field"><span>Descrição (opcional)</span><input value={f.description} onChange={set('description')} /></label>
        <CustomFields defs={pdefs} value={custom} onChange={setCustom} />
        <div className="grid2">
          <label className="field"><span>Custo (R$)</span><input required inputMode="decimal" value={f.cost} onChange={set('cost')} /></label>
          <label className="field"><span>Preço de venda (R$)</span><input required inputMode="decimal" value={f.price} onChange={set('price')} /></label>
        </div>
        {f.cost && f.price && <p className="muted small">Lucro por peça: <strong className={margin >= 0 ? 'pos' : 'neg'}>{brl(margin)}</strong></p>}
        <div className="stack" style={{ gap: 8 }}>
          <strong className="field-title">{w.Sizes}, {w.colors} e quantidade</strong>
          {variants.map((v, i) => (
            <div className="vrow" key={v.id || i}>
              <input placeholder={w.Size} value={v.size} onChange={setV(i, 'size')} />
              <input placeholder={`${w.Color} (opcional)`} value={v.color} onChange={setV(i, 'color')} />
              {v.id
                ? <input aria-label="Quantidade em estoque" title="Use Ajustar para mudar a quantidade" value={v.quantity} readOnly disabled />
                : <input placeholder="Qtd" inputMode="numeric" value={v.quantity} onChange={setV(i, 'quantity')} />}
              <button type="button" className="btn btn-ghost" aria-label="Remover" onClick={() => delV(i)}>×</button>
              {v.id && (
                <div className="inline" style={{ gridColumn: '1 / -1', gap: 6 }}>
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => setAdjusting(v)}>Ajustar estoque</button>
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => setHistoryOf(v)}>Histórico</button>
                  {v.reserved_quantity > 0 && <span className="muted small">{v.reserved_quantity} reservada(s) · {Number(v.quantity) - v.reserved_quantity} disponível(is)</span>}
                </div>
              )}
            </div>
          ))}
          {product && variants.some((v) => v.id) && <span className="muted small">A quantidade de um {w.size}/{w.color} já cadastrado muda por venda, por entrada de mercadoria ou por "Ajustar estoque", que pede o motivo e fica no histórico.</span>}
          {note && <p className="alert alert-ok small" role="status">{note}</p>}
          <button type="button" className="btn btn-ghost" onClick={() => setVariants((vs) => [...vs, { size: '', color: '', quantity: '0' }])}>+ Adicionar {w.size} e {w.color}</button>
          {product && onEntry && <button type="button" className="btn btn-ghost" onClick={() => onEntry(product)}>Registrar entrada com custo por {w.size}/{w.color}</button>}
          {avg && <span className="muted small">Este produto já tem custo médio por {w.size}/{w.color} (veja na Tabela do Estoque). O custo acima vale para novas peças.</span>}
        </div>
        {canBuy && (
          <div className={'card buy-box stack' + (buy ? ' on' : '')}>
            <label className="field-check"><input type="checkbox" checked={buy} onChange={(e) => setBuy(e.target.checked)} /> <span><strong>Lançar como compra de mercadoria</strong> · {incPieces} peça(s) × {brl(cost)} = <strong>{brl(incTotal)}</strong></span></label>
            {buy ? <>
              <span className="muted small">A despesa entra automaticamente em Financeiro › Despesas ("Compra de mercadoria") e não desconta do lucro: o custo entra quando a peça é vendida.</span>
              <label className="field"><span>Data da compra</span><input type="date" value={buyDate} onChange={(e) => setBuyDate(e.target.value)} /></label>
              <PaymentFields pay={pay} setPay={setPay} known={known} idp="gw-sup-p" />
            </> : <span className="muted small">As peças entram no estoque sem lançamento financeiro. Use para estoque que você já tinha ou para corrigir a contagem.</span>}
          </div>
        )}
        {err && <p className="alert alert-error" role="alert">{err}</p>}
        <div className="row-between">
          {product ? <button type="button" className="btn btn-danger" onClick={remove}>Excluir</button> : <span />}
          <div className="inline">
            <button type="button" className="btn btn-ghost" onClick={onClose}>Cancelar</button>
            <button className="btn btn-primary" disabled={busy || pic.step === 'processing'}>{busy ? (pic.step === 'uploading' ? 'Enviando foto…' : 'Salvando…') : pic.step === 'processing' ? 'Preparando foto…' : 'Salvar'}</button>
          </div>
        </div>
      </form>
      {adjusting && (
        <AdjustStockModal productName={product?.name || f.name} variant={{ ...adjusting, quantity: Number(adjusting.orig) }}
          onClose={() => setAdjusting(null)}
          onDone={(msg) => {
            // atualiza a linha com o número salvo no banco, sem fechar o produto (outras edições continuam na tela)
            supabase.from('product_variants').select('quantity, reserved_quantity').eq('id', adjusting.id).single().then(({ data }) => {
              if (data) setVariants((vs) => vs.map((x) => (x.id === adjusting.id ? { ...x, quantity: String(data.quantity), orig: data.quantity, reserved_quantity: data.reserved_quantity || 0 } : x)))
              setAdjusting(null); setNote(msg)
            })
          }} />
      )}
      {historyOf && <StockHistoryModal productName={product?.name || f.name} variant={historyOf} onClose={() => setHistoryOf(null)} />}
    </div>
  )
}
