import { useCallback, useEffect, useMemo, useState } from 'react'
import { supabase } from './supabase'
import { addDaysISO, brl, fmtDate, todayISO } from './format'
import { billingOf } from './billing'
import { fieldsFor, useSegment, words } from './segment'
import CustomFields, { mergeCustom, validateCustom } from './CustomFields.jsx'

const PAY = { pix: 'Pix', dinheiro: 'Dinheiro', cartao_credito: 'Cartão de crédito', cartao_debito: 'Cartão de débito', outro: 'Outro', crediario: 'Fiado (crediário)' }
const ERR = {
  customer_required: 'Quando fica saldo a receber, escolha o cliente.',
  customer_phone_required: 'Este cliente não tem WhatsApp cadastrado. Cadastre o telefone para cobrar.',
  invalid_due_date: 'Informe a data de vencimento (hoje ou depois).',
  invalid_down_payment: 'O valor pago não pode ser maior que o total da venda.',
  use_receivable: 'Esta venda é fiada: registre o pagamento em Financeiro > Crediário.',
  insufficient_stock_or_variant_not_found: 'Estoque insuficiente para um dos itens.',
  invalid_discount: 'O desconto não pode ser maior que o total dos itens.',
  empty_sale: 'Adicione ao menos um produto.',
  invalid_item: 'Confira a quantidade e o preço dos itens.',
  customer_not_found: 'Cliente não encontrado.',
  sale_cancelled: 'Esta venda foi cancelada.',
  already_paid: 'Esta venda já está paga.',
  sale_already_cancelled: 'Esta venda já foi cancelada.',
}
const errText = (e) => {
  // [1.2] trava ocupada: outra venda/entrada mexendo no mesmo item neste instante
  if (e?.code === '55P03' || /lock timeout|could not obtain lock/i.test(String(e?.message || ''))) return 'Um dos itens está sendo usado por outra operação agora. Tente de novo em alguns segundos.'
  const m = String(e?.message || '')
  const k = Object.keys(ERR).find((x) => m.includes(x))
  return k ? ERR[k] : 'Não foi possível concluir. Tente de novo.'
}
const num = (v) => parseFloat(String(v).replace(',', '.')) || 0

function StatusBadge({ s }) {
  if (s.status === 'cancelled') return <span className="badge badge-bad">Cancelada</span>
  return s.payment_status === 'pending' ? <span className="badge badge-warn">Saldo em aberto</span> : <span className="badge badge-ok">Paga</span>
}

export default function Vendas({ access }) {
  const w = words(useSegment().terms)
  const [tab, setTab] = useState('vendas')
  return (
    <>
      <div className="row-between">
        <h1 className="h1">{w.sales}</h1>
        <div className="tabs seg">
          <button className={'tab' + (tab === 'vendas' ? ' active' : '')} onClick={() => setTab('vendas')}>{w.sales}</button>
          <button className={'tab' + (tab === 'clientes' ? ' active' : '')} onClick={() => setTab('clientes')}>{w.Customers}</button>
        </div>
      </div>
      {tab === 'vendas' ? <SalesTab access={access} /> : <Customers />}
    </>
  )
}

