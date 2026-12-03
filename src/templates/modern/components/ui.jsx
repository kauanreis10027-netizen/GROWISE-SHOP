import { useEffect } from 'react';
import { Link } from '../../../lib/router.jsx';
import { useStore } from '../../../store/StoreContext.jsx';
import { useCart } from '../../../cart/CartContext.jsx';
import { formatPrice } from '../../../lib/format.js';
import { estimateShipping, formatCep } from '../../../lib/commerce.js';
import { Icon } from './Icons.jsx';

// Só aceita links https (ou caminhos internos da loja). Evita javascript:, data: etc. vindos do banco.
export function safeUrl(url) {
  const s = String(url || '').trim();
  return /^https:\/\/[^\s"'<>]+$/i.test(s) ? s : null;
}

// Link configurado pelo lojista: caminho interno ("categoria/x") ou URL https externa.
// Prévia do painel: selo de conteúdo de exemplo. Clicar leva à etapa do editor onde o lojista troca.
export function ExampleChip({ edit, children, className = '' }) {
  return <span className={`ex-chip ${className}`} data-edit={edit} role="button" tabIndex={0}>{children} <b aria-hidden="true">✎</b></span>;
}

export function StoreLink({ href, children, ...rest }) {
  const store = useStore();
  const ext = safeUrl(href);
  if (ext) return <a href={ext} target="_blank" rel="noopener noreferrer" {...rest}>{children}</a>;
  const internal = String(href || '').trim().replace(/^\/+/, '');
  if (!internal || /[:\\]/.test(internal)) return <div {...rest}>{children}</div>;
  return <Link to={store.path(internal)} {...rest}>{children}</Link>;
}

export function Crumbs({ items }) {
  return (
    <nav className="crumbs" aria-label="Você está em">
      {items.map((it, i) => (
        <span key={i}>
          {it.to ? <Link to={it.to}>{it.label}</Link> : <span aria-current="page">{it.label}</span>}
          {i < items.length - 1 && <span aria-hidden="true"> &gt; </span>}
        </span>
      ))}
    </nav>
  );
}

export function Qty({ value, max, onChange, small, label = 'Quantidade' }) {
  return (
    <div className={`qty${small ? ' sm' : ''}`} role="group" aria-label={label}>
      <button type="button" onClick={() => onChange(value - 1)} disabled={value <= 1} aria-label="Diminuir"><Icon.Minus /></button>
      <span data-testid="qty-value" aria-live="polite">{value}</span>
      <button type="button" onClick={() => onChange(value + 1)} disabled={value >= max} aria-label="Aumentar"><Icon.Plus /></button>
    </div>
  );
}

export function Overlay({ onClose }) {
  return <div className="overlay" onClick={onClose} aria-hidden="true" />;
}

export function useEscape(active, onClose) {
  useEffect(() => {
    if (!active) return undefined;
    const onKey = (e) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = prev; };
  }, [active, onClose]);
}

export function Drawer({ open, onClose, side = 'right', title, children, footer, testId }) {
  useEscape(open, onClose);
  if (!open) return null;
  return (
    <>
      <Overlay onClose={onClose} />
      <aside className={`drawer ${side}`} role="dialog" aria-modal="true" aria-label={title} data-testid={testId}>
        <div className="drawer-head">
          <h2>{title}</h2>
          <button className="drawer-close" onClick={onClose} aria-label="Fechar"><Icon.Close /></button>
        </div>
        <div className="drawer-body">{children}</div>
        {footer}
      </aside>
    </>
  );
}

// Cálculo de frete por CEP: usa as regras de frete da própria loja (valor final confirmado no checkout).
// Na página do produto, simula com o preço do produto; no carrinho, usa o CEP e a escolha guardados no carrinho.
export function ShippingCalc({ subtotal, mode = 'product' }) {
  const store = useStore();
  const cart = useCart();
  const carriers = store.store.shipping?.carriers || [];
  const inCart = mode === 'cart';
  const quote = inCart ? cart.quote : (cart.cep ? estimateShipping(cart.cep, subtotal, store.store.shipping) : null);

  const submit = (e) => {
    e.preventDefault();
    const v = new FormData(e.currentTarget).get('cep');
    cart.setCep(String(v || ''));
  };

  return (
    <div className={inCart ? 'ship-box' : 'pdp-ship'} data-testid={`shipping-${mode}`}>
      <div className="head"><Icon.Truck /> <span>Meios de envio{carriers.length ? ` · ${carriers.join(', ')}` : ''}</span></div>
      <form className="inline-form" onSubmit={submit}>
        <label className="sr-only" htmlFor={`cep-${mode}`}>Seu CEP</label>
        <input id={`cep-${mode}`} name="cep" className="field" placeholder="Seu CEP" inputMode="numeric" autoComplete="postal-code" maxLength={9}
          defaultValue={formatCep(cart.cep)} key={cart.cep} data-testid={`cep-input-${mode}`} />
        <button className="btn outline" type="submit" data-testid={`cep-submit-${mode}`}>Calcular</button>
      </form>
      <a className="link" href="https://buscacepinter.correios.com.br/app/endereco/index.php" target="_blank" rel="noopener noreferrer" style={{ display: 'inline-block', marginTop: 6 }}>Não sei meu CEP</a>
      {quote?.error && <div className="form-msg err" role="alert">{quote.error}</div>}
      {quote?.options && (
        <ul className="ship-options" data-testid={`ship-options-${mode}`}>
          {quote.options.map((o) => {
            const on = inCart && cart.shippingOption?.name === o.name;
            const content = (
              <>
                <div><strong>{o.name}</strong>{o.days && <small>{o.days}</small>}</div>
                <strong>{o.price === 0 ? 'Grátis' : formatPrice(o.price)}</strong>
              </>
            );
            return (
              <li key={o.name}>
                {inCart ? (
                  <label className={on ? 'on' : ''}>
                    <input type="radio" name="ship" checked={on} onChange={() => cart.setShippingChoice(o.name)} />
                    {content}
                  </label>
                ) : <label style={{ gridTemplateColumns: '1fr auto', cursor: 'default' }}>{content}</label>}
              </li>
            );
          })}
        </ul>
      )}
      {quote?.options && <div className="ship-note">Valores estimados pelas regras da loja; o frete final é confirmado ao finalizar a compra.</div>}
    </div>
  );
}
