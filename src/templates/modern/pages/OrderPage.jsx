import { useEffect, useState } from 'react';
import { Link } from '../../../lib/router.jsx';
import { useStore } from '../../../store/StoreContext.jsx';
import { usePageMeta } from '../../../lib/seo.js';
import { formatPrice, whatsappLink } from '../../../lib/format.js';
import { Icon } from '../components/Icons.jsx';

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

  useEffect(() => {
    let alive = true;
    const load = () => (store.source.getOrder ? store.source.getOrder(store.slug, token) : Promise.resolve(null))
      .then((order) => alive && setState({ loading: false, order, error: null }))
      .catch((e) => alive && setState((x) => ({ ...x, loading: false, error: e.message || 'Não foi possível carregar o pedido.' })));
    load();
    const t = setInterval(load, 60000);   // atualiza sozinho enquanto a página está aberta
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

  return (
    <div className="wrap order-page" data-testid="order-page">
      {fresh && (
        <div className="order-hero" data-testid="order-success">
          <span className="ok"><Icon.Check /></span>
          <div>
            <h1>Pedido nº {o.number} recebido!</h1>
            <p>Obrigado, {o.first_name}. A loja vai falar com você pelo WhatsApp para confirmar o frete e o pagamento. Guarde este link para acompanhar o pedido.</p>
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
          {deadline && <p className="order-note">Os produtos estão reservados para você até <b>{deadline}</b>. Depois disso, se o pagamento não for confirmado, o pedido é cancelado automaticamente.</p>}
          {o.tracking_code && (
            <div className="order-track" data-testid="order-tracking">
              <span>Código de rastreio</span>
              <strong>{o.tracking_code}</strong>
              {/^[A-Z]{2}\d{9}[A-Z]{2}$/.test(o.tracking_code) && <a href={`https://rastreamento.correios.com.br/app/index.php?objeto=${o.tracking_code}`} target="_blank" rel="noopener noreferrer">Rastrear nos Correios</a>}
            </div>
          )}
          <p className="order-note">{o.delivery_method === 'retirada' ? 'Retirada na loja.' : `Entrega em ${[o.city, o.uf].filter(Boolean).join(' - ')}.`}</p>
          {help && <a className="btn outline block" href={help} target="_blank" rel="noopener noreferrer" data-testid="order-help"><Icon.WhatsApp /> Tirar dúvidas com a loja</a>}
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
          <div className="co-line"><span>Frete</span><span>{Number(o.shipping_total) > 0 ? formatPrice(Number(o.shipping_total)) : o.delivery_method === 'retirada' ? 'Grátis (retirada)' : 'A combinar'}</span></div>
          <div className="co-line co-total"><span>Total</span><strong data-testid="order-total">{formatPrice(Number(o.total))}</strong></div>
          <p className="order-note">Feito em {when(o.created_at)}</p>
        </section>
      </div>
      <Link to={store.path('produtos')} className="link">Continuar comprando</Link>
    </div>
  );
}
