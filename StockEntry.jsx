// Entrada de mercadoria: aumenta o estoque e lança a compra em Despesas (categoria "Compra de mercadoria") automaticamente.
// Tudo acontece numa única função do banco (create/update/cancel_stock_entry): estoque, custo médio e despesa juntos, sem duplicar.
import { useEffect, useMemo, useState } from 'react'
import { supabase } from './supabase'
import { brl, fmtDate, todayISO } from './format'
import { useSegment, words } from './segment'

const num = (v) => parseFloat(String(v).replace(',', '.')) || 0
const int = (v) => Math.max(0, parseInt(v, 10) || 0)
export const varLabel = (v) => [v.size || 'Único', v.color].filter(Boolean).join(' · ')
export const unitCost = (v, p) => Number(v.unit_cost ?? p?.cost ?? 0)

const ERRORS = {
  entry_stock_used: 'Parte destas peças já foi vendida ou baixada. Não dá para reduzir ou cancelar abaixo do que ainda está no estoque.',
  variant_not_found: 'Um dos tamanhos/cores não existe mais. Atualize a página e tente de novo.',
  invalid_item: 'Confira as quantidades (maiores que zero) e os custos.',
  empty_entry: 'Adicione pelo menos um item com quantidade.',
  entry_cancelled: 'Esta entrada já foi cancelada.',
  entry_not_found: 'Entrada não encontrada.',
  stock_entry_below_reserved: 'Esta alteração deixaria o estoque abaixo do que está reservado para pedidos online.',
}
export const entryError = (e) => {
  // [1.2] trava ocupada: outra venda/entrada mexendo no mesmo item neste instante
  if (e?.code === '55P03' || /lock timeout|could not obtain lock/i.test(String(e?.message || ''))) return 'Um dos itens está sendo usado por outra operação agora. Tente de novo em alguns segundos.'
  const m = String(e?.message || e || '')
  const k = Object.keys(ERRORS).find((x) => m.includes(x))
  return k ? ERRORS[k] : 'Não foi possível salvar a entrada.'
}

// fornecedores já usados na loja (mesma lista do Financeiro, para não criar grafias diferentes)
export function useSuppliers() {
  const [known, setKnown] = useState([])
  useEffect(() => {
    let off = false
    Promise.resolve(supabase.from('finance_entries').select('supplier').not('supplier', 'is', null).order('created_at', { ascending: false }).limit(1000)).then(({ data }) => {
      if (off) return
      const seen = new Map(); (data || []).forEach((r) => { const s = String(r.supplier || '').trim(); if (s && !seen.has(s.toLowerCase())) seen.set(s.toLowerCase(), s) })
      setKnown([...seen.values()].sort((a, b) => a.localeCompare(b, 'pt-BR')))
    }).catch(() => {})
    return () => { off = true }
  }, [])
  return known
}

// Bloco "pagamento da compra", usado aqui e no cadastro de produto
export function PaymentFields({ pay, setPay, known, idp = 'gw-sup-e' }) {
  const set = (k) => (e) => setPay((x) => ({ ...x, [k]: e.target.value }))
  return (
    <>
      <label className="field"><span>Fornecedor (opcional)</span><input list={idp} value={pay.supplier} onChange={set('supplier')} maxLength={120} placeholder="Ex.: Malharia Silva" autoComplete="off" /></label>
      <datalist id={idp}>{known.map((s) => <option key={s} value={s} />)}</datalist>
      <div className="grid2">
        <label className="field"><span>Pagamento</span><select value={pay.paid ? 'paid' : 'pending'} onChange={(e) => setPay((x) => ({ ...x, paid: e.target.value === 'paid' }))}>
          <option value="paid">Pago</option><option value="pending">A prazo (ainda não pago)</option></select></label>
        {pay.paid
          ? <label className="field"><span>Data do pagamento</span><input type="date" value={pay.paid_at} onChange={set('paid_at')} /></label>
          : <label className="field"><span>Vencimento</span><input type="date" value={pay.due_date} onChange={set('due_date')} /></label>}
      </div>
    </>
  )
}
export const payArgs = (pay) => ({
  p_supplier: pay.supplier.trim().replace(/\s+/g, ' ').slice(0, 120) || null,
  p_paid: !!pay.paid, p_paid_at: pay.paid ? pay.paid_at || null : null, p_due_date: pay.paid ? null : pay.due_date || null,
})

