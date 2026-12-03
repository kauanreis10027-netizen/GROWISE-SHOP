// Frete por tabela da loja (Etapa 5.2). Mesma regra do servidor (app_private.shop_shipping_quote):
// a tela mostra o valor, mas quem decide o frete do pedido é sempre o banco.
const norm = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

export function shippingMethods(table) {
  const t = table || {};
  return {
    pickup: t.pickup?.enabled !== false,
    delivery: !!(t.national?.enabled || (t.regions || []).some((r) => r.enabled !== false && (r.ufs || []).length)),
  };
}

export function quoteShipping(table, method, uf, city, itemsTotal) {
  const t = table || {};
  if (method === 'retirada') {
    if (t.pickup?.enabled === false) return { ok: false, reason: 'pickup_disabled' };
    return { ok: true, price: 0, label: 'Retirada na loja', days: t.pickup?.days || null };
  }
  if (!uf) return { ok: false, reason: 'need_address' };
  const regions = [...(t.regions || [])].sort((a, b) => ((b.cities || []).length > 0) - ((a.cities || []).length > 0));
  let hit = regions.find((r) => r.enabled !== false && (r.ufs || []).some((u) => String(u).toUpperCase() === String(uf).toUpperCase())
    && (!(r.cities || []).length || r.cities.some((c) => norm(c) === norm(city))));
  if (!hit && t.national?.enabled) hit = { name: 'Entrega para todo o Brasil', price: t.national.price, days: t.national.days };
  if (!hit) return { ok: false, reason: 'no_delivery' };
  const base = Math.round(Number(hit.price || 0) * 100) / 100;
  const free = Number(t.freeAbove) > 0 && itemsTotal >= Number(t.freeAbove);
  const price = free ? 0 : base;
  return { ok: true, price, label: (String(hit.name || '').trim() || 'Entrega') + (free && base > 0 ? ' · frete grátis' : ''), days: String(hit.days || '').trim() || null };
}
