// Desempenho da loja: conta as visitas (página e produto vistos, de onde veio, celular ou computador).
// Não guarda nome, e-mail nem IP: só um código aleatório por aparelho. Robôs e a prévia do painel não contam.
import { config } from './env.js';

const BOT = /bot|crawl|spider|slurp|facebookexternalhit|whatsapp|preview|headless|lighthouse|pingdom|monitor/i;
function visitorId() {
  try {
    let v = localStorage.getItem('growise-shop:vid');
    if (!v || !/^[0-9a-f-]{36}$/.test(v)) { v = crypto.randomUUID(); localStorage.setItem('growise-shop:vid', v); }
    return v;
  } catch { return null; }
}
// de onde a pessoa veio: guardado no início da visita (as páginas seguintes não têm mais essa informação)
function origin() {
  try {
    const saved = sessionStorage.getItem('growise-shop:src');
    if (saved) return JSON.parse(saved);
    let ref = '';
    try { const h = new URL(document.referrer).hostname; if (h && h !== location.hostname) ref = h.slice(0, 120); } catch { /* sem origem */ }
    const utm = (new URLSearchParams(location.search).get('utm_source') || '').slice(0, 60);
    const o = { ref, utm };
    sessionStorage.setItem('growise-shop:src', JSON.stringify(o));
    return o;
  } catch { return { ref: '', utm: '' }; }
}
const device = () => { const w = Math.min(window.innerWidth || 0, screen?.width || 9999); return w < 768 ? 'celular' : w < 1100 && 'ontouchstart' in window ? 'tablet' : 'computador'; };
const KINDS = { produto: 'produto', categoria: 'categoria', produtos: 'produtos', carrinho: 'carrinho', checkout: 'checkout', pedido: 'pedido', 'minha-conta': 'conta' };

export function trackVisit(segments) {
  try {
    const slug = (segments[0] || '').toLowerCase();
    if (!slug || slug === '__preview' || navigator.webdriver || BOT.test(navigator.userAgent || '') || config.dataSource !== 'supabase' || slug === 'demo') return;
    const vid = visitorId(); if (!vid) return;
    const kind = segments.length === 1 ? 'inicio' : KINDS[segments[1]] || 'outra';
    const o = origin();
    const body = JSON.stringify({ action: 'visit', slug, kind, product_id: kind === 'produto' ? segments[2] || '' : '', ref: o.ref, utm: o.utm, device: device(), visitor: vid });
    fetch(`${config.supabaseUrl}/functions/v1/shop-public`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body, keepalive: true }).catch(() => {});
  } catch { /* nunca atrapalha a loja */ }
}
