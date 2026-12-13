import { useEffect, useRef, useState } from 'react';
import { Link, useRouter } from '../../../lib/router.jsx';
import { useStore } from '../../../store/StoreContext.jsx';
import { useCart } from '../../../cart/CartContext.jsx';
import { usePageMeta } from '../../../lib/seo.js';
import { formatPrice } from '../../../lib/format.js';
import { writeJSON, readJSON } from '../../../lib/storage.js';
import { Crumbs } from '../components/ui.jsx';
import { quoteShipping, shippingMethods } from '../../../lib/shipping.js';
import { useAccount } from '../../../account/AccountContext.jsx';
import { AuthPanel } from '../components/AuthPanel.jsx';

// Checkout da loja (Etapas 5 e 5.2). O navegador só manda o que o cliente escolheu (variantes, quantidades, entrega)
// e os dados dele; preço, frete (tabela da loja), estoque e total são recalculados NO SERVIDOR, que reserva o estoque.
// Pagamento online (Mercado Pago) entra na Etapa 6.
const UFS = 'AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO'.split(' ');
const digits = (s) => String(s || '').replace(/\D/g, '');
const maskPhone = (v) => { let d = digits(v); if (d.length > 11 && d.startsWith('55')) d = d.slice(2); d = d.slice(0, 11); return d.length <= 2 ? d : d.length <= 7 ? `(${d.slice(0, 2)}) ${d.slice(2)}` : `(${d.slice(0, 2)}) ${d.slice(2, d.length - 4)}-${d.slice(-4)}`; };
const cpfOk = (v) => {
  const d = String(v).replace(/\D/g, '');
  if (d.length !== 11 || /^(\d)\1{10}$/.test(d)) return false;
  const dv = (n) => { let t = 0; for (let i = 0; i < n; i++) t += Number(d[i]) * (n + 1 - i); const r = (t * 10) % 11; return r === 10 ? 0 : r; };
  return dv(9) === Number(d[9]) && dv(10) === Number(d[10]);
};
const maskCep = (v) => { const d = digits(v).slice(0, 8); return d.length > 5 ? `${d.slice(0, 5)}-${d.slice(5)}` : d; };
const maskCpf = (v) => { const d = digits(v).slice(0, 11); return d.replace(/(\d{3})(\d)/, '$1.$2').replace(/(\d{3})(\d)/, '$1.$2').replace(/(\d{3})(\d{1,2})$/, '$1-$2'); };