export function StockEntryForm({ entryId, presetProductId, onClose, onSaved }) {
  const w = words(useSegment().terms)
  const known = useSuppliers()
  const [products, setProducts] = useState(null)
  const [entry, setEntry] = useState(null)       // entrada existente (edição)
  const [fin, setFin] = useState(null)           // despesa vinculada
  const [date, setDate] = useState(todayISO())
  const [notes, setNotes] = useState('')
  const [pay, setPay] = useState({ supplier: '', paid: true, paid_at: todayISO(), due_date: '' })
  const [items, setItems] = useState([])
  const [orphans, setOrphans] = useState([])     // itens cujo tamanho/cor foi excluído
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState(null)
  const [loadErr, setLoadErr] = useState(false)

  useEffect(() => {
    let off = false
    ;(async () => {
      const pr = await supabase.from('products').select('id, name, cost, product_variants(id, size, color, quantity, unit_cost)').order('name')
      if (off) return
      if (pr.error) return setLoadErr(true)
      const list = (pr.data || []).filter((p) => (p.product_variants || []).length)
      setProducts(list)
      if (!entryId) {
        const p = list.find((x) => x.id === presetProductId) || null
        setItems([{ product_id: p?.id || '', variant_id: p?.product_variants?.[0]?.id || '', quantity: '', unit_cost: p ? String(unitCost(p.product_variants[0], p)) : '' }])
        return
      }
      const [e, it, fe] = await Promise.all([
        supabase.from('stock_entries').select('*').eq('id', entryId).single(),
        supabase.from('stock_entry_items').select('*').eq('entry_id', entryId),
        supabase.from('finance_entries').select('id, status, paid_at, due_date, voided_at').eq('stock_entry_id', entryId).is('voided_at', null),
      ])
      if (off) return
      if (e.error || !e.data) return setLoadErr(true)
      const f = (fe.data || [])[0] || null
      setEntry(e.data); setFin(f); setDate(e.data.entry_date); setNotes(e.data.notes || '')
      setPay({ supplier: e.data.supplier || '', paid: f ? f.status === 'paid' : true, paid_at: f?.paid_at || e.data.entry_date, due_date: f?.due_date || '' })
      const rows = it.data || []
      setOrphans(rows.filter((r) => !r.variant_id))
      setItems(rows.filter((r) => r.variant_id).map((r) => ({ product_id: r.product_id || list.find((p) => p.product_variants.some((v) => v.id === r.variant_id))?.id || '', variant_id: r.variant_id, quantity: String(r.quantity), unit_cost: String(r.unit_cost) })))
    })()
    return () => { off = true }
  }, [entryId, presetProductId])

  const byId = useMemo(() => new Map((products || []).map((p) => [p.id, p])), [products])
  const setItem = (i, patch) => setItems((xs) => xs.map((x, j) => (j === i ? { ...x, ...patch } : x)))
  function pickProduct(i, pid) {
    const p = byId.get(pid); const v = p?.product_variants?.[0]
    setItem(i, { product_id: pid, variant_id: v?.id || '', unit_cost: v ? String(unitCost(v, p)) : '' })
  }
  function pickVariant(i, vid) {
    const p = byId.get(items[i].product_id); const v = p?.product_variants.find((x) => x.id === vid)
    setItem(i, { variant_id: vid, ...(v ? { unit_cost: String(unitCost(v, p)) } : {}) })
  }
  const valid = items.filter((x) => x.variant_id && int(x.quantity) > 0)
  const total = valid.reduce((s, x) => s + int(x.quantity) * num(x.unit_cost), 0)
  const pieces = valid.reduce((s, x) => s + int(x.quantity), 0)
  const cancelled = entry?.status === 'cancelled'
  const locked = cancelled || orphans.length > 0

  async function save(ev) {
    ev.preventDefault(); setErr(null)
    if (!date) return setErr('Informe a data da entrada.')
    if (!valid.length) return setErr('Adicione pelo menos um item com quantidade.')
    if (items.some((x) => x.variant_id && int(x.quantity) > 0 && num(x.unit_cost) < 0)) return setErr('O custo não pode ser negativo.')
    const seen = new Set()
    for (const x of valid) { if (seen.has(x.variant_id)) return setErr(`O mesmo ${w.size} e ${w.color} aparece duas vezes. Junte as quantidades numa linha só.`); seen.add(x.variant_id) }
    if (!pay.paid && !pay.due_date) return setErr('Informe o vencimento da compra a prazo.')
    setBusy(true)
    const p_items = valid.map((x) => ({ variant_id: x.variant_id, quantity: int(x.quantity), unit_cost: Math.round(num(x.unit_cost) * 100) / 100 }))
    const args = { p_entry_date: date, p_items, p_notes: notes.trim() || null, ...payArgs(pay) }
    const { error } = entry ? await supabase.rpc('update_stock_entry', { p_id: entry.id, ...args }) : await supabase.rpc('create_stock_entry', args)
    setBusy(false)
    if (error) setErr(entryError(error)); else onSaved(entry ? 'Entrada atualizada. A despesa vinculada foi ajustada.' : total > 0 ? `Entrada registrada: ${pieces} peça(s). Despesa de ${brl(total)} lançada no Financeiro.` : `Entrada registrada: ${pieces} peça(s).`)
  }
  async function cancelEntry() {
    if (!window.confirm('Cancelar esta entrada? As peças saem do estoque e a despesa vinculada é estornada.')) return
    setBusy(true); setErr(null)
    const { error } = await supabase.rpc('cancel_stock_entry', { p_id: entry.id })
    setBusy(false)
    if (error) setErr(entryError(error)); else onSaved('Entrada cancelada. A despesa vinculada foi estornada.')
  }

  return (
    <div className="modal-wrap" role="dialog" aria-modal="true" aria-label="Entrada de mercadoria">
      <form className="modal modal-lg stack se-modal" onSubmit={save}>
        <div className="row-between"><h2 className="h2">{entry ? 'Entrada de mercadoria' : 'Nova entrada de mercadoria'}</h2>
          {entry && <span className={'badge ' + (cancelled ? 'badge-bad' : 'badge-ok')}>{cancelled ? 'Cancelada' : 'Ativa'}</span>}</div>
        {loadErr ? <p className="alert alert-error">Não foi possível carregar a entrada.</p> : products === null || (entryId && !entry) ? <p className="muted">Carregando…</p> : (
          <>
            {!entry && products.length === 0 && <p className="alert alert-warn">Cadastre o produto com seus {w.sizes} e {w.colors} antes de dar entrada.</p>}
            {entry && <p className="muted small">Registrada em {fmtDate(entry.entry_date)}{entry.supplier ? ` · ${entry.supplier}` : ''} · {entry.pieces} peça(s) · {brl(entry.total)}{fin ? ` · despesa ${fin.status === 'paid' ? 'paga' : 'pendente'}` : cancelled ? ' · despesa estornada' : ''}</p>}
            {orphans.length > 0 && !cancelled && <p className="alert alert-warn small">{w.oneSize} {w.size}/{w.color} desta entrada foi excluído do produto ({orphans.map((o) => `${o.product_name} ${varLabel(o)}`).join(', ')}). Esta entrada não pode mais ser editada; se precisar, cancele-a.</p>}
            <fieldset className="stack se-items" disabled={locked || busy}>
              <div className="se-row se-head muted small"><span>Produto</span><span>{w.Size} · {w.color}</span><span>Qtd</span><span>Custo un. (R$)</span><span /></div>
              {items.map((x, i) => {
                const p = byId.get(x.product_id)
                return (
                  <div className="se-row" key={i}>
                    <select aria-label="Produto" value={x.product_id} onChange={(e) => pickProduct(i, e.target.value)}><option value="">Escolha…</option>{products.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}</select>
                    <select aria-label={`${w.Size} e ${w.color}`} value={x.variant_id} onChange={(e) => pickVariant(i, e.target.value)} disabled={!p}>{(p?.product_variants || []).map((v) => <option key={v.id} value={v.id}>{varLabel(v)} · {v.quantity} un.</option>)}</select>
                    <input aria-label="Quantidade" inputMode="numeric" placeholder="Qtd" value={x.quantity} onChange={(e) => setItem(i, { quantity: e.target.value })} />
                    <input aria-label="Custo unitário" inputMode="decimal" placeholder="0,00" value={x.unit_cost} onChange={(e) => setItem(i, { unit_cost: e.target.value })} />
                    <button type="button" className="btn btn-ghost" aria-label="Remover item" onClick={() => setItems((xs) => xs.filter((_, j) => j !== i))}>×</button>
                  </div>
                )
              })}
              <button type="button" className="btn btn-ghost" onClick={() => setItems((xs) => [...xs, { product_id: '', variant_id: '', quantity: '', unit_cost: '' }])}>+ Adicionar item</button>
              <span className="muted small">{w.Size} ou {w.color} novo? Cadastre primeiro no produto (Estoque › produto › Adicionar {w.size} e {w.color}).</span>
            </fieldset>
            <div className="se-total"><span>{pieces} peça(s)</span><strong>Total da compra: {brl(total)}</strong></div>
            <fieldset className="stack" disabled={locked || busy}>
              <label className="field"><span>Data da entrada</span><input type="date" required value={date} onChange={(e) => setDate(e.target.value)} /></label>
              <PaymentFields pay={pay} setPay={setPay} known={known} />
              <label className="field"><span>Observações (opcional)</span><input value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={500} placeholder="Ex.: nota fiscal 1234" /></label>
            </fieldset>
            {!cancelled && <p className="muted small">{total > 0 ? 'A compra é lançada automaticamente em Financeiro › Despesas, na categoria "Compra de mercadoria" (aparece em Compras de estoque). Ela não desconta do lucro: o custo de cada peça entra no lucro quando ela é vendida.' : 'Com custo zero, as peças entram no estoque sem lançamento financeiro.'}</p>}
          </>
        )}
        {err && <p className="alert alert-error" role="alert">{err}</p>}
        <div className="row-between">
          {entry && !cancelled ? <button type="button" className="btn btn-danger" disabled={busy} onClick={cancelEntry}>Cancelar entrada</button> : <span />}
          <div className="inline">
            <button type="button" className="btn btn-ghost" onClick={onClose}>{locked ? 'Fechar' : 'Voltar'}</button>
            {!locked && !loadErr && <button className="btn btn-primary" disabled={busy || products === null}>{busy ? 'Salvando…' : entry ? 'Salvar alterações' : 'Registrar entrada'}</button>}
          </div>
        </div>
      </form>
    </div>
  )
}

