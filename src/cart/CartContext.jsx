// Carrinho no navegador (v1). Nada é reservado aqui: a reserva de estoque acontece só no checkout (fase futura),
// quando o servidor revalida preço, estoque, frete e cupom. O carrinho é reconciliado com o catálogo a cada carga.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { readJSON, writeJSON } from '../lib/storage.js';
import { useStore } from '../store/StoreContext.jsx';
import { estimateShipping, pixPrice } from '../lib/commerce.js';
import { IntegrationPendingError } from '../data/index.js';

const CartContext = createContext(null);

export function CartProvider({ children }) {
  const store = useStore();
  const key = `growise-shop:cart:${store.slug}`;
  const saved = readJSON(key, null);
  const [items, setItems] = useState(() => (Array.isArray(saved) ? saved : saved?.items) || []);
  const [cep, setCep] = useState(() => saved?.cep || '');
  const [shippingChoice, setShippingChoice] = useState(null);
  const [coupon, setCoupon] = useState(null);
  const [couponMsg, setCouponMsg] = useState('');
  const [notices, setNotices] = useState([]);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [added, setAdded] = useState(null); // aviso "Adicionado ao carrinho!" junto ao ícone
  const addedTimer = useRef(null);

  useEffect(() => { writeJSON(key, { items, cep }); }, [key, items, cep]);

  // Reconciliação com o catálogo atual: remove o que sumiu/esgotou, ajusta preço e quantidade máxima.
  useEffect(() => {
    if (store.status !== 'ready') return;
    setItems((current) => {
      const msgs = [];
      const next = [];
      for (const it of current) {
        const product = store.productById(it.productId);
        const variant = product?.variants.find((v) => v.id === it.variantId);
        if (!product || !variant) { msgs.push(`${it.name} não está mais disponível e foi removido do carrinho.`); continue; }
        if (variant.stock === 'out' || variant.maxQty <= 0) { msgs.push(`${product.name} (${variant.size}) esgotou e foi removido.`); continue; }
        let qty = it.qty;
        if (qty > variant.maxQty) { qty = variant.maxQty; msgs.push(`A quantidade de ${product.name} foi ajustada para ${qty}.`); }
        if (product.price !== it.price) msgs.push(`O preço de ${product.name} foi atualizado.`);
        next.push({ ...it, qty, price: product.price, compareAtPrice: product.compareAtPrice, name: product.name, maxQty: variant.maxQty, image: pickImage(product, variant.color) });
      }
      if (msgs.length) setNotices(msgs);
      return next;
    });
  }, [store.status, store.productById]);

  const add = useCallback((product, variant, qty = 1) => {
    setItems((current) => {
      const idx = current.findIndex((i) => i.variantId === variant.id);
      if (idx >= 0) {
        const copy = [...current];
        copy[idx] = { ...copy[idx], qty: Math.min(copy[idx].qty + qty, variant.maxQty) };
        return copy;
      }
      return [...current, {
        productId: product.id, variantId: variant.id, name: product.name, size: variant.size, color: variant.color,
        price: product.price, compareAtPrice: product.compareAtPrice, qty: Math.min(qty, variant.maxQty), maxQty: variant.maxQty,
        image: pickImage(product, variant.color), productSlug: product.slug, multiColor: product.colors.length > 1, multiSize: product.sizes.length > 1,
      }];
    });
    clearTimeout(addedTimer.current);
    setAdded({ name: product.name, size: variant.size, color: variant.color, image: pickImage(product, variant.color), price: product.price, qty, compareAtPrice: product.compareAtPrice });
    addedTimer.current = setTimeout(() => setAdded(null), 5000);
  }, []);

  const update = useCallback((variantId, qty) => {
    setItems((current) => current.map((i) => (i.variantId === variantId ? { ...i, qty: Math.max(1, Math.min(qty, i.maxQty)) } : i)));
  }, []);
  const remove = useCallback((variantId) => setItems((current) => current.filter((i) => i.variantId !== variantId)), []);
  const clear = useCallback(() => setItems([]), []);

  const applyCoupon = useCallback(async (code) => {
    setCouponMsg('');
    if (!String(code || '').trim()) { setCouponMsg('Digite o código do cupom.'); return; }
    try {
      const c = await store.source.validateCoupon(store.slug, code);
      if (!c) { setCoupon(null); setCouponMsg('Cupom inválido ou expirado.'); return; }
      setCoupon(c);
      setCouponMsg(`Cupom ${c.code} aplicado${c.label ? `: ${c.label}` : ''}.`);
    } catch (e) {
      setCoupon(null);
      setCouponMsg(e instanceof IntegrationPendingError ? 'Os cupons serão validados na etapa de checkout.' : 'Não foi possível validar o cupom agora.');
    }
  }, [store.source, store.slug]);

  const value = useMemo(() => {
    const count = items.reduce((s, i) => s + i.qty, 0);
    const subtotal = items.reduce((s, i) => s + i.qty * i.price, 0);
    const discount = coupon ? Math.min(subtotal, coupon.kind === 'percent' ? Math.round(subtotal * coupon.value) / 100 : Number(coupon.value) || 0) : 0;
    const quote = cep ? estimateShipping(cep, subtotal - discount, store.store?.shipping) : null;
    const option = quote?.options ? (quote.options.find((o) => o.name === shippingChoice) || quote.options[0]) : null;
    const shipping = option ? option.price : null;
    const total = subtotal - discount + (shipping || 0);
    const pixTotal = pixPrice(subtotal - discount, store.store?.payments);
    return {
      items, count, subtotal, discount, coupon, couponMsg, applyCoupon, removeCoupon: () => { setCoupon(null); setCouponMsg(''); },
      cep, setCep, quote, shippingOption: option, setShippingChoice, shipping, total,
      pixTotal: pixTotal != null ? pixTotal + (shipping || 0) : null,
      add, update, remove, clear, notices, dismissNotices: () => setNotices([]),
      drawerOpen, setDrawerOpen, added, dismissAdded: () => setAdded(null),
    };
  }, [items, coupon, couponMsg, applyCoupon, cep, shippingChoice, store.store, add, update, remove, clear, notices, drawerOpen, added]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

function pickImage(product, color) {
  return (product.images.find((i) => i.color === color) || product.images[0] || {}).url || null;
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart fora do CartProvider');
  return ctx;
}
