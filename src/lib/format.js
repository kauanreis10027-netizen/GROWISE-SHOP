const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

export function formatPrice(value) {
  const n = Number(value);
  return Number.isFinite(n) ? brl.format(n) : '';
}

export function installments(value, max = 6, minParcel = 30) {
  const n = Number(value);
  if (!Number.isFinite(n) || n <= 0) return null;
  const count = Math.max(1, Math.min(max, Math.floor(n / minParcel)));
  if (count < 2) return null;
  return { count, value: n / count };
}

export function discountPercent(price, compareAt) {
  const p = Number(price), c = Number(compareAt);
  if (!Number.isFinite(p) || !Number.isFinite(c) || c <= p) return 0;
  return Math.round((1 - p / c) * 100);
}

export function slugify(text) {
  return String(text || '')
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

export function onlyDigits(s) {
  return String(s || '').replace(/\D/g, '');
}

export function whatsappLink(phone, text) {
  let digits = onlyDigits(phone);
  if (!digits) return null;
  if (digits.length <= 11) digits = '55' + digits;
  return `https://wa.me/${digits}${text ? `?text=${encodeURIComponent(text)}` : ''}`;
}