export function CheckoutPage() {
  const store = useStore();
  const cart = useCart();
  const acc = useAccount();
  const { navigate } = useRouter();
  const s = store.store;
  usePageMeta({ title: `Finalizar pedido | ${s.name}` });
  const saved = readJSON(`growise-shop:buyer:${store.slug}`, {});
  const [f, setF] = useState({
    name: saved.name || '', phone: saved.phone || '', email: saved.email || '', cpf: '',
    delivery: 'entrega', cep: saved.cep || '', street: saved.street || '', number: saved.number || '', complement: saved.complement || '',
    district: saved.district || '', city: saved.city || '', uf: saved.uf || '', notes: '', terms: false,
  });
  const [errs, setErrs] = useState({});
  // se a loja só tem uma forma de entrega, já vem marcada
  useEffect(() => {
    const m = shippingMethods(s.shippingTable);
    if (!m.delivery && m.pickup) setF((x) => (x.delivery === 'entrega' ? { ...x, delivery: 'retirada' } : x));
    if (m.delivery && !m.pickup) setF((x) => (x.delivery === 'retirada' ? { ...x, delivery: 'entrega' } : x));
  }, [s.shippingTable]);
  // cliente logado: nome, e-mail e WhatsApp vêm da conta (ele pode ajustar o nome e o WhatsApp)
  useEffect(() => {
    const a = acc.account;
    if (!a) return;
    const p = String(a.phone || '').replace(/^55(?=\d{10,11}$)/, '');
    setF((x) => ({ ...x, name: x.name || a.name || '', email: a.email || x.email, phone: x.phone || (p ? maskPhone(p) : '') }));
  }, [acc.account]);
  const [sending, setSending] = useState(false);
  const [fail, setFail] = useState(null);
  const [cepMsg, setCepMsg] = useState('');
  const cepRef = useRef(digits(saved.cep || ''));
  const clearErr = (k) => setErrs((x) => { if (!x[k]) return x; const n = { ...x }; delete n[k]; return n; });
  const set = (k) => (e) => { clearErr(k); setF((x) => ({ ...x, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value })); };

  // CEP → endereço (ViaCEP, serviço público). Se não achar, o cliente digita.
  useEffect(() => {
    const d = digits(f.cep);
    if (f.delivery !== 'entrega' || d.length !== 8) { setCepMsg(''); return undefined; }
    let alive = true;
    setCepMsg('Buscando endereço…');
    fetch(`https://viacep.com.br/ws/${d}/json/`).then((r) => r.json()).then((a) => {
      if (!alive) return;
      if (a.erro) { setCepMsg('CEP não encontrado. Confira ou preencha o endereço.'); return; }
      // CEP novo = endereço novo: troca rua, bairro, cidade e UF pelo que o CEP diz e limpa número/complemento antigos.
      // Só mantém o que já estava se for o mesmo CEP salvo da última compra (o cliente pode ter corrigido algo).
      const same = cepRef.current === d; cepRef.current = d;
      setF((x) => same ? { ...x, street: x.street || a.logradouro || '', district: x.district || a.bairro || '', city: a.localidade || x.city, uf: a.uf || x.uf }
        : { ...x, street: a.logradouro || '', district: a.bairro || '', city: a.localidade || x.city, uf: a.uf || x.uf, number: '', complement: '' });
      setErrs((x) => { const n = { ...x }; ['street', 'district', 'city', 'uf'].forEach((k) => delete n[k]); return n; });
      setCepMsg('');
      // endereço preenchido pelo CEP: leva o cliente direto ao que falta (número; ou a rua, se o CEP for da cidade toda)
      if (!same) setTimeout(() => document.querySelector(`.co-form input[name="${a.logradouro ? 'number' : 'street'}"], input[name="${a.logradouro ? 'number' : 'street'}"]`)?.focus(), 50);
    }).catch(() => alive && setCepMsg(''));
    return () => { alive = false; };
  }, [f.cep, f.delivery]);

  // frete real (Melhor Envio): cotado no servidor com a conta da loja assim que o CEP fica completo
  const meOn = !!s.capabilities?.me_shipping;
  const [me, setMe] = useState({ loading: false, list: null, error: null, cep: '' });
  const [meSel, setMeSel] = useState(null);
  const cartKey = cart.items.map((i) => `${i.variantId}x${i.qty}`).join(',');
  useEffect(() => {
    const d = digits(f.cep);
    if (!meOn || f.delivery !== 'entrega' || d.length !== 8 || !store.source.shippingQuote) { setMe((x) => (x.list || x.error ? { loading: false, list: null, error: null, cep: '' } : x)); return undefined; }
    let alive = true;
    setMe({ loading: true, list: null, error: null, cep: d });
    store.source.shippingQuote(store.slug, d, cart.items.map((i) => ({ variant_id: i.variantId, qty: i.qty })))
      .then((list) => { if (!alive) return; setMe({ loading: false, list, error: list.length ? null : 'Nenhuma transportadora atende este CEP.', cep: d }); setMeSel((cur) => (list.some((o) => o.id === cur) ? cur : list[0]?.id ?? null)); })
      .catch((e) => alive && setMe({ loading: false, list: null, error: e.message || 'Não foi possível calcular o frete.', cep: d }));
    return () => { alive = false; };
  }, [meOn, f.cep, f.delivery, cartKey, store.slug]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!cart.items.length) {
    return (
      <div className="wrap co-empty" data-testid="checkout-empty">
        <h1 className="page-title">Seu carrinho está vazio</h1>
        <p>Escolha seus produtos e volte aqui para finalizar.</p>
        <Link to={store.path('produtos')} className="btn">Ver produtos</Link>
      </div>
    );
  }

  if (acc.enabled && acc.checking) return <div className="wrap co"><p className="muted" style={{ padding: '40px 0' }}>Carregando…</p></div>;
  if (acc.enabled && !acc.loggedIn) {
    return (
      <div className="wrap co" data-testid="checkout-login">
        <div className="page-head" style={{ paddingBottom: 6 }}>
          <Crumbs items={[{ label: 'Início', to: store.base }, { label: 'Carrinho', to: store.path('carrinho') }, { label: 'Finalizar pedido' }]} />
          <h1 className="page-title">Finalizar pedido</h1>
        </div>
        <div className="co-grid">
          <AuthPanel title="Entre ou crie sua conta" subtitle="Com a conta você acompanha este pedido e todas as suas compras nesta loja. Leva menos de 1 minuto." initial="register" />
          <aside className="co-side">
            <section className="co-box co-summary">
              <h2>Seu carrinho</h2>
              <ul className="co-items">
                {cart.items.map((i) => (
                  <li key={i.variantId}>
                    <span className="co-thumb">{i.image ? <img src={i.image} alt="" /> : null}<em>{i.qty}</em></span>
                    <span className="co-iname">{i.name}<small>{[i.size && `Tam. ${String(i.size).toUpperCase()}`, i.color].filter(Boolean).join(' · ')}</small></span>
                    <strong>{formatPrice(i.qty * i.price)}</strong>
                  </li>
                ))}
              </ul>
              <div className="co-line co-total"><span>Produtos</span><strong>{formatPrice(cart.subtotal)}</strong></div>
            </section>
          </aside>
        </div>
      </div>
    );
  }

  function validate() {
    const e = {};
    if (f.name.trim().length < 3 || !f.name.trim().includes(' ')) e.name = 'Informe nome e sobrenome.';
    if (![10, 11].includes(digits(f.phone).length)) e.phone = 'Informe o WhatsApp com DDD.';
    if (f.email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(f.email.trim())) e.email = 'E-mail inválido.';
    // CPF obrigatório em todo pedido (a etiqueta e a declaração de conteúdo exigem o CPF de quem recebe)
    if (!digits(f.cpf)) e.cpf = 'Informe seu CPF.';
    else if (!cpfOk(f.cpf)) e.cpf = 'CPF inválido. Confira os números.';
    if (f.delivery === 'entrega') {
      if (digits(f.cep).length !== 8) e.cep = 'CEP inválido.';
      if (f.street.trim().length < 2) e.street = 'Informe a rua.';
      if (!f.number.trim()) e.number = 'Informe o número (ou s/n).';
      if (f.district.trim().length < 2) e.district = 'Informe o bairro.';
      if (f.city.trim().length < 2) e.city = 'Informe a cidade.';
      if (!UFS.includes(f.uf)) e.uf = 'Escolha o estado.';
    }
    if (f.delivery === 'entrega' && !methods.delivery) e.delivery = 'Esta loja ainda não faz entregas. Escolha retirar na loja.';
    else if (f.delivery === 'entrega' && meOn && !e.cep && !quote.ok) e.delivery = me.loading ? 'Aguarde o cálculo do frete.' : 'Escolha uma opção de frete.';
    else if (f.delivery === 'entrega' && !e.uf && !quote.ok) e.uf = 'A loja ainda não entrega neste endereço.';
    if (f.delivery === 'retirada' && !methods.pickup) e.delivery = 'Esta loja não tem retirada no local.';
    if (!f.terms) e.terms = 'É preciso aceitar os termos para fazer o pedido.';
    return e;
  }

  async function submit(ev) {
    ev.preventDefault();
    setFail(null);
    const e = validate();
    setErrs(e);
    if (Object.keys(e).length) {
      const first = document.querySelector(`[name="${Object.keys(e)[0]}"]`);
      if (first) first.focus();
      return;
    }
    setSending(true);
    try {
      const order = {
        name: f.name.trim(), phone: '55' + digits(f.phone), email: f.email.trim() || undefined, cpf: digits(f.cpf) || undefined,
        delivery: f.delivery, notes: f.notes.trim() || undefined,
        address: f.delivery === 'entrega' ? { cep: digits(f.cep), street: f.street.trim(), number: f.number.trim(), complement: f.complement.trim(), district: f.district.trim(), city: f.city.trim(), uf: f.uf } : undefined,
        items: cart.items.map((i) => ({ variant_id: i.variantId, qty: i.qty })),
        shipping_service: meOn && f.delivery === 'entrega' ? meSel : undefined,
      };
      const res = await store.source.createOrder(store.slug, order, acc.session);
      // guarda os dados no aparelho para a próxima compra e o link do pedido
      writeJSON(`growise-shop:buyer:${store.slug}`, { name: order.name, phone: f.phone, email: f.email, cep: f.cep, street: f.street, number: f.number, complement: f.complement, district: f.district, city: f.city, uf: f.uf });
      const mine = readJSON(`growise-shop:orders:${store.slug}`, []);
      writeJSON(`growise-shop:orders:${store.slug}`, [{ number: res.number, token: res.token, at: new Date().toISOString() }, ...(Array.isArray(mine) ? mine : [])].slice(0, 20));
      cart.clear();
      try { sessionStorage.setItem('growise-shop:just-ordered', res.token); } catch { /* sem sessionStorage */ }
      // a página do pedido abre com o Pix (QR Code e copia e cola) e a opção de cartão
      navigate(store.path(`pedido/${res.token}`));
    } catch (err) {
      if (err.code === 'session_invalid') acc.expired();   // volta para a tela de login, carrinho mantido
      setFail(err.message || 'Não foi possível registrar o pedido. Tente de novo.');
      setSending(false);
    }
  }

  const E = ({ k }) => (errs[k] ? <span className="co-err" role="alert">{errs[k]}</span> : null);
  const field = (k, label, props = {}) => (
    <label className={`co-field${errs[k] ? ' bad' : ''}`}>
      <span>{label}</span>
      <input name={k} value={f[k]} onChange={props.mask ? (e) => { clearErr(k); setF((x) => ({ ...x, [k]: props.mask(e.target.value) })); } : set(k)} {...props.attrs} />
      <E k={k} />
    </label>
  );
  const pickup = s.contact?.address;
  const online = !!(s.capabilities?.pix || s.capabilities?.card) && s.payments?.mode !== 'whatsapp';
  const waOrder = !online && !!s.contact?.whatsapp;   // pedido pelo WhatsApp: a loja combina o pagamento
  const tableMethods = shippingMethods(s.shippingTable);
  const methods = { ...tableMethods, delivery: meOn || tableMethods.delivery };
  const meOpt = me.list?.find((o) => o.id === meSel);
  const quote = meOn && f.delivery === 'entrega'
    ? (meOpt ? { ok: true, price: meOpt.price, label: meOpt.name, days: meOpt.days ? `${meOpt.days} dia(s) úteis` : null } : { ok: false })
    : quoteShipping(s.shippingTable, f.delivery, f.uf, f.city, cart.subtotal);
  const shipPrice = quote.ok ? quote.price : 0;

  return (
    <div className="wrap co" data-testid="checkout-page">
      <div className="page-head" style={{ paddingBottom: 6 }}>
        <Crumbs items={[{ label: 'Início', to: store.base }, { label: 'Carrinho', to: store.path('carrinho') }, { label: 'Finalizar pedido' }]} />
        <h1 className="page-title">Finalizar pedido</h1>
      </div>
      <form className="co-grid" onSubmit={submit} noValidate>
        <div className="co-main">
          <section className="co-box">
            <h2><b>1</b> Seus dados</h2>
            <div className="co-row">
              {field('name', 'Nome completo', { attrs: { autoComplete: 'name', maxLength: 120 } })}
              {field('phone', 'WhatsApp (com DDD)', { mask: maskPhone, attrs: { autoComplete: 'tel-national', inputMode: 'tel', placeholder: '(27) 99999-9999' } })}
            </div>
            <div className="co-row">
              {acc.loggedIn
                ? <label className="co-field"><span>E-mail da conta</span><input name="email" value={f.email} readOnly /></label>
                : field('email', 'E-mail (opcional)', { attrs: { type: 'email', autoComplete: 'email', maxLength: 160 } })}
              {field('cpf', 'CPF', { mask: maskCpf, attrs: { inputMode: 'numeric' } })}
            </div>
          </section>

          <section className="co-box">
            <h2><b>2</b> Entrega</h2>
            {!methods.delivery && !methods.pickup && <div className="notice error">Esta loja ainda não configurou as formas de entrega.</div>}
            <div className="co-options" role="radiogroup">
              {methods.delivery && (
                <label className={`co-opt${f.delivery === 'entrega' ? ' on' : ''}`}>
                  <input type="radio" name="delivery" value="entrega" checked={f.delivery === 'entrega'} onChange={set('delivery')} />
                  <span><strong>Receber em casa</strong><small>{meOn ? 'Correios e transportadoras: escolha abaixo depois de informar o CEP.' : f.delivery === 'entrega' && quote.ok ? `${quote.label}: ${quote.price > 0 ? formatPrice(quote.price) : 'grátis'}${quote.days ? ' · ' + quote.days : ''}` : 'Informe o CEP para ver o valor e o prazo.'}</small></span>
                </label>
              )}
              {methods.pickup && (
                <label className={`co-opt${f.delivery === 'retirada' ? ' on' : ''}`}>
                  <input type="radio" name="delivery" value="retirada" checked={f.delivery === 'retirada'} onChange={set('delivery')} />
                  <span><strong>Retirar na loja · grátis</strong><small>{[pickup, s.shippingTable?.pickup?.days].filter(Boolean).join(' · ') || 'Endereço e horário no acompanhamento do pedido.'}</small></span>
                </label>
              )}
            </div>
            <E k="delivery" />
            {!meOn && f.delivery === 'entrega' && f.uf && f.city && !quote.ok && <div className="notice error" data-testid="no-delivery">A loja ainda não entrega em {f.city}/{f.uf}.{methods.pickup ? ' Você pode escolher retirar na loja.' : ''}</div>}
            {f.delivery === 'entrega' && (
              <>
                <div className="co-row co-row-cep">
                  {field('cep', 'CEP', { mask: maskCep, attrs: { inputMode: 'numeric', autoComplete: 'postal-code', placeholder: '00000-000' } })}
                  {cepMsg && <span className="co-hint">{cepMsg}</span>}
                </div>
                <div className="co-row co-row-street">
                  {field('street', 'Rua', { attrs: { autoComplete: 'address-line1', maxLength: 160 } })}
                  {field('number', 'Número', { attrs: { maxLength: 20 } })}
                </div>
                <div className="co-row">
                  {field('complement', 'Complemento (opcional)', { attrs: { maxLength: 100 } })}
                  {field('district', 'Bairro', { attrs: { maxLength: 100 } })}
                </div>
                <div className="co-row co-row-city">
                  {field('city', 'Cidade', { attrs: { autoComplete: 'address-level2', maxLength: 100 } })}
                  <label className={`co-field${errs.uf ? ' bad' : ''}`}>
                    <span>Estado</span>
                    <select name="uf" value={f.uf} onChange={set('uf')}><option value="">UF</option>{UFS.map((u) => <option key={u} value={u}>{u}</option>)}</select>
                    <E k="uf" />
                  </label>
                </div>
              </>
            )}
            {meOn && f.delivery === 'entrega' && (me.loading || me.list || me.error) && (
              <div className="co-ship" data-testid="me-options">
                {me.loading && <p className="co-hint">Calculando o frete…</p>}
                {me.list && <span className="co-ship-t">Escolha o frete</span>}
                {me.error && <div className="notice error">{me.error}</div>}
                {me.list && me.list.map((o) => (
                  <label key={o.id} className={`co-opt co-ship-opt${meSel === o.id ? ' on' : ''}`}>
                    <input type="radio" name="me_service" checked={meSel === o.id} onChange={() => setMeSel(o.id)} />
                    <span><strong>{o.name}</strong><small>{o.days ? `Entrega em até ${o.days} dia(s) úteis` : 'Prazo informado pela transportadora'}</small></span>
                    <b>{o.price > 0 ? formatPrice(o.price) : 'Grátis'}</b>
                  </label>
                ))}
              </div>
            )}
            <label className="co-field"><span>Observação (opcional)</span><textarea name="notes" rows={2} maxLength={500} value={f.notes} onChange={set('notes')} placeholder="Ex.: entregar depois das 18h" /></label>
          </section>

          <section className="co-box">
            <h2><b>3</b> Pagamento</h2>
            <div className="co-pay" data-testid="checkout-payment" data-mode={online ? 'online' : 'whatsapp'}>
              {online ? <>
                <strong>Pix ou cartão, pelo Mercado Pago</strong>
                <span>Depois de fazer o pedido, você paga com <b>Pix</b> (QR Code ou copia e cola, direto nesta página) ou <b>cartão em até 12x</b> pelo Mercado Pago. A confirmação é automática.</span>
              </> : waOrder ? <>
                <strong>Pagamento combinado com a loja pelo WhatsApp</strong>
                <span>Depois de fazer o pedido, é só tocar em <b>Enviar pedido pelo WhatsApp</b>: a loja recebe a lista dos produtos e passa o <b>Pix</b> para pagamento. Seus produtos ficam <b>reservados por 72 horas</b>.</span>
              </> : <>
                <strong>Pagamento combinado com a loja</strong>
                <span>Ao fazer o pedido, seus produtos ficam <b>reservados por 72 horas</b> e a loja entra em contato para combinar o pagamento.</span>
              </>}
            </div>
          </section>
        </div>

        <aside className="co-side">
          <section className="co-box co-summary">
            <h2>Resumo do pedido</h2>
            <ul className="co-items">
              {cart.items.map((i) => (
                <li key={i.variantId}>
                  <span className="co-thumb">{i.image ? <img src={i.image} alt="" /> : null}<em>{i.qty}</em></span>
                  <span className="co-iname">{i.name}<small>{[i.size && `Tam. ${String(i.size).toUpperCase()}`, i.color].filter(Boolean).join(' · ')}</small></span>
                  <strong>{formatPrice(i.qty * i.price)}</strong>
                </li>
              ))}
            </ul>
            <div className="co-line"><span>Produtos</span><span>{formatPrice(cart.subtotal)}</span></div>
            <div className="co-line"><span>Frete</span><span data-testid="checkout-shipping">{f.delivery === 'retirada' ? 'Grátis (retirada)' : quote.ok ? (quote.price > 0 ? formatPrice(quote.price) : 'Grátis') : 'Informe o CEP'}</span></div>
            <div className="co-line co-total"><span>Total</span><strong data-testid="checkout-total">{formatPrice(cart.subtotal + shipPrice)}</strong></div>
            <label className={`co-terms${errs.terms ? ' bad' : ''}`}>
              <input type="checkbox" name="terms" checked={f.terms} onChange={set('terms')} />
              <span>Li e aceito os <Link to={store.path('termos-de-uso')} target="_blank">Termos de uso</Link> e a <Link to={store.path('privacidade')} target="_blank">Política de privacidade</Link>.</span>
            </label>
            <E k="terms" />
            {fail && <div className="notice error" role="alert" data-testid="checkout-error">{fail}</div>}
            <button type="submit" className="btn block co-submit" disabled={sending} data-testid="place-order">{sending ? 'Enviando pedido…' : online ? 'Fazer pedido e pagar' : 'Fazer pedido'}</button>
            <p className="co-legal">Você pode desistir da compra em até 7 dias após receber (Código de Defesa do Consumidor). Veja <Link to={store.path('trocas-e-devolucoes')}>Trocas e devoluções</Link>.</p>
          </section>
        </aside>
      </form>
    </div>
  );
}
