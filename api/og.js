// GROWISE SHOP · prévia do link (WhatsApp, Instagram, Facebook, Telegram, Google…)
// Esses robôs não rodam JavaScript, então não enxergam a loja (que é montada no navegador).
// O vercel.json manda SÓ os robôs para cá; aqui devolvemos um HTML pequeno com título, descrição e imagem
// da loja (ou do produto), lidos da vitrine PUBLICADA. Pessoas continuam indo direto para o site normal.
const SUPA = process.env.VITE_SUPABASE_URL || 'https://bhndakkaewlgwqaeijsi.supabase.co';
const BUCKET = process.env.VITE_SHOP_PUBLIC_BUCKET || 'shop-public';
const SITE = 'https://growiseshop.vercel.app';
const SLUG_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const img = (p) => (p && typeof p === 'string' && !/^https?:/.test(p) ? `${SUPA}/storage/v1/object/public/${BUCKET}/${p.split('/').map(encodeURIComponent).join('/')}` : null);
const brl = (n) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(Number(n) || 0);

async function shop(body) {
  const r = await fetch(`${SUPA}/functions/v1/shop-public`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  if (!r.ok) return null;
  const j = await r.json().catch(() => null);
  return j && j.ok ? j.data : null;
}

function page({ title, description, image, url, type = 'website', siteName }) {
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${esc(url)}">
<meta property="og:type" content="${type}">
<meta property="og:site_name" content="${esc(siteName)}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${esc(url)}">
<meta property="og:locale" content="pt_BR">
${image ? `<meta property="og:image" content="${esc(image)}"><meta property="og:image:alt" content="${esc(title)}"><meta name="twitter:image" content="${esc(image)}">` : ''}
<meta name="twitter:card" content="${image ? 'summary_large_image' : 'summary'}">
<meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${esc(description)}">
</head><body><h1>${esc(title)}</h1><p>${esc(description)}</p><a href="${esc(url)}">Abrir a loja</a></body></html>`;
}

export default async function handler(req, res) {
  const path = String(req.query.path || '').replace(/^\/+/, '');
  const seg = path.split(/[/?#]/).filter(Boolean);
  const slug = (seg[0] || '').toLowerCase();
  const url = `${SITE}/${path}`;
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'public, s-maxage=600, stale-while-revalidate=3600');
  if (!SLUG_RE.test(slug) || slug.length > 40) {
    return res.status(200).send(page({ title: 'GROWISE SHOP', description: 'Lojas virtuais criadas com GROWISE SHOP.', url: SITE, siteName: 'GROWISE SHOP' }));
  }
  const data = await shop({ action: 'storefront', slug }).catch(() => null);
  if (!data) return res.status(404).send(page({ title: 'Loja não encontrada', description: 'Esta loja não está disponível no momento.', url, siteName: 'GROWISE SHOP' }));
  const c = data.config || {};
  const name = data.store?.name || 'Loja virtual';
  const about = c.seo?.description || c.footer?.about || `Compre online na ${name}.`;
  const banner = (c.banners || []).find((b) => b && b.enabled !== false && b.imagePath);
  const storeImage = img(banner?.imagePath) || img(c.identity?.logoPath) || img(banner?.posterPath);

  // página de produto: /<loja>/produto/<id>/<nome>
  if (seg[1] === 'produto' && UUID_RE.test(seg[2] || '')) {
    const p = (data.products || []).find((x) => x.id === seg[2]) || await shop({ action: 'product', slug, product_id: seg[2] }).catch(() => null);
    if (p) {
      const desc = [brl(p.price), p.description ? String(p.description).replace(/\s+/g, ' ').slice(0, 150) : about].join(' · ');
      return res.status(200).send(page({ title: `${p.name} | ${name}`, description: desc, image: img(p.images?.[0]?.path) || storeImage, url, type: 'product', siteName: name }));
    }
  }
  return res.status(200).send(page({ title: c.seo?.title || name, description: about, image: storeImage, url, siteName: name }));
}
