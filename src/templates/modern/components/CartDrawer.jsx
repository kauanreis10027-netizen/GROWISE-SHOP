import { useState } from 'react';
import { Link } from '../../../lib/router.jsx';
import { useStore } from '../../../store/StoreContext.jsx';
import { useCart } from '../../../cart/CartContext.jsx';
import { formatPrice, discountPercent, whatsappLink } from '../../../lib/format.js';
import { installmentPlan } from '../../../lib/commerce.js';
import { productPath } from '../../../data/contract.js';
import { Drawer, Qty, ShippingCalc } from './ui.jsx';
import { Icon } from './Icons.jsx';

function CartItem({ it, onNavigate }) {
  const store = useStore();
  const cart = useCart();
  const off = discountPercent(it.price, it.compareAtPrice);
  const href = store.path(productPath({ id: it.productId, slug: it.productSlug }));
  const variation = [it.size, it.color && it.color !== 'Única' ? it.color : null].filter(Boolean).join(' · ');
  return (
    <div className="cart-item" data-testid="cart-line">
      <Link to={href} onClick={onNavigate}>{it.image ? <img src={it.image} alt="" /> : <span />}</Link>
      <div>
        <div className="top">
          <div>
            <Link to={href} onClick={onNavigate} className="name">{it.name}</Link>
            {variation && <div className="var">({variation})</div>}
          </div>
          <button className="trash" onClick={() => cart.remove(it.variantId)} aria-label={`Remover ${it.name}`} data-testid="remove-line"><Icon.Trash /></button>
        </div>
        <div className="bottom">
          <Qty small value={it.qty} max={it.maxQty} onChange={(v) => cart.update(it.variantId, v)} label={`Quantidade de ${it.name}`} />
          <div className="prices">
            {off > 0 && <div className="was"><b>-{off}%</b><s>{formatPrice(it.compareAtPrice * it.qty)}</s></div>}
            <div className="now" data-testid="line-total">{formatPrice(it.price * it.qty)}</div>
          </div>
        </div>
      </div>
    </div>
  );
}

function CouponBox() {
  const cart = useCart();
  const [code, setCode] = useState('');
  return (
    <div className="coupon-box">
      <div className="head"><Icon.Tag /> <span>Cupom de desconto</span></div>
      {cart.coupon ? (
        <div className="line" style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12 }}>
          <span data-testid="coupon-applied">{cart.couponMsg}</span>
          <button className="link" onClick={cart.removeCoupon}>Remover</button>
        </div>
      ) : (
        <form className="inline-form" onSubmit={(e) => { e.preventDefault(); cart.applyCoupon(code); }}>
          <label htmlFor="coupon" className="sr-only">Código do cupom</label>
          <input id="coupon" className="field" placeholder="Código do cupom" value={code} onChange={(e) => setCode(e.target.value)} data-testid="coupon-input" />
          <button className="btn outline" type="submit" data-testid="coupon-submit">Aplicar</button>
        </form>
      )}
      {!cart.coupon && cart.couponMsg && <div className="form-msg err" role="status" data-testid="coupon-msg">{cart.couponMsg}</div>}
    </div>
  );
}

// Mensagem do pedido pelo WhatsApp (Etapa 3: enquanto não há checkout, o pedido é fechado com a loja)
function whatsappOrder(store, cart) {
  const s = store.store;
  const lines = cart.items.map((it) => {
    const variation = [it.size, it.color && it.color !== 'Única' ? it.color : null].filter(Boolean).join(' · ');
    return `• ${it.qty}x ${it.name}${variation ? ` (${variation})` : ''} — ${formatPrice(it.price * it.qty)}`;
  });
  const text = [`Olá! Quero fazer este pedido na loja virtual da ${s.name}:`, '', ...lines, '', `Total dos produtos: ${formatPrice(cart.subtotal)}`, '', 'Pode me passar o valor do frete e as formas de pagamento?'].join('\n');
  return whatsappLink(s.contact?.whatsapp, text);
}

