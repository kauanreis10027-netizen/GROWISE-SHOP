import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { Link } from '../../../lib/router.jsx';
import { useStore } from '../../../store/StoreContext.jsx';
import { useCart } from '../../../cart/CartContext.jsx';
import { formatPrice, discountPercent } from '../../../lib/format.js';
import { pixPrice } from '../../../lib/commerce.js';
import { productPath } from '../../../data/contract.js';
import { Overlay, Qty, useEscape } from './ui.jsx';
import { Icon } from './Icons.jsx';

// ---------- Seleção de variação (cor × tamanho), respeitando exatamente as variantes do CONTROL ----------
export function useVariantSelection(product) {
  const firstColor = (product.colors.find((c) => product.variants.some((v) => v.color === c.name && v.stock !== 'out')) || product.colors[0])?.name;
  const [color, setColor] = useState(firstColor);
  const [size, setSize] = useState(() => {
    const avail = product.variants.filter((v) => v.color === firstColor && v.stock !== 'out');
    return avail.length === 1 || product.sizes.length === 1 ? (avail[0]?.size ?? null) : null;
  });
  const [qty, setQty] = useState(1);
  const [error, setError] = useState('');

  const variantFor = useCallback((c, s) => product.variants.find((v) => v.color === c && v.size === s), [product.variants]);
  const selected = size ? variantFor(color, size) : null;
  const maxQty = selected && selected.stock !== 'out' ? selected.maxQty : 1;
  useEffect(() => { if (qty > maxQty) setQty(Math.max(1, maxQty)); }, [maxQty, qty]);

  const pickColor = (c) => {
    setColor(c); setError('');
    const v = size ? variantFor(c, size) : null;
    if (!v || v.stock === 'out') {
      const avail = product.variants.filter((x) => x.color === c && x.stock !== 'out');
      setSize(avail.length === 1 ? avail[0].size : null);
    }
  };
  const pickSize = (s) => { setSize(s); setError(''); };

  const validate = () => {
    if (product.stock === 'out') { setError('Produto esgotado.'); return null; }
    if (!size) { setError('Selecione um tamanho.'); return null; }
    if (!selected || selected.stock === 'out') { setError('Esta combinação está esgotada.'); return null; }
    setError('');
    return selected;
  };

  return { color, size, qty, setQty, error, selected, maxQty, variantFor, pickColor, pickSize, validate };
}

export function VariantOptions({ product, sel }) {
  const colorAvailable = (c) => product.variants.some((v) => v.color === c && v.stock !== 'out');
  const showColors = product.colors.length > 1 || (product.colors[0] && product.colors[0].name !== 'Única');
  const showSizes = !(product.sizes.length === 1 && /^(u|único|unico|única)$/i.test(product.sizes[0]));
  return (
    <>
      {showColors && (
        <div className="opt">
          <div className="opt-label">Cor: <strong data-testid="selected-color">{sel.color}</strong></div>
          <div className="colors" role="radiogroup" aria-label="Cor">
            {product.colors.map((c) => (
              <button key={c.name} type="button" role="radio" aria-checked={c.name === sel.color} title={c.name}
                aria-label={`${c.name}${colorAvailable(c.name) ? '' : ' (esgotada)'}`}
                className={`color${c.name === sel.color ? ' on' : ''}${colorAvailable(c.name) ? '' : ' out'}`} onClick={() => sel.pickColor(c.name)}>
                <span style={{ background: c.hex }} />
              </button>
            ))}
          </div>
        </div>
      )}
      {showSizes && (
        <div className="opt">
          <div className="opt-label">Tamanho: <strong>{sel.size || 'selecione'}</strong></div>
          <div className="sizes" role="radiogroup" aria-label="Tamanho">
            {product.sizes.map((s) => {
              const v = sel.variantFor(sel.color, s);
              const out = !v || v.stock === 'out';
              return (
                <button key={s} type="button" role="radio" aria-checked={s === sel.size} className={`size${s === sel.size ? ' on' : ''}`} disabled={out}
                  onClick={() => sel.pickSize(s)} aria-label={`Tamanho ${s}${out ? ' (esgotado)' : ''}`} data-testid={`size-${s}`}>{s}</button>
              );
            })}
          </div>
        </div>
      )}
    </>
  );
}

export function variantStockText(v) {
  if (!v) return null;
  if (v.stock === 'out') return 'Esgotado';
  if (v.stock === 'low') return `Últimas unidades${v.maxQty ? ` · ${v.maxQty} em estoque` : ''}`;
  return 'Em estoque';
}

// ---------- Compra rápida (abre ao clicar em COMPRAR num card com mais de uma variação) ----------
const QuickBuyContext = createContext({ open: () => {} });
export const useQuickBuy = () => useContext(QuickBuyContext);

export function QuickBuyProvider({ children }) {
  const [product, setProduct] = useState(null);
  const value = useMemo(() => ({ open: setProduct }), []);
  return (
    <QuickBuyContext.Provider value={value}>
      {children}
      {product && <QuickBuyModal key={product.id} product={product} onClose={() => setProduct(null)} />}
    </QuickBuyContext.Provider>
  );
}

function QuickBuyModal({ product, onClose }) {
  const store = useStore();
  const cart = useCart();
  const sel = useVariantSelection(product);
  useEscape(true, onClose);
  const off = discountPercent(product.price, product.compareAtPrice);
  const pix = pixPrice(product.price, store.store.payments);
  const img = product.images.find((i) => i.color === sel.color) || product.images[0];

  const add = () => {
    const v = sel.validate();
    if (!v) return;
    cart.add(product, v, sel.qty);
    onClose();
  };

  return (
    <div className="modal-wrap">
      <Overlay onClose={onClose} />
      <div className="modal" role="dialog" aria-modal="true" aria-label={`Comprar ${product.name}`} data-testid="quick-buy">
        <button className="close" onClick={onClose} aria-label="Fechar"><Icon.Close /></button>
        <div className="modal-img">{img && <img src={img.url} alt={img.alt || product.name} />}</div>
        <div>
          <h2>{product.name}</h2>
          {off > 0 && <div className="pdp-off">-{off}% OFF</div>}
          <div className="pdp-prices">
            <span className="price-now">{formatPrice(product.price)}</span>
            {product.compareAtPrice && <s className="price-was" style={{ fontSize: 15 }}>{formatPrice(product.compareAtPrice)}</s>}
          </div>
          {pix != null && <div className="pdp-pix">{formatPrice(pix)} <small>com Pix</small></div>}
          <VariantOptions product={product} sel={sel} />
          {sel.selected && <div className="stock-line">{variantStockText(sel.selected)}</div>}
          <div className="buy">
            <Qty value={sel.qty} max={Math.max(1, sel.maxQty)} onChange={(v) => sel.setQty(Math.max(1, Math.min(v, Math.max(1, sel.maxQty))))} />
            <button className="btn" onClick={add} data-testid="quick-add">Comprar</button>
          </div>
          {sel.error && <div className="notice pdp-err" role="alert">{sel.error}</div>}
          <Link to={store.path(productPath(product))} className="link" style={{ display: 'inline-block', marginTop: 12 }} onClick={onClose}>Ver detalhes do produto</Link>
        </div>
      </div>
    </div>
  );
}