function SalesTab({ access }) {
  const w = words(useSegment().terms)
  const [from, setFrom] = useState(addDaysISO(-29))
  const [to, setTo] = useState(todayISO())
  const [status, setStatus] = useState('all')
  const [q, setQ] = useState('')
  const [sales, setSales] = useState(null)
  const [error, setError] = useState(false)
  const [detail, setDetail] = useState(null)
  const [creating, setCreating] = useState(false)
  const [toast, setToast] = useState(null)

  const load = useCallback(async () => {
    setError(false)
    let req = supabase.from('sales').select('*, sale_items(*)').gte('sold_at', from).lte('sold_at', to)
      .order('sold_at', { ascending: false }).order('created_at', { ascending: false }).limit(500)
    if (status === 'cancelled') req = req.eq('status', 'cancelled')
    else if (status === 'paid') req = req.eq('status', 'completed').eq('payment_status', 'paid')
    else if (status === 'pending') req = req.eq('status', 'completed').eq('payment_status', 'pending')
    const { data, error: e } = await req
    if (e) setError(true); else setSales(data)
  }, [from, to, status])
  useEffect(() => { setSales(null); load() }, [load])

  const list = useMemo(() => (sales || []).filter((s) => !q.trim() || (s.customer_name || '').toLowerCase().includes(q.trim().toLowerCase())), [sales, q])
  const done = list.filter((s) => s.status === 'completed')
  const revenue = done.reduce((a, s) => a + Number(s.total_revenue), 0)
  const receivable = done.filter((s) => s.payment_status === 'pending').reduce((a, s) => a + Number(s.total_revenue), 0)
  const done_ = (text) => { setToast({ type: 'ok', text }); setCreating(false); setDetail(null); load() }

  return (
    <>
      <div className="row-between">
        <div className="toolbar">
          <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} aria-label="De" />
          <input type="date" value={to} onChange={(e) => setTo(e.target.value)} aria-label="Até" />
          <select value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Status">
            <option value="all">Todos os status</option><option value="paid">Pagas</option><option value="pending">A receber</option><option value="cancelled">Canceladas</option>
          </select>
          <input placeholder={`Buscar ${w.customer}`} value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <button className="btn btn-primary" onClick={() => setCreating(true)}>Nova venda</button>
      </div>
      {toast && <p className={'alert alert-' + toast.type} role="status">{toast.text}</p>}
      <div className="kpis4">
        <div className="card kpi"><span className="muted small">Vendas</span><div className="value">{done.length}</div></div>
        <div className="card kpi"><span className="muted small">Faturamento</span><div className="value">{brl(revenue)}</div></div>
        <div className="card kpi"><span className="muted small">Ticket médio</span><div className="value">{brl(done.length ? revenue / done.length : 0)}</div></div>
        <div className="card kpi"><span className="muted small">A receber</span><div className="value neg">{brl(receivable)}</div></div>
      </div>
      {error ? (
        <div className="card empty"><p>Não foi possível carregar as vendas.</p><button className="btn btn-primary" onClick={load}>Tentar de novo</button></div>
      ) : sales === null ? <p className="muted">Carregando…</p> : list.length === 0 ? (
        <div className="card empty"><p>Nenhuma venda neste filtro.</p><button className="btn btn-primary" onClick={() => setCreating(true)}>Registrar uma venda</button></div>
      ) : (
        <div className="card table-card"><div className="tscroll"><table className="dt dt-sales">
          <thead><tr><th>Data</th><th>Cliente</th><th>Itens</th><th>Pagamento</th><th className="r">Total</th><th>Status</th></tr></thead>
          <tbody>
            {list.map((s) => (
              <tr key={s.id} onClick={() => setDetail(s)} className={s.status === 'cancelled' ? 'dim' : ''}>
                <td data-label="Data">{fmtDate(s.sold_at)}</td><td data-label="Cliente">{s.customer_name || <span className="muted">Sem cliente</span>}</td>
                <td data-label="Itens">{s.sale_items.reduce((a, i) => a + i.quantity, 0)}</td><td data-label="Pagamento">{PAY[s.payment_method]}</td>
                <td className="r" data-label="Total">{brl(s.total_revenue)}</td><td data-label="Status"><StatusBadge s={s} /></td>
              </tr>
            ))}
          </tbody>
        </table></div></div>
      )}
      {creating && <NewSale cfg={billingOf(access?.settings)} onClose={() => setCreating(false)} onDone={(t) => done_(t || 'Venda registrada. Estoque e financeiro atualizados.')} />}
      {detail && <SaleDetail sale={detail} onClose={() => setDetail(null)} onDone={done_} />}
    </>
  )
}

