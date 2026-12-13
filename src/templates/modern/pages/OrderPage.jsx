import { useEffect, useState } from 'react';
import { Link } from '../../../lib/router.jsx';
import { useStore } from '../../../store/StoreContext.jsx';
import { usePageMeta } from '../../../lib/seo.js';
import { formatPrice, whatsappLink } from '../../../lib/format.js';
import { Icon } from '../components/Icons.jsx';
import { CardBrick } from '../components/CardBrick.jsx';

// Acompanhamento do pedido pelo link secreto (/<loja>/pedido/<código>). Mostra só o necessário:
// primeiro nome, cidade, itens e situação — nunca telefone, e-mail ou endereço completo.
const STEPS = [
  { key: 'novo', label: 'Pedido recebido' },
  { key: 'pago', label: 'Pagamento confirmado' },
  { key: 'separando', label: 'Em separação' },
  { key: 'enviado', label: 'Enviado' },
  { key: 'entregue', label: 'Entregue' },
];
const ORDER = STEPS.map((s) => s.key);
const when = (d) => (d ? new Date(d).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '');

export function OrderPage({ token }) {
  const store = useStore();
  const s = store.store;
  const [state, setState] = useState({ loading: true, order: null, error: null });
  const [fresh] = useState(() => { try { const t = sessionStorage.getItem('growise-shop:just-ordered'); if (t === token) sessionStorage.removeItem('growise-shop:just-ordered'); return t === token; } catch { return false; } });
  usePageMeta({ title: state.order ? `Pedido nº ${state.order.number} | ${s.name}` : `Seu pedido | ${s.name}` });

  const [paying, setPaying] = useState(false);
  const [payErr, setPayErr] = useState(null);
  const [pix, setPix] = useState(null);
  const [copied, setCopied] = useState(false);
  const [keyCopied, setKeyCopied] = useState(false);
  async function genPix() {
    setPaying(true); setPayErr(null); setCardOpen(false); setCardMsg(null);
    try { setPix(await store.source.pixOrder(store.slug, token)); } catch (e) { setPayErr(e.message || 'Não foi possível gerar o Pix.'); }
    setPaying(false);
  }
  async function copyPix() {
    try { await navigator.clipboard.writeText(pix.qr_code); setCopied(true); setTimeout(() => setCopied(false), 2500); } catch { /* sem permissão: o código fica selecionável */ }
  }
  // enquanto o Pix está na tela, confere o pedido a cada 5 s (o Mercado Pago avisa o servidor quando o Pix é pago)
  useEffect(() => {
    if (!pix) return undefined;
    const t = setInterval(() => store.source.getOrder(store.slug, token).then((order) => order && setState((x) => ({ ...x, order }))).catch(() => {}), 5000);
    return () => clearInterval(t);
  }, [pix, store.slug, token]); // eslint-disable-line react-hooks/exhaustive-deps
  // cartão dentro da loja (formulário do Mercado Pago). Sem a chave pública, cai no checkout do Mercado Pago.
  const [cardOpen, setCardOpen] = useState(false);
  const [cardMsg, setCardMsg] = useState(null);
  async function payCard(data) {
    setCardMsg(null);
    try {
      const r = await store.source.cardPay(store.slug, token, data);
      if (r.status === 'approved' || r.status === 'in_process' || r.status === 'pending') {
        setCardMsg({ type: r.status === 'approved' ? 'ok' : 'wait', text: r.message });
        const order = await store.source.getOrder(store.slug, token).catch(() => null);
        if (order) setState((x) => ({ ...x, order }));
        if (r.status === 'approved') setCardOpen(false);
        return true;
      }
      setCardMsg({ type: 'error', text: r.message || 'Pagamento recusado. Tente outro cartão.' });
      return false;
    } catch (e) {
      setCardMsg({ type: 'error', text: e.message || 'Não foi possível processar o cartão agora.' });
      return false;
    }
  }
  function openCard() {
    if (!state.order?.mp_public_key || !store.source.cardPay) return pay();
    setPix(null); setPayErr(null); setCardOpen(true);
  }
  async function pay() {
    setPaying(true); setPayErr(null);
    try { window.location.href = await store.source.payOrder(store.slug, token); }
    catch (e) { setPayErr(e.message || 'Não foi possível abrir o pagamento.'); setPaying(false); }
  }
  useEffect(() => {
    let alive = true;
    // voltou do Mercado Pago: o servidor confere o pagamento na API antes de mostrar o pedido
    const back = typeof location !== 'undefined' && /[?&]pagamento=1/.test(location.search);
    const pre = back && store.source.checkPayment ? store.source.checkPayment(store.slug, token) : Promise.resolve();
    const load = () => (store.source.getOrder ? store.source.getOrder(store.slug, token) : Promise.resolve(null))
      .then((order) => alive && setState({ loading: false, order, error: null }))
      .catch((e) => alive && setState((x) => ({ ...x, loading: false, error: e.message || 'Não foi possível carregar o pedido.' })));
    pre.then(load);
    const t = setInterval(load, back ? 15000 : 60000);   // atualiza sozinho enquanto a página está aberta
    return () => { alive = false; clearInterval(t); };
  }, [store.slug, token]);

  if (state.loading) return <div className="wrap order-page"><p className="muted" style={{ padding: '40px 0' }}>Carregando seu pedido…</p></div>;
  const o = state.order;
  if (!o) {
    return (
      <div className="wrap order-page co-empty" data-testid="order-missing">
        <h1 className="page-title">Pedido não encontrado</h1>
        <p>{state.error || 'Confira se o link está completo. Se precisar, fale com a loja.'}</p>
        <Link to={store.base} className="btn">Voltar à loja</Link>
      </div>
    );
  }

  const closed = o.status === 'cancelado' || o.status === 'expirado';
  const idx = ORDER.indexOf(o.status);
  const at = (k) => (o.events || []).filter((e) => e.status === k).map((e) => e.at).pop();
  const help = whatsappLink(s.contact?.whatsapp, `Olá! Tenho uma dúvida sobre o meu pedido nº ${o.number} na loja virtual.`);
  const deadline = o.status === 'novo' && o.reserved_until ? when(o.reserved_until) : null;
  // pago: o cliente avisa a loja pelo WhatsApp com um toque (o pagamento já foi confirmado pelo servidor; isto só agiliza o envio)
  const pageUrl = typeof window !== 'undefined' ? window.location.href.split('?')[0] : '';
  // pedido pelo WhatsApp (loja sem pagamento online): o cliente manda o pedido pronto para a loja e paga no Pix dela.
  // A venda só é registrada quando a LOJA confirma o pagamento no painel (nunca por esta página).
  const payCfg = s.payments || {};
  const waMode = o.status === 'novo' && !o.can_pay && !!s.contact?.whatsapp;
  const itemLine = (i) => {
    const v = [i.size && `Tam. ${String(i.size).toUpperCase()}`, i.color && String(i.color).charAt(0).toUpperCase() + String(i.color).slice(1)].filter(Boolean);
    return `• ${i.qty}x ${i.name}${v.length ? ` (${v.join(' · ')})` : ''}: ${formatPrice(i.qty * Number(i.unit_price))}`;
  };
  const orderWa = waMode ? whatsappLink(s.contact?.whatsapp, [
    `Olá! Fiz um pedido na loja virtual da ${s.name}.`,
    '',
    `*Pedido nº ${o.number}*`,
    ...(o.items || []).map(itemLine),
    `Frete: ${o.delivery_method === 'retirada' ? 'retirada na loja' : Number(o.shipping_total) > 0 ? formatPrice(Number(o.shipping_total)) : 'grátis'}${o.delivery_method !== 'retirada' && o.city ? ` (${[o.city, o.uf].filter(Boolean).join('/')})` : ''}`,
    `*Total: ${formatPrice(Number(o.total))}*`,
    '',
    payCfg.pixKey ? 'Vou pagar pelo Pix e já te mando o comprovante.' : 'Pode me passar o Pix para pagamento?',
    `Acompanhar o pedido: ${pageUrl}`,
  ].join('\n')) : null;
  function copyKey() { navigator.clipboard?.writeText(payCfg.pixKey).then(() => { setKeyCopied(true); setTimeout(() => setKeyCopied(false), 2500); }).catch(() => {}); }
  const confirmWa = o.status === 'pago' ? whatsappLink(s.contact?.whatsapp,
    `Olá! Acabei de comprar na ${s.name}: pedido nº ${o.number}, pagamento aprovado (${formatPrice(Number(o.total))}).${o.delivery_method === 'retirada' ? ' Vou retirar na loja.' : ''} Acompanhar: ${pageUrl}`) : null;

  return (
    <div className="wrap order-page" data-testid="order-page">
      {fresh && (
        <div className="order-hero" data-testid="order-success">
          <span className="ok"><Icon.Check /></span>
          <div>
            <h1>Pedido nº {o.number} recebido!</h1>
            <p>Obrigado, {o.first_name}! {o.can_pay ? 'Falta só pagar: use o Pix (QR Code) ou o cartão logo abaixo.' : waMode ? 'Seus produtos estão reservados. Falta só enviar o pedido para a loja pelo WhatsApp, no botão abaixo.' : 'Seus produtos estão reservados.'} Este pedido também fica em “Minha conta”, onde você acompanha cada etapa.</p>
          </div>
        </div>
      )}
      {!fresh && <h1 className="page-title">Pedido nº {o.number}</h1>}

      <div className="order-grid">
        <section className="co-box">
          <h2>Situação</h2>
          {closed ? (
            <div className="notice error" data-testid="order-status">
              {o.status === 'cancelado' ? 'Este pedido foi cancelado.' : 'Este pedido expirou: o pagamento não foi confirmado em 72 horas e os produtos voltaram para a loja.'}
            </div>
          ) : (
            <ol className="order-steps" data-testid="order-status" data-status={o.status}>
              {STEPS.map((st, i) => (
                <li key={st.key} className={i < idx ? 'done' : i === idx ? 'now' : ''}>
                  <span className="dot">{i <= idx ? <Icon.Check /> : null}</span>
                  <span><strong>{st.label}</strong>{at(st.key) && <small>{when(at(st.key))}</small>}</span>
                </li>
              ))}
            </ol>
          )}
          {o.can_pay && (
            <div className="order-pay" data-testid="order-pay">
              <strong className="order-pay-t">Pagar {formatPrice(Number(o.total))}</strong>
              {o.pix_total != null && Number(o.pix_total) < Number(o.total) && (
                <div className="order-pix-off" data-testid="order-pix-off">No Pix sai por <b>{formatPrice(Number(o.pix_total))}</b> · você economiza {formatPrice(Number(o.total) - Number(o.pix_total))}</div>
              )}
              {!pix ? (
                <button type="button" className="btn block co-submit" onClick={genPix} disabled={paying} data-testid="pay-pix">{paying ? 'Gerando Pix…' : o.pix_total != null && Number(o.pix_total) < Number(o.total) ? `Pagar com Pix · ${formatPrice(Number(o.pix_total))}` : 'Pagar com Pix'}</button>
              ) : (
                <div className="pix" data-testid="pix-box">
                  {pix.qr_code_base64 && <img className="pix-qr" src={`data:image/png;base64,${pix.qr_code_base64}`} alt="QR Code do Pix" />}
                  <ol className="pix-steps"><li>Abra o app do seu banco e escolha <b>Pix</b>.</li><li><span className="pix-desk">Aponte a câmera para o QR Code</span><span className="pix-mob">Escolha <b>Pix copia e cola</b></span> e confirme o pagamento.</li><li>Pronto: esta página confirma sozinha em alguns segundos.</li></ol>
                  {pix.qr_code && <>
                    <input className="pix-code" readOnly value={pix.qr_code} onFocus={(e) => e.target.select()} aria-label="Código Pix copia e cola" />
                    <button type="button" className="btn block" onClick={copyPix} data-testid="pix-copy">{copied ? 'Código copiado ✓' : 'Copiar código Pix'}</button>
                  </>}
                  {pix.expires_at && <small>Válido até {when(pix.expires_at)}.</small>}
                </div>
              )}
              {!cardOpen ? (
                <button type="button" className="btn outline block" onClick={openCard} disabled={paying} data-testid="pay-now">Pagar com cartão (até 12x)</button>
              ) : (
                <CardBrick publicKey={o.mp_public_key} amount={o.total} onPay={payCard} onFallback={pay} />
              )}
              {cardMsg && <div className={`notice ${cardMsg.type === 'error' ? 'error' : cardMsg.type === 'ok' ? 'success' : ''}`} data-testid="card-msg">{cardMsg.text}</div>}
              <small>Pagamento seguro pelo Mercado Pago. A confirmação aparece aqui sozinha.</small>
              {o.mp_status && o.mp_status !== 'approved' && <small className="order-mp">{o.mp_status === 'pending' || o.mp_status === 'in_process' ? 'Pagamento em análise no Mercado Pago. Assim que for aprovado, o pedido atualiza.' : 'O último pagamento não foi aprovado. Você pode tentar de novo.'}</small>}
              {payErr && <div className="notice error">{payErr}</div>}
            </div>
          )}
          {waMode && (
            <div className="order-pay order-wa" data-testid="order-wa">
              <strong className="order-pay-t">Pagar {formatPrice(Number(o.total))}</strong>
              <p className="order-wa-txt">Envie o pedido para a loja pelo WhatsApp e combine o pagamento{payCfg.pixKey ? ' no Pix abaixo' : ' (Pix)'}. O pedido é confirmado quando a loja recebe o pagamento.</p>
              <a className="btn block co-submit order-wa-btn" href={orderWa} target="_blank" rel="noopener noreferrer" data-testid="order-send-wa"><Icon.WhatsApp /> Enviar pedido pelo WhatsApp</a>
              {payCfg.pixKey && (
                <div className="order-pixkey" data-testid="order-pixkey">
                  <span>Chave Pix da loja{payCfg.pixHolder ? <> · <b>{payCfg.pixHolder}</b></> : null}</span>
                  <input className="pix-code" readOnly value={payCfg.pixKey} onFocus={(e) => e.target.select()} aria-label="Chave Pix da loja" />
                  <button type="button" className="btn outline block" onClick={copyKey} data-testid="order-pixkey-copy">{keyCopied ? 'Chave copiada ✓' : 'Copiar chave Pix'}</button>
                  <small>Depois de pagar, envie o comprovante no WhatsApp da loja.</small>
                </div>
              )}
            </div>
          )}
          {confirmWa && (
            <div className="order-paid" data-testid="order-paid">
              <strong>Pagamento aprovado!</strong>
              <p>A loja já recebeu seu pedido. Para agilizar a separação e o envio, confirme sua compra com a loja pelo WhatsApp.</p>
              <a className="btn block co-submit" href={confirmWa} target="_blank" rel="noopener noreferrer" data-testid="order-confirm-wa"><Icon.WhatsApp /> Confirmar compra no WhatsApp</a>
            </div>
          )}
          {deadline && <p className="order-note">Os produtos estão reservados para você até <b>{deadline}</b>. Depois disso, se o pagamento não for confirmado, o pedido é cancelado automaticamente.</p>}
          {o.tracking_code && (
            <div className="order-track" data-testid="order-tracking">
              <span>Código de rastreio</span>
              <strong>{o.tracking_code}</strong>
              {/^[A-Z]{2}\d{9}[A-Z]{2}$/.test(o.tracking_code)
                ? <a href={`https://rastreamento.correios.com.br/app/index.php?objeto=${o.tracking_code}`} target="_blank" rel="noopener noreferrer">Rastrear nos Correios</a>
                : <a href={`https://www.melhorrastreio.com.br/rastreio/${encodeURIComponent(o.tracking_code)}`} target="_blank" rel="noopener noreferrer">Rastrear entrega</a>}
            </div>
          )}
          <p className="order-note">{o.delivery_method === 'retirada' ? 'Retirada na loja' : `${o.shipping_label || 'Entrega'} em ${[o.city, o.uf].filter(Boolean).join(' - ')}`}{o.shipping_days ? ` · prazo: ${o.shipping_days}` : ''}.</p>
          {help && !confirmWa && !waMode && <a className="btn outline block" href={help} target="_blank" rel="noopener noreferrer" data-testid="order-help"><Icon.WhatsApp /> Suporte pelo WhatsApp</a>}
        </section>

        <section className="co-box co-summary">
          <h2>Itens</h2>
          <ul className="co-items">
            {(o.items || []).map((i, n) => (
              <li key={n}>
                <span className="co-thumb">{i.imageUrl ? <img src={i.imageUrl} alt="" /> : null}<em>{i.qty}</em></span>
                <span className="co-iname">{i.name}<small>{[i.size && `Tam. ${String(i.size).toUpperCase()}`, i.color && String(i.color).charAt(0).toUpperCase() + String(i.color).slice(1)].filter(Boolean).join(' · ')}</small></span>
                <strong>{formatPrice(i.qty * Number(i.unit_price))}</strong>
              </li>
            ))}
          </ul>
          <div className="co-line"><span>Produtos</span><span>{formatPrice(Number(o.items_total))}</span></div>
          <div className="co-line"><span>Frete</span><span>{Number(o.shipping_total) > 0 ? formatPrice(Number(o.shipping_total)) : 'Grátis'}</span></div>
          <div className="co-line co-total"><span>Total</span><strong data-testid="order-total">{formatPrice(Number(o.total))}</strong></div>
          <p className="order-note">Feito em {when(o.created_at)}</p>
        </section>
      </div>
      <Link to={store.path('produtos')} className="link">Continuar comprando</Link>
    </div>
  );
}