export function EntryHistory({ onOpen, onClose, tick }) {
  const [rows, setRows] = useState(null)
  const [err, setErr] = useState(false)
  useEffect(() => {
    let off = false
    Promise.resolve(supabase.from('stock_entries').select('*, stock_entry_items(product_name, quantity)').order('entry_date', { ascending: false }).order('created_at', { ascending: false }).limit(200))
      .then(({ data, error }) => { if (!off) { if (error) setErr(true); else setRows(data || []) } }).catch(() => !off && setErr(true))
    return () => { off = true }
  }, [tick])
  return (
    <div className="modal-wrap" role="dialog" aria-modal="true" aria-label="Histórico de entradas">
      <div className="modal modal-lg stack">
        <h2 className="h2">Histórico de entradas</h2>
        <p className="muted small">Cada entrada tem uma despesa vinculada em Financeiro (categoria "Compra de mercadoria"). Toque para ver, editar ou cancelar.</p>
        {err ? <p className="alert alert-error">Não foi possível carregar as entradas.</p> : rows === null ? <p className="muted">Carregando…</p> : rows.length === 0 ? <p className="muted">Nenhuma entrada registrada ainda.</p> : (
          <ul className="mv se-hist">{rows.map((r) => {
            const names = [...new Set((r.stock_entry_items || []).map((i) => i.product_name))]
            return (
              <li key={r.id}><button className="se-hrow" onClick={() => onOpen(r.id)}>
                <span><strong>{names.slice(0, 2).join(', ')}{names.length > 2 ? ` +${names.length - 2}` : ''}</strong><span className="muted small">{fmtDate(r.entry_date)} · {r.pieces} peça(s){r.supplier ? ` · ${r.supplier}` : ''}</span></span>
                <span className="se-hval"><strong className={r.status === 'cancelled' ? 'muted' : ''}>{brl(r.total)}</strong>{r.status === 'cancelled' && <span className="badge badge-bad">Cancelada</span>}</span>
              </button></li>
            )
          })}</ul>
        )}
        <div className="inline end"><button className="btn btn-ghost" onClick={onClose}>Fechar</button></div>
      </div>
    </div>
  )
}