function SaleDetail({ sale, onClose, onDone }) {
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState(null)
  const act = async (fn, okText, confirmText) => {
    if (confirmText && !window.confirm(confirmText)) return
    setBusy(true); setErr(null)
    const { error } = await fn()
    setBusy(false)
    if (error) setErr(errText(error)); else onDone(okText)
  }
  const profit = Number(sale.total_revenue) - Number(sale.total_cost)
  return (
    <div className="modal-wrap" role="dialog" aria-modal="true">
      <div className="modal modal-lg stack">
        <div className="row-between"><h2 className="h2">Venda de {fmtDate(sale.sold_at)}</h2><StatusBadge s={sale} /></div>
        <p className="muted small">{sale.customer_name || 'Sem cliente'} · {PAY[sale.payment_method]}{sale.payment_status === 'pending' && sale.due_date ? ` · vence em ${fmtDate(sale.due_date)}` : ''}</p>
        <div className="tscroll"><table className="dt">
          <thead><tr><th>Produto</th><th>Qtd</th><th className="r">Preço</th><th className="r">Subtotal</th></tr></thead>
          <tbody>{sale.sale_items.map((i) => (
            <tr key={i.id}><td data-label="Produto">{i.product_name}<div className="muted small">{[i.size || 'Único', i.color].filter(Boolean).join(' · ')}</div></td><td data-label="Qtd">{i.quantity}</td><td className="r" data-label="Preço">{brl(i.unit_price)}</td><td className="r" data-label="Subtotal">{brl(i.quantity * i.unit_price)}</td></tr>
          ))}</tbody>
        </table></div>
        <div className="sums">
          <div><span>Subtotal</span><span>{brl(sale.subtotal)}</span></div>
          <div><span>Desconto</span><span>− {brl(sale.discount)}</span></div>
          <div className="tot"><span>Total</span><span>{brl(sale.total_revenue)}</span></div>
          <div><span className="muted">Custo das peças</span><span className="muted">{brl(sale.total_cost)}</span></div>
          <div><span>Lucro</span><strong className={profit >= 0 ? 'pos' : 'neg'}>{brl(profit)}</strong></div>
        </div>
        {sale.notes && <p className="muted small">Obs.: {sale.notes}</p>}
        {sale.payment_status === 'pending' && sale.status === 'completed' && <p className="muted small">Esta venda tem saldo em aberto: pagamentos e cobrança ficam em Financeiro &gt; Crediário.</p>}
        {sale.status === 'cancelled' && <p className="muted small">Cancelada{sale.cancel_reason ? `: ${sale.cancel_reason}` : ''}. O estoque foi devolvido.</p>}
        {err && <p className="alert alert-error" role="alert">{err}</p>}
        <div className="row-between">
          <div className="inline">
            {sale.status === 'completed' && <button className="btn btn-danger" disabled={busy} onClick={() => act(() => supabase.rpc('cancel_sale', { p_sale_id: sale.id }), 'Venda cancelada. Estoque devolvido e lançamento estornado.', sale.payment_status === 'pending' ? 'Cancelar esta venda? O estoque volta, o saldo no Crediário é cancelado e o que já foi pago é estornado.' : 'Cancelar esta venda? O estoque volta e o lançamento financeiro é estornado.')}>Cancelar venda</button>}
            
          </div>
          <button className="btn btn-ghost" onClick={onClose}>Fechar</button>
        </div>
      </div>
    </div>
  )
}

