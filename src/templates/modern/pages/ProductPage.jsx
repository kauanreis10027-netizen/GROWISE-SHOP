import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from '../../../lib/router.jsx';
import { useStore } from '../../../store/StoreContext.jsx';
import { useCart } from '../../../cart/CartContext.jsx';
import { usePageMeta } from '../../../lib/seo.js';
import { formatPrice, discountPercent } from '../../../lib/format.js';
import { pixPrice, installmentPlan, hasFreeShipping } from '../../../lib/commerce.js';
import { Crumbs, Qty, ShippingCalc } from '../components/ui.jsx';
import { ProductRail, Labels } from '../components/ProductCard.jsx';
import { useVariantSelection, VariantOptions, variantStockText } from '../components/QuickBuy.jsx';
import { Icon } from '../components/Icons.jsx';
import { NotFoundPage } from './NotFoundPage.jsx';

export function ProductPage({ productId }) {
  const store = useStore();
  const cached = store.productById(productId);
  const [fetched, setFetched] = useState(undefined);

  useEffect(() => {
    if (cached) return undefined;
    let alive = true;
    store.source.getProduct(store.slug, productId).then((p) => alive && setFetched(p || null)).catch(() => alive && setFetched(null));
    return () => { alive = false; };
  }, [cached, productId, store.slug, store.source]);

  const product = cached || fetched;
  if (product === undefined) return <div className="wrap" style={{ padding: '40px 15px' }}><div className="skeleton" style={{ height: 480 }} /></div>;
  if (!product) return <NotFoundPage message="Este produto não está disponível na loja." />;
  return <ProductView key={product.id} product={product} />;
}

function PaymentDetails({ price, payments, onClose }) {
  const max = Math.max(1, Math.floor(Number(payments?.maxInstallments) || 1));
  const min = Math.max(1, Number(payments?.minInstallmentValue) || 5);
  const rows = [];
  for (let n = 1; n <= max; n += 1) if (n === 1 || price / n >= min) rows.push(n);
  const pix = pixPrice(price, payments);
  return (
    <div className="notice info" style={{ marginTop: 10 }} data-testid="payment-details">
      {pix != null && <strong>Pix: {formatPrice(pix)} ({payments.pixDiscountPercent}% de desconto)</strong>}
      <span>Cartão de crédito sem juros:</span>
      {rows.map((n) => <span key={n}>{n} x de {formatPrice(price / n)}{n === 1 ? ' à vista' : ''}</span>)}
      <span style={{ color: 'var(--c-muted)' }}>Condições confirmadas pelo intermediador de pagamento ao finalizar a compra.</span>
      <button className="link" onClick={onClose} style={{ justifySelf: 'start' }}>Fechar</button>
    </div>
  );
}

function Gallery({ product, images }) {
  const [idx, setIdx] = useState(0);
  const list = useRef(null);
  useEffect(() => setIdx(0), [images]);
  const main = images[idx] || images[0];
  const scroll = (d) => list.current?.scrollBy({ top: d * 94, left: d * 76, behavior: 'smooth' });
  return (
    <div className="gallery">
      <div className="thumbs">
        {images.length > 5 && <button className="arrow" onClick={() => scroll(-1)} aria-label="Imagens anteriores"><Icon.Up /></button>}
        <div className="thumbs-list" ref={list}>
          {images.map((img, i) => (
            <button key={img.url + i} className={i === idx ? 'on' : ''} onClick={() => setIdx(i)} aria-label={`Imagem ${i + 1}`}><img src={img.url} alt="" /></button>
          ))}
        </div>
        {images.length > 5 && <button className="arrow" onClick={() => scroll(1)} aria-label="Próximas imagens"><Icon.Down /></button>}
      </div>
      <div className="main-photo">
        {main && <img src={main.url} alt={main.alt || product.name} data-testid="main-image" />}
        <Labels product={product} />
      </div>
    </div>
  );
}

