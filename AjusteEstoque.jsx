// Etapa 1.2 — Ajuste manual de estoque com motivo e histórico de movimentações.
// O estoque de um tamanho/cor existente só muda por: venda, cancelamento de venda, entrada de mercadoria ou este ajuste.
// O ajuste grava pela função adjust_stock (motivo obrigatório; fica registrado no livro stock_movements).
import { useEffect, useState } from 'react'
import { supabase } from './supabase'
import { varLabel } from './StockEntry.jsx'

export const REASONS = [
  ['contagem', 'Contagem (conferência do estoque)'],
  ['avaria', 'Avaria / peça com defeito'],
  ['perda', 'Perda'],
  ['furto', 'Furto'],
  ['correcao', 'Correção de lançamento'],
  ['outro', 'Outro (descreva)'],
]

const STOCK_ERRORS = {
  below_reserved: 'A quantidade não pode ficar abaixo do que está reservado para pedidos online.',
  note_required: 'Escreva uma observação quando o motivo for "Outro".',
  invalid_reason: 'Escolha o motivo do ajuste.',
  invalid_quantity: 'Informe uma quantidade de zero ou mais.',
  variant_not_found: 'Este tamanho/cor não existe mais. Atualize a página.',
  variant_has_reservations: 'Este tamanho/cor tem reserva de pedido online e não pode ser excluído agora.',
  reserved_quantity_protected: 'O estoque reservado não pode ser alterado manualmente.',
  stock_entry_below_reserved: 'Esta alteração deixaria o estoque abaixo do que está reservado para pedidos online.',
  access_denied: 'Sua sessão expirou. Entre de novo.',
}

// Erro de trava ocupada (outra venda/entrada mexendo no mesmo item neste instante)
const isLockBusy = (e) => e?.code === '55P03' || /lock timeout|could not obtain lock/i.test(String(e?.message || ''))

export function stockErrorText(e, fallback = 'Não foi possível concluir. Tente de novo.') {
  if (isLockBusy(e)) return 'Este item está sendo usado por outra operação agora (uma venda ou entrada). Tente de novo em alguns segundos.'
  const m = String(e?.message || e || '')
  const k = Object.keys(STOCK_ERRORS).find((x) => m.includes(x))
  return k ? STOCK_ERRORS[k] : fallback
}

const REASON_LABEL = {
  saldo_inicial_migracao: 'Saldo inicial (início do histórico)',
  estoque_inicial: 'Cadastro do tamanho/cor',
  venda: 'Venda',
  cancelamento_venda: 'Venda cancelada',
  entrada_estoque: 'Entrada de mercadoria',
  reversao_entrada: 'Entrada alterada ou cancelada',
  reserva: 'Reserva de pedido online',
  conversao_reserva: 'Pedido online confirmado',
  liberacao_cancelada: 'Reserva cancelada',
  liberacao_expirada: 'Reserva expirada',
}
const reasonText = (m) => {
  if (m.event === 'delete') return 'Tamanho/cor excluído'
  const r = m.reason || ''
  if (r.startsWith('ajuste:')) return 'Ajuste — ' + ((REASONS.find(([k]) => k === r.slice(7)) || [])[1] || r.slice(7))
  return REASON_LABEL[r] || (r ? r : 'Alteração sem motivo registrado')
}
const fmtDateTime = (iso) => new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' })