function NewSale({ cfg, onClose, onDone }) {
  const seg = useSegment(); const w = words(seg.terms)
  const scan = fieldsFor(seg, 'product').some((f) => f.key === 'barcode')   // mercado: venda pelo código de barras
  const [code, setCode] = useState('')
  const [scanMsg, setScanMsg] = useState(null)
  const [products, setProducts] = useState(null)
  const [customers, setCustomers] = useState([])
  const [customerId, setCustomerId] = useState('')
  const [newName, setNewName] = useState('')
  const [newPhone, setNewPhone] = useState('')
  const [date, setDate] = useState(todayISO())
  const [rows, setRows] = useState([{ variant: '', qty: '1', price: '' }])
  const [discount, setDiscount] = useState('')
  const [method, setMethod] = useState('pix')
  const [due, setDue] = useState(addDaysISO(30))
  const [paid, setPaid] = useState(null) // null = pago por inteiro
  const [notes, setNotes] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState(null)

  useEffect(() => {
    supabase.from('products').select('id, name, price, cost, custom, product_variants(id, size, color, quantity, reserved_quantity)').order('name').then(({ data }) => setProducts(data || []))
    supabase.from('customers').select('id, name, phone').order('name').then(({ data }) => setCustomers(data || []))
  }, [])

  // [1.2] disponível = estoque − reservado para pedidos online (o banco recusa vender peça reservada)
  const avail = (v) => Math.max(0, Number(v.quantity) - Number(v.reserved_quantity || 0))
  const opts = useMemo(() => (products || []).flatMap((p) => p.product_variants.filter((v) => avail(v) > 0).map((v) => ({
    id: v.id, label: `${p.name} · ${[v.size || 'Único', v.color].filter(Boolean).join(' / ')} (${avail(v)} un.)`, price: p.price, cost: p.cost, stock: avail(v),
  }))), [products])
  const byId = (id) => opts.find((o) => o.id === id)
  const setRow = (i, patch) => setRows((rs) => rs.map((r, j) => (j === i ? { ...r, ...patch } : r)))
  const pick = (i, id) => setRow(i, { variant: id, price: id ? String(byId(id).price) : '' })
  // leitor de código de barras = teclado + Enter: acha o produto, soma 1 se já estiver na lista
  function addByCode(e) {
    e.preventDefault()
    const c = code.trim(); if (!c) return
    const p = (products || []).find((x) => String(x.custom?.barcode || '').trim() === c)
    if (!p) return setScanMsg({ type: 'error', text: `Código ${c} não encontrado.` })
    const v = p.product_variants.find((x) => avail(x) > 0)
    if (!v) return setScanMsg({ type: 'error', text: `${p.name} está sem estoque.` })
    setRows((rs) => {
      const i = rs.findIndex((r) => r.variant === v.id)
      if (i >= 0) return rs.map((r, j) => (j === i ? { ...r, qty: String((parseInt(r.qty, 10) || 0) + 1) } : r))
      const blank = rs.findIndex((r) => !r.variant)
      const row = { variant: v.id, qty: '1', price: String(p.price) }
      return blank >= 0 ? rs.map((r, j) => (j === blank ? row : r)) : [...rs, row]
    })
    setScanMsg({ type: 'ok', text: `${p.name} adicionado.` }); setCode('')
  }

  const valid = rows.filter((r) => r.variant)
  const subtotal = valid.reduce((a, r) => a + (parseInt(r.qty, 10) || 0) * num(r.price), 0)
  const cost = valid.reduce((a, r) => a + (parseInt(r.qty, 10) || 0) * (byId(r.variant)?.cost || 0), 0)
  const disc = num(discount)
  const total = subtotal - disc
  const paidVal = paid === null ? Math.max(0, total) : num(paid)
  const pending = Math.max(0, total - paidVal)
  const partial = pending > 0.004
  const chosen = customers.find((c) => c.id === customerId)
  const hasPhone = (x) => String(x || '').replace(/\D/g, '').length >= 10

  async function save(e) {
    e.preventDefault(); setErr(null)
    if (!valid.length) return setErr('Escolha ao menos um produto.')
    for (const r of valid) {
      const q = parseInt(r.qty, 10)
      if (!q || q < 1) return setErr('A quantidade deve ser de pelo menos 1.')
      if (q > byId(r.variant).stock) return setErr('Quantidade maior que o estoque disponível.')
    }
    if (disc < 0 || disc > subtotal) return setErr('O desconto não pode ser maior que o total dos itens.')
    if (paidVal < 0 || paidVal > total + 0.004) return setErr('O valor pago não pode ser maior que o total da venda.')
    if (partial) {
      if (!customerId) return setErr('Quando fica saldo a receber, escolha o cliente.')
      if (customerId === '__new__' ? !newName.trim() || !hasPhone(newPhone) : !hasPhone(chosen?.phone)) return setErr('O cliente com saldo a receber precisa ter um WhatsApp válido, com DDD.')
      if (!due || due < date) return setErr('Informe a data de vencimento do saldo (hoje ou depois).')
    }
    setBusy(true)
    try {
      let cid = customerId && customerId !== '__new__' ? customerId : null
      if (customerId === '__new__' && newName.trim()) {
        const { data: st } = await supabase.rpc('my_access')
        const { data, error } = await supabase.from('customers').insert({ store_id: st.store_id, name: newName.trim(), phone: newPhone.trim() || null }).select('id').single()
        if (error) throw error
        cid = data.id
      }
      const { error } = await supabase.rpc('create_sale', {
        p_sold_at: date, p_payment_method: paidVal <= 0 ? 'crediario' : method, p_notes: notes.trim() || null, p_customer_id: cid, p_discount: disc,
        p_payment_status: 'paid', p_due_date: partial ? due : null, p_down_payment: partial ? Number(paidVal.toFixed(2)) : null,
        p_items: valid.map((r) => ({ variant_id: r.variant, quantity: parseInt(r.qty, 10), unit_price: num(r.price) })),
      })
      if (error) throw error
      onDone(partial ? `Venda registrada. O saldo de ${brl(pending)} foi para o Crediário.` : undefined)
    } catch (x) { setErr(errText(x)) } finally { setBusy(false) }
  }

  return (
    <div className="modal-wrap" role="dialog" aria-modal="true">
      <form className="modal modal-xl stack" onSubmit={save}>
        <h2 className="h2">Nova venda</h2>
        {products === null ? <p className="muted">Carregando produtos…</p> : opts.length === 0 ? (
          <p className="alert alert-warn">Não há produtos com estoque. Cadastre produtos em Estoque antes de vender.</p>
        ) : (
          <>
            <div className="grid2">
              <label className="field"><span>{partial ? 'Cliente (obrigatório: fica saldo a receber)' : 'Cliente (opcional)'}</span>
                <select value={customerId} onChange={(e) => setCustomerId(e.target.value)}>
                  <option value="">Sem cliente</option>{customers.map((c) => <option key={c.id} value={c.id}>{c.name}{c.phone ? ` · ${c.phone}` : ''}</option>)}<option value="__new__">+ {w.newCustomer}</option>
                </select></label>
              <label className="field"><span>Data da venda</span><input type="date" value={date} onChange={(e) => setDate(e.target.value)} required /></label>
            </div>
            {customerId === '__new__' && (
              <div className="grid2">
                <label className="field"><span>Nome do cliente</span><input value={newName} onChange={(e) => setNewName(e.target.value)} required /></label>
                <label className="field"><span>{partial ? 'WhatsApp (obrigatório)' : 'Telefone'}</span><input inputMode="tel" value={newPhone} onChange={(e) => setNewPhone(e.target.value)} placeholder="(27) 99999-0000" /></label>
              </div>
            )}
            <div className="stack" style={{ gap: 8 }}>
              <strong className="field-title">Produtos</strong>
              {scan && (
                <div className="inline">
                  <input aria-label="Código de barras" placeholder="Código de barras (leitor ou digite + Enter)" value={code} onChange={(e) => { setCode(e.target.value); setScanMsg(null) }} onKeyDown={(e) => { if (e.key === 'Enter') addByCode(e) }} autoFocus />
                  <button type="button" className="btn btn-ghost" onClick={addByCode}>Adicionar</button>
                </div>
              )}
              {scanMsg && <p className={'small ' + (scanMsg.type === 'error' ? 'alert alert-error' : 'muted')} role="status">{scanMsg.text}</p>}
              {rows.map((r, i) => (
                <div className="irow" key={i}>
                  <select value={r.variant} onChange={(e) => pick(i, e.target.value)} aria-label="Produto"><option value="">Escolha o produto</option>{opts.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}</select>
                  <input inputMode="numeric" value={r.qty} onChange={(e) => setRow(i, { qty: e.target.value })} aria-label="Quantidade" />
                  <input inputMode="decimal" value={r.price} onChange={(e) => setRow(i, { price: e.target.value })} aria-label="Preço vendido" placeholder="Preço" />
                  <button type="button" className="btn btn-ghost" aria-label="Remover" disabled={rows.length === 1} onClick={() => setRows((rs) => rs.filter((_, j) => j !== i))}>×</button>
                </div>
              ))}
              <button type="button" className="btn btn-ghost" onClick={() => setRows((rs) => [...rs, { variant: '', qty: '1', price: '' }])}>+ Adicionar produto</button>
            </div>
            <div className="grid2">
              <label className="field"><span>Forma de pagamento do valor pago</span><select value={method} onChange={(e) => setMethod(e.target.value)}>{Object.entries(PAY).filter(([k]) => k !== 'crediario').map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
              <label className="field"><span>Desconto (R$)</span><input inputMode="decimal" value={discount} onChange={(e) => setDiscount(e.target.value)} placeholder="0,00" /></label>
            </div>
            <div className="grid2">
              <label className="field"><span>Valor pago pelo cliente (R$)</span>
                <input inputMode="decimal" value={paid === null ? (Math.round(Math.max(0, total) * 100) / 100).toFixed(2).replace('.', ',') : paid} onChange={(e) => setPaid(e.target.value)} />
                {paid !== null && <button type="button" className="link" onClick={() => setPaid(null)}>Pago por inteiro</button>}</label>
              <div className="field"><span>Saldo pendente</span><div className={'readout' + (partial ? ' warn' : '')}>{brl(pending)}</div></div>
            </div>
            {partial && (
              <div className="fiado-box stack">
                <strong className="field-title">Saldo a receber no Crediário</strong>
                <label className="field"><span>Data de vencimento do saldo *</span><input type="date" required value={due} min={date} onChange={(e) => setDue(e.target.value)} /></label>
                {customerId && customerId !== '__new__' && !hasPhone(chosen?.phone) && <p className="alert alert-error">Este cliente não tem WhatsApp cadastrado. Edite o cliente na aba Clientes ou escolha outro.</p>}
                <p className="muted small">Só o saldo de {brl(pending)} vai para o Crediário. Perto do vencimento você será avisado e poderá cobrar pelo WhatsApp com a mensagem pronta.</p>
              </div>
            )}
            <label className="field"><span>Observações</span><input value={notes} onChange={(e) => setNotes(e.target.value)} /></label>
            <div className="sums">
              <div><span>Subtotal</span><span>{brl(subtotal)}</span></div>
              <div><span>Desconto</span><span>− {brl(disc)}</span></div>
              <div className="tot"><span>Total</span><span>{brl(total)}</span></div>
              <div><span className="muted">Lucro estimado</span><strong className={total - cost >= 0 ? 'pos' : 'neg'}>{brl(total - cost)}</strong></div>
            </div>
          </>
        )}
        {err && <p className="alert alert-error" role="alert">{err}</p>}
        <div className="inline end">
          <button type="button" className="btn btn-ghost" onClick={onClose}>Cancelar</button>
          <button className="btn btn-primary" disabled={busy || !opts.length}>{busy ? 'Registrando…' : 'Registrar venda'}</button>
        </div>
      </form>
    </div>
  )
}

function Customers() {
  const w = words(useSegment().terms)
  const [list, setList] = useState(null)
  const [q, setQ] = useState('')
  const [editing, setEditing] = useState(null)
  const [error, setError] = useState(false)
  const load = useCallback(async () => {
    setError(false)
    const { data, error: e } = await supabase.from('customers').select('*').order('name')
    if (e) setError(true); else setList(data)
  }, [])
  useEffect(() => { load() }, [load])
  const shown = (list || []).filter((c) => !q.trim() || c.name.toLowerCase().includes(q.trim().toLowerCase()))
  return (
    <>
      <div className="row-between">
        <div className="toolbar"><input placeholder={`Buscar ${w.customer}`} value={q} onChange={(e) => setQ(e.target.value)} /></div>
        <button className="btn btn-primary" onClick={() => setEditing({})}>{w.newCustomer}</button>
      </div>
      {error ? <div className="card empty"><p>Não foi possível carregar os clientes.</p><button className="btn btn-primary" onClick={load}>Tentar de novo</button></div>
        : list === null ? <p className="muted">Carregando…</p>
        : shown.length === 0 ? <div className="card empty"><p>{list.length ? 'Nenhum cliente encontrado.' : 'Nenhum cliente cadastrado.'}</p></div>
        : <div className="card table-card"><div className="tscroll"><table className="dt"><thead><tr><th>Nome</th><th>Telefone</th><th>E-mail</th></tr></thead>
          <tbody>{shown.map((c) => <tr key={c.id} onClick={() => setEditing(c)}><td data-label="Nome">{c.name}</td><td data-label="Telefone">{c.phone || '—'}</td><td data-label="E-mail">{c.email || '—'}</td></tr>)}</tbody></table></div></div>}
      {editing && <CustomerForm customer={editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); load() }} />}
    </>
  )
}

