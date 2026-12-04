import { useEffect, useRef, useState } from 'react';
import { Link } from '../../../lib/router.jsx';
import { useStore } from '../../../store/StoreContext.jsx';
import { useCart } from '../../../cart/CartContext.jsx';
import { formatPrice, discountPercent } from '../../../lib/format.js';
import { pixPrice, installmentPlan } from '../../../lib/commerce.js';
import { productPath } from '../../../data/contract.js';
import { useQuickBuy } from './QuickBuy.jsx';
import { Icon } from './Icons.jsx';

export function stockText(product) {
  if (product.stock === 'out') return 'Esgotado';
  if (product.stock === 'low') return 'Últimas unidades';
  return 'Em estoque';
}

export function Labels({ product }) {
  const off = discountPercent(product.price, product.compareAtPrice);
  return (
    <div className="labels">
      {product.stock === 'out' ? <span className="label">Esgotado</span>
        : off > 0 ? <span className="label">{off}% OFF</span> : null}
    </div>
  );
}

// Card de produto no padrão de loja comercial: foto 1:1, nome em 2 linhas, % OFF, preço, preço "de",
// preço no Pix, parcelamento, botão COMPRAR e disponibilidade.
export function ProductCard({ product }) {
  const store = useStore();
  const cart = useCart();
  const quick = useQuickBuy();
  const payments = store.store.payments;
  const off = discountPercent(product.price, product.compareAtPrice);
  const pix = pixPrice(product.price, payments);
  const inst = installmentPlan(product.price, payments);
  const out = product.stock === 'out';
  const href = store.path(productPath(product));
  const [img, alt] = [product.images[0], product.images.find((i, idx) => idx > 0 && i.color === product.images[0]?.color)];

  const buy = () => {
    const avail = product.variants.filter((v) => v.stock !== 'out');
    if (avail.length === 1) cart.add(product, avail[0], 1);
    else quick.open(product);
  };

  return (
    <article className={`card${out ? ' is-out' : ''}`} data-testid="product-card">
      <Link to={href} className="card-media" aria-label={product.name}>
        {img && <img src={img.url} alt={img.alt || product.name} loading="lazy" />}
        {alt && <img className="alt" src={alt.url} alt="" loading="lazy" />}
        <Labels product={product} />
        {product.demo && <span className="ex-badge" data-edit="produtos" title="Produto de exemplo: some quando você coloca os seus na loja">Exemplo</span>}
      </Link>
      <div className="card-body">
        <Link to={href} className="card-name" data-testid="card-name">{product.name}</Link>
        <div className="card-off">{off > 0 ? `-${off}% OFF` : ''}</div>
        <div className="card-prices">
          <span className="price-now" data-testid="card-price">{formatPrice(product.price)}</span>
          {product.compareAtPrice && <s className="price-was">{formatPrice(product.compareAtPrice)}</s>}
        </div>
        {pix != null && <div className="price-pix" data-testid="card-pix">{formatPrice(pix)} <span>com Pix</span></div>}
        {inst && <div className="card-inst">{inst.count} x de {formatPrice(inst.value)}</div>}
        <div className="card-actions">
          {out ? <button className="btn" disabled>Esgotado</button>
            : <button className="btn" onClick={buy} data-testid="card-buy">Comprar <Icon.Cart /></button>}
          <span className="card-stock" data-testid="card-stock">{out ? '' : stockText(product)}</span>
        </div>
      </div>
    </article>
  );
}

const outLast = (list) => [...list].sort((a, b) => (a.stock === 'out') - (b.stock === 'out'));

export function ProductGrid({ products }) {
  return (
    <div className="grid" data-testid="product-grid">
      {outLast(products).map((p) => <ProductCard key={p.id} product={p} />)}
    </div>
  );
}

export function ProductList({ products }) {
  return (
    <div className="list-grid" data-testid="product-list">
      {outLast(products).map((p) => <ProductCard key={p.id} product={p} />)}
    </div>
  );
}

// Vitrine em carrossel horizontal com setas externas (5 cards por linha no desktop, ~2 no celular).
export function ProductRail({ products, label }) {
  const track = useRef(null);
  const [edges, setEdges] = useState({ start: true, end: false });
  const update = () => {
    const el = track.current;
    if (!el) return;
    setEdges({ start: el.scrollLeft <= 2, end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 2 });
  };
  useEffect(() => {
    update();
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, [products.length]);
  const go = (dir) => {
    const el = track.current;
    if (el) el.scrollBy({ left: dir * el.clientWidth, behavior: 'smooth' });
  };
  return (
    <div className={`rail${edges.start && edges.end ? ' no-scroll' : ''}`} data-testid="product-rail">
      <button className="rail-arrow prev" onClick={() => go(-1)} disabled={edges.start} aria-label={`Anteriores: ${label}`}><Icon.Left /></button>
      <div className="rail-track" ref={track} onScroll={update}>
        {outLast(products).map((p) => <ProductCard key={p.id} product={p} />)}
      </div>
      <button className="rail-arrow next" onClick={() => go(1)} disabled={edges.end} aria-label={`Próximos: ${label}`}><Icon.Right /></button>
    </div>
  );
}
