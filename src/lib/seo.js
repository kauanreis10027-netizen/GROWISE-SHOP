import { useEffect } from 'react';

function setMeta(attr, key, content) {
  if (!content) return;
  let el = document.head.querySelector(`meta[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

// Título e metadados por página (o pré-render para SEO/WhatsApp entra junto com a integração real).
export function usePageMeta({ title, description, image, themeColor }) {
  useEffect(() => {
    if (title) document.title = title;
    setMeta('name', 'description', description);
    setMeta('property', 'og:title', title);
    setMeta('property', 'og:description', description);
    if (image && !image.startsWith('data:')) setMeta('property', 'og:image', image);
    setMeta('name', 'theme-color', themeColor);
  }, [title, description, image, themeColor]);
}

// Ícone da aba (favicon) com a marca da loja acessada. Com logo: o próprio logo (recortado em círculo
// quando a loja escolheu logo redondo). Sem logo: a inicial da loja na cor principal. Nunca um ícone fixo.
function setIcon(href) {
  let el = document.head.querySelector('link[rel="icon"]');
  if (!el) { el = document.createElement('link'); el.setAttribute('rel', 'icon'); document.head.appendChild(el); }
  el.setAttribute('href', href);
  let apple = document.head.querySelector('link[rel="apple-touch-icon"]');
  if (!apple) { apple = document.createElement('link'); apple.setAttribute('rel', 'apple-touch-icon'); document.head.appendChild(apple); }
  apple.setAttribute('href', href);
}
const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export function initialIcon(name, bg = '#111111', fg = '#ffffff') {
  const ch = (String(name || '').trim().charAt(0) || 'L').toUpperCase();
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><circle cx="32" cy="32" r="32" fill="${esc(bg)}"/><text x="32" y="43" font-family="Arial,sans-serif" font-size="32" font-weight="700" text-anchor="middle" fill="${esc(fg)}">${esc(ch)}</text></svg>`;
  return 'data:image/svg+xml,' + encodeURIComponent(svg);
}
export function useStoreIcon({ name, logoUrl, round, bg, fg }) {
  useEffect(() => {
    if (!logoUrl) { setIcon(initialIcon(name, bg, fg)); return undefined; }
    let alive = true;
    setIcon(logoUrl);
    // desenha o logo num quadrado de 128px (contido, sem distorcer; em círculo se for o caso)
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (!alive) return;
      try {
        const S = 128; const cv = document.createElement('canvas'); cv.width = S; cv.height = S;
        const ctx = cv.getContext('2d');
        if (round) { ctx.beginPath(); ctx.arc(S / 2, S / 2, S / 2, 0, Math.PI * 2); ctx.closePath(); ctx.fillStyle = '#ffffff'; ctx.fill(); ctx.clip(); }
        const k = round ? Math.max(S / img.width, S / img.height) : Math.min(S / img.width, S / img.height);
        const w = img.width * k; const h = img.height * k;
        ctx.drawImage(img, (S - w) / 2, (S - h) / 2, w, h);
        setIcon(cv.toDataURL('image/png'));
      } catch { /* imagem sem permissão de leitura: fica o link direto do logo */ }
    };
    img.src = logoUrl;
    return () => { alive = false; };
  }, [name, logoUrl, round, bg, fg]);
}
