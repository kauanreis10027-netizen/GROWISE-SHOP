// Regras comerciais da vitrine calculadas a partir da configuração DA LOJA (nada fixo por lojista).
import { onlyDigits } from './format.js';

export function pixPrice(price, payments) {
  const pct = Number(payments?.pixDiscountPercent) || 0;
  if (pct <= 0 || pct >= 100) return null;
  return Math.round(price * (100 - pct)) / 100;
}

// Parcelamento sem juros configurado pela loja (o valor final é confirmado no checkout pelo gateway).
export function installmentPlan(price, payments) {
  const max = Math.max(1, Math.floor(Number(payments?.maxInstallments) || 1));
  const min = Math.max(1, Number(payments?.minInstallmentValue) || 5);
  const count = Math.max(1, Math.min(max, Math.floor(price / min)));
  if (count < 2) return null;
  return { count, value: price / count };
}

export function hasFreeShipping(price, shipping) {
  const limit = Number(shipping?.freeShippingAbove);
  return Number.isFinite(limit) && limit > 0 && price >= limit;
}

export function normalizeCep(value) {
  return onlyDigits(value).slice(0, 8);
}

export function formatCep(value) {
  const d = normalizeCep(value);
  return d.length > 5 ? `${d.slice(0, 5)}-${d.slice(5)}` : d;
}

// Estimativa de frete pelas regras cadastradas pela loja (retirada, entrega local por faixa de CEP, frete fixo).
// Integração com transportadoras (Correios/Melhor Envio) é dependência futura; o valor final é confirmado no checkout.
export function estimateShipping(cep, subtotal, shipping) {
  const digits = normalizeCep(cep);
  if (digits.length !== 8) return { error: 'Digite um CEP válido com 8 números.' };
  const options = (shipping?.options || []).filter((o) => {
    const prefixes = String(o.cepPrefixes || '').split(/[,\s]+/).filter(Boolean);
    return !prefixes.length || prefixes.some((p) => digits.startsWith(p));
  }).map((o) => {
    const free = hasFreeShipping(subtotal, shipping) && o.freeEligible !== false && Number(o.price) > 0;
    return { name: o.name, days: o.days || '', price: free ? 0 : Math.max(0, Number(o.price) || 0), wasFree: free };
  });
  if (!options.length) return { error: 'Ainda não entregamos neste CEP. Fale com a loja pelo WhatsApp.' };
  return { cep: formatCep(digits), options: options.sort((a, b) => a.price - b.price) };
}