function ProductView({ product }) {
  const store = useStore();
  const cart = useCart();
  const sel = useVariantSelection(product);
  const [justAdded, setJustAdded] = useState(false);
  const [showPay, setShowPay] = useState(false);
  const payments = store.store.payments;
  const off = discountPercent(product.price, product.compareAtPrice);
  const pix = pixPrice(product.price, payments);
  const inst = installmentPlan(product.price, payments);
  const out = product.stock === 'out';

  const images = useMemo(() => {
    const own = product.images.filter((i) => i.color === sel.color);
    return [...own, ...product.images.filter((i) => i.color !== sel.color)];
  }, [product.images, sel.color]);

  const related = useMemo(() => {
    const same = store.products.filter((p) => p.id !== product.id && p.category?.slug === product.category?.slug);
    const other = store.products.filter((p) => p.id !== product.id && p.category?.slug !== product.category?.slug && p.stock !== 'out');
    return [...same, ...other].slice(0, 10);
  }, [store.products, product]);

  usePageMeta({ title: `${product.name} | ${store.store.name}`, description: product.description.slice(0, 155), image: product.images[0]?.url });

  const addToCart = () => {
    const v = sel.validate();
    if (!v) return;
    cart.add(product, v, sel.qty);
    setJustAdded(true);
  };

  const crumbs = [{ label: 'Início', to: store.base }, ...(product.category ? [{ label: product.category.name, to: store.path(`categoria/${product.category.slug}`) }] : []), { label: product.name }];
  const t = store.store.texts || {};

  return (
    <div className="wrap">
      <div className="pdp" data-testid="pdp">
        <Gallery product={product} images={images} />
        <div className="pdp-info">
          <Crumbs items={crumbs} />
          {product.brand && product.brand !== 'Outros' && <Link to={store.path(`produtos?marca=${encodeURIComponent(product.brand)}`)} className="pdp-brand" data-testid="pdp-brand">{product.brand}</Link>}
          <h1>{product.name}</h1>
          {off > 0 && <div className="pdp-off">-{off}% OFF</div>}
          <div className="pdp-prices">
            <span className="price-now" data-testid="pdp-price">{formatPrice(product.price)}</span>
            {product.compareAtPrice && <s className="price-was">{formatPrice(product.compareAtPrice)}</s>}
          </div>
          {pix != null && <div className="pdp-pix" data-testid="pdp-pix">{formatPrice(pix)} <small>com Pix</small></div>}
          <div className="pdp-pay">
            {inst && <span><strong>{inst.count} x</strong> de <strong>{formatPrice(inst.value)}</strong> sem juros</span>}
            {pix != null && <span><strong>{payments.pixDiscountPercent}% de desconto</strong> pagando com Pix</span>}
            {hasFreeShipping(product.price, store.store.shipping) && <span><Icon.Truck style={{ width: 15, height: 15, display: 'inline', verticalAlign: '-3px' }} /> Frete grátis neste produto</span>}
            {(!store.store.capabilities || store.store.capabilities.checkout) && <button className="link" onClick={() => setShowPay((v) => !v)} data-testid="payment-toggle">Ver mais detalhes</button>}
          </div>
          {showPay && <PaymentDetails price={product.price} payments={payments} onClose={() => setShowPay(false)} />}

          <VariantOptions product={product} sel={sel} />

          {out ? <div className="stock-line">Produto esgotado no momento</div>
            : sel.selected ? <div className="stock-line" data-testid="stock-msg">{variantStockText(sel.selected)}</div> : null}

          <div className="buy">
            <Qty value={sel.qty} max={Math.max(1, sel.maxQty)} onChange={(v) => sel.setQty(Math.max(1, Math.min(v, Math.max(1, sel.maxQty))))} />
            <button className="btn" onClick={addToCart} disabled={out} data-testid="add-to-cart">{out ? 'Esgotado' : 'Comprar'}</button>
          </div>
          {sel.error && <div className="notice pdp-err" role="alert" data-testid="pdp-error">{sel.error}</div>}
          {justAdded && !sel.error && (
            <div className="added-line" data-testid="added-line">
              <span><Icon.Check /> Você já adicionou este produto.</span>
              <button className="link" onClick={() => cart.setDrawerOpen(true)}>Ver carrinho</button>
            </div>
          )}

          {(!store.store.capabilities || (store.store.shipping?.options || []).length > 0) && <ShippingCalc subtotal={product.price * sel.qty} />}
        </div>
      </div>

      {(product.description || t.exchanges) && (
        <section className="pdp-desc" data-testid="pdp-description">
          {product.description && <><h2>Descrição</h2><p>{product.description}</p></>}
          {t.exchanges && <><h2 style={{ marginTop: 20 }}>Trocas e devoluções</h2><p>{t.exchanges}</p></>}
        </section>
      )}

      {related.length > 0 && (
        <section className="section" style={{ paddingTop: 10 }} data-testid="related">
          <h2 className="section-title">Produtos similares</h2>
          <ProductRail products={related} label="Produtos similares" />
        </section>
      )}
    </div>
  );
}