// Conteúdo do carrinho (usado na gaveta lateral e na página /carrinho).
export function CartPanel({ onNavigate }) {
  const store = useStore();
  const cart = useCart();
  const [checkoutMsg, setCheckoutMsg] = useState(false);
  const inst = installmentPlan(cart.total, store.store.payments);
  const caps = store.store.capabilities;           // ausente na loja de demonstração
  const orders = !caps || caps.orders;              // Etapa 5: pedido feito na própria loja (demo também mostra o fluxo)
  const viaWhatsApp = caps && !caps.checkout;       // sem pagamento online ainda: sem cupom e frete combinado
  const hasShipping = (store.store.shipping?.options || []).length > 0;
  const waOrder = viaWhatsApp && caps.whatsapp_order ? whatsappOrder(store, cart) : null;

  if (!cart.items.length) {
    return (
      <div className="empty" data-testid="cart-empty">
        <Icon.Basket style={{ width: 40, height: 40 }} />
        <h2>Seu carrinho está vazio</h2>
        <p>Navegue pela loja e adicione os produtos que você gostar.</p>
        <Link to={store.path('produtos')} className="btn" onClick={onNavigate}>Ver produtos</Link>
      </div>
    );
  }

  return (
    <div data-testid="cart-panel">
      {cart.notices.length > 0 && (
        <div className="notice" role="status" style={{ marginBottom: 10 }}>
          {cart.notices.map((n) => <span key={n}>{n}</span>)}
          <button className="link" onClick={cart.dismissNotices} style={{ justifySelf: 'start' }}>Entendi</button>
        </div>
      )}
      {cart.items.map((it) => <CartItem key={it.variantId} it={it} onNavigate={onNavigate} />)}
      {(!viaWhatsApp || hasShipping) && <ShippingCalc mode="cart" />}
      {!viaWhatsApp && <CouponBox />}
      <div className="totals">
        <div className="line"><span>Subtotal (sem frete)</span><strong data-testid="cart-subtotal">{formatPrice(cart.subtotal)}</strong></div>
        {cart.discount > 0 && <div className="line"><span>Desconto do cupom</span><strong data-testid="cart-discount">- {formatPrice(cart.discount)}</strong></div>}
        <div className="line"><span>Frete</span>{cart.shippingOption ? <strong data-testid="cart-shipping">{cart.shipping === 0 ? 'Grátis' : formatPrice(cart.shipping)}</strong> : <span className="muted">{orders ? 'Calculado no checkout' : viaWhatsApp && !hasShipping ? 'Combinado com a loja' : 'Calcule para ver'}</span>}</div>
        <div className="line total"><span>Total:</span><span data-testid="cart-total">{formatPrice(cart.total)}</span></div>
        {cart.pixTotal != null && <div className="pix" data-testid="cart-pix">Ou {formatPrice(cart.pixTotal)} com Pix</div>}
        {inst && <div className="pix" style={{ fontWeight: 400 }}>ou {inst.count} x de {formatPrice(inst.value)} sem juros</div>}
      </div>
      <div className="cart-ctas">
        {store.store.preview ? (
          <div className="notice info" role="status" data-testid="checkout-preview">Prévia: aqui o carrinho serve só para você ver como funciona. Nenhum pedido é enviado.</div>
        ) : orders ? (
          <>
            <Link to={store.path('checkout')} className="btn block" onClick={onNavigate} data-testid="checkout">Finalizar pedido</Link>
            {store.store.contact?.whatsapp && <a className="link cart-help" href={whatsappLink(store.store.contact.whatsapp, 'Olá! Tenho uma dúvida antes de fazer meu pedido na loja virtual.')} target="_blank" rel="noopener noreferrer" data-testid="cart-help"><Icon.WhatsApp /> Suporte pelo WhatsApp</a>}
          </>
        ) : viaWhatsApp ? (
          waOrder ? (
            <>
              <a className="btn block wa-btn" href={waOrder} target="_blank" rel="noopener noreferrer" data-testid="checkout-whatsapp"><Icon.WhatsApp /> Finalizar pedido pelo WhatsApp</a>
              <div className="notice info" role="status">O pedido é confirmado direto com a loja: frete, pagamento e disponibilidade são combinados pelo WhatsApp.</div>
            </>
          ) : <div className="notice info" role="status" data-testid="checkout-contact">Para finalizar, fale com a loja pelos contatos da página Contato.</div>
        ) : (
          <>
            <button className="btn block" onClick={() => setCheckoutMsg(true)} data-testid="checkout">Iniciar compra</button>
            {checkoutMsg && <div className="notice info" role="status" data-testid="checkout-pending">A finalização da compra (endereço, pagamento Pix/cartão e reserva de estoque) será liberada na próxima etapa do GROWISE SHOP. Seu carrinho fica salvo neste aparelho.</div>}
          </>
        )}
        <Link to={store.path('produtos')} className="link" onClick={onNavigate}>Ver mais produtos</Link>
      </div>
    </div>
  );
}

export function CartDrawer() {
  const cart = useCart();
  const close = () => cart.setDrawerOpen(false);
  return (
    <Drawer open={cart.drawerOpen} onClose={close} title="Carrinho de compras" testId="cart-drawer">
      <CartPanel onNavigate={close} />
    </Drawer>
  );
}