// ---------- Modal Ajustar estoque ----------
export function AdjustStockModal({ productName, variant, onClose, onDone }) {
  const reserved = Number(variant.reserved_quantity || 0)
  const [qty, setQty] = useState(String(variant.quantity))
  const [reason, setReason] = useState('')
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState(null)
  const n = parseInt(qty, 10)
  const diff = Number.isFinite(n) ? n - Number(variant.quantity) : 0

  async function save(e) {
    e.preventDefault()
    setErr(null)
    if (!Number.isFinite(n) || n < 0 || String(n) !== qty.trim()) return setErr('Informe uma quantidade inteira de zero ou mais.')
    if (n < reserved) return setErr(`A quantidade não pode ficar abaixo de ${reserved}, que está reservado para pedidos online.`)
    if (diff === 0) return setErr('A quantidade é a mesma de agora. Nada para ajustar.')
    if (!reason) return setErr('Escolha o motivo do ajuste.')
    if (reason === 'outro' && !note.trim()) return setErr('Escreva uma observação quando o motivo for "Outro".')
    setBusy(true)
    try {
      // Confere se o estoque não mudou desde que a tela foi aberta (ex.: uma venda no meio do caminho).
      const { data: cur, error: e1 } = await supabase.from('product_variants').select('quantity').eq('id', variant.id).single()
      if (e1) throw e1
      if (Number(cur.quantity) !== Number(variant.quantity)) {
        setBusy(false)
        return setErr(`O estoque deste item mudou enquanto você editava (agora: ${cur.quantity}). Feche e abra de novo para ajustar com o número atualizado.`)
      }
      const { error } = await supabase.rpc('adjust_stock', { p_variant_id: variant.id, p_new_quantity: n, p_reason: reason, p_note: note.trim() || null })
      if (error) throw error
      onDone(`Estoque ajustado: ${productName} (${varLabel(variant)}) de ${variant.quantity} para ${n}.`)
    } catch (x) {
      setErr(stockErrorText(x, 'Não foi possível ajustar o estoque.'))
      setBusy(false)
    }
  }

  return (
    <div className="modal-wrap" role="dialog" aria-modal="true" style={{ zIndex: 60 }}>
      <form className="modal stack" onSubmit={save}>
        <h2 className="h2">Ajustar estoque</h2>
        <p className="muted small">{productName} · {varLabel(variant)}</p>
        <div className="grid2">
          <div className="field"><span>Estoque atual</span><strong>{variant.quantity} un.</strong>{reserved > 0 && <span className="muted small">{reserved} reservada(s) · {variant.quantity - reserved} disponível(is)</span>}</div>
          <label className="field"><span>Nova quantidade</span><input inputMode="numeric" value={qty} onChange={(e) => setQty(e.target.value)} autoFocus /></label>
        </div>
        {diff !== 0 && Number.isFinite(n) && <p className="small">{diff > 0 ? `+${diff}` : diff} peça(s)</p>}
        {diff > 0 && <p className="alert alert-warn small">Peças compradas devem entrar por <strong>Entrada de mercadoria</strong>, que também lança a despesa e o custo. Use o ajuste só para corrigir a contagem.</p>}
        <label className="field"><span>Motivo</span>
          <select value={reason} onChange={(e) => setReason(e.target.value)} required>
            <option value="">Escolha o motivo</option>
            {REASONS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </select></label>
        <label className="field"><span>Observação {reason === 'outro' ? '(obrigatória)' : '(opcional)'}</span><input value={note} maxLength={500} onChange={(e) => setNote(e.target.value)} placeholder="Ex.: contagem de fim de mês" /></label>
        {err && <p className="alert alert-error" role="alert">{err}</p>}
        <div className="row-between">
          <span />
          <div className="inline">
            <button type="button" className="btn btn-ghost" onClick={onClose} disabled={busy}>Cancelar</button>
            <button className="btn btn-primary" disabled={busy}>{busy ? 'Salvando…' : 'Confirmar ajuste'}</button>
          </div>
        </div>
      </form>
    </div>
  )
}

// ---------- Histórico de movimentações de um tamanho/cor ----------
export function StockHistoryModal({ productName, variant, onClose }) {
  const [rows, setRows] = useState(null)
  const [err, setErr] = useState(false)
  useEffect(() => {
    let off = false
    supabase.from('stock_movements')
      .select('id, at, event, qty_before, qty_after, reason, note')
      .eq('variant_id', variant.id)
      .order('id', { ascending: false })
      .limit(100)
      .then(({ data, error }) => { if (off) return; if (error) setErr(true); else setRows(data || []) })
    return () => { off = true }
  }, [variant.id])

  return (
    <div className="modal-wrap" role="dialog" aria-modal="true" style={{ zIndex: 60 }}>
      <div className="modal modal-lg stack">
        <h2 className="h2">Histórico do estoque</h2>
        <p className="muted small">{productName} · {varLabel(variant)} · últimas 100 movimentações</p>
        {err ? <p className="alert alert-error">Não foi possível carregar o histórico.</p>
          : rows === null ? <p className="muted">Carregando…</p>
          : rows.length === 0 ? <p className="muted">Nenhuma movimentação registrada ainda.</p>
          : (
            <div className="tscroll"><table className="dt">
              <thead><tr><th>Quando</th><th>O que aconteceu</th><th className="r">Antes</th><th className="r">Depois</th></tr></thead>
              <tbody>{rows.map((m) => (
                <tr key={m.id}>
                  <td data-label="Quando">{fmtDateTime(m.at)}</td>
                  <td data-label="O que aconteceu">{reasonText(m)}{m.note && <div className="muted small">{m.note}</div>}</td>
                  <td data-label="Antes" className="r">{m.qty_before ?? '—'}</td>
                  <td data-label="Depois" className="r">{m.qty_after ?? '—'}</td>
                </tr>))}</tbody>
            </table></div>
          )}
        <p className="muted small">O histórico começou em 01/12/2026. Movimentações anteriores estão resumidas no "Saldo inicial".</p>
        <div className="row-between"><span /><button type="button" className="btn btn-ghost" onClick={onClose}>Fechar</button></div>
      </div>
    </div>
  )
}