function CustomerForm({ customer, onClose, onSaved }) {
  const seg = useSegment(); const w = words(seg.terms)
  const cdefs = fieldsFor(seg, 'customer')   // campos próprios do segmento (roupas: nenhum)
  const [custom, setCustom] = useState(() => ({ ...(customer.custom || {}) }))
  const [f, setF] = useState({ name: customer.name || '', phone: customer.phone || '', email: customer.email || '', notes: customer.notes || '' })
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState(null)
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }))
  async function save(e) {
    e.preventDefault(); setErr(null)
    const cErr = validateCustom(cdefs, custom)
    if (cErr) return setErr(cErr)
    setBusy(true)
    const row = { name: f.name.trim(), phone: f.phone.trim() || null, email: f.email.trim() || null, notes: f.notes.trim() || null }
    if (cdefs.length) row.custom = mergeCustom(cdefs, customer.custom, custom)
    let error
    if (customer.id) ({ error } = await supabase.from('customers').update(row).eq('id', customer.id))
    else {
      const { data: st } = await supabase.rpc('my_access')
      ;({ error } = await supabase.from('customers').insert({ ...row, store_id: st.store_id }))
    }
    setBusy(false)
    if (error) setErr('Não foi possível salvar.'); else onSaved()
  }
  async function remove() {
    if (!window.confirm(`Excluir ${customer.name}? As vendas dele continuam no histórico.`)) return
    const { error } = await supabase.from('customers').delete().eq('id', customer.id)
    if (error) setErr('Não foi possível excluir.'); else onSaved()
  }
  return (
    <div className="modal-wrap" role="dialog" aria-modal="true">
      <form className="modal stack" onSubmit={save}>
        <h2 className="h2">{customer.id ? w.editCustomer : w.newCustomer}</h2>
        <label className="field"><span>Nome</span><input required value={f.name} onChange={set('name')} /></label>
        <div className="grid2">
          <label className="field"><span>Telefone</span><input value={f.phone} onChange={set('phone')} /></label>
          <label className="field"><span>E-mail</span><input type="email" value={f.email} onChange={set('email')} /></label>
        </div>
        <label className="field"><span>Observações</span><input value={f.notes} onChange={set('notes')} /></label>
        <CustomFields defs={cdefs} value={custom} onChange={setCustom} />
        {err && <p className="alert alert-error" role="alert">{err}</p>}
        <div className="row-between">
          {customer.id ? <button type="button" className="btn btn-danger" onClick={remove}>Excluir</button> : <span />}
          <div className="inline"><button type="button" className="btn btn-ghost" onClick={onClose}>Cancelar</button><button className="btn btn-primary" disabled={busy}>{busy ? 'Salvando…' : 'Salvar'}</button></div>
        </div>
      </form>
    </div>
  )
}
