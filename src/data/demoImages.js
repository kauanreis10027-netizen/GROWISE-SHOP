// Imagens ILUSTRATIVAS em SVG para a loja de demonstração (sem fotos ou marcas de terceiros, funcionam offline).
// Na integração real, logotipo, banners e fotos vêm do que o lojista publicou no CONTROL.

const SHAPES = {
  tee: 'M130 95 L175 75 Q200 92 225 75 L270 95 L325 150 L290 185 L265 165 L265 410 L135 410 L135 165 L110 185 L75 150 Z',
  polo: 'M130 95 L178 74 L200 118 L222 74 L270 95 L325 150 L290 185 L265 165 L265 410 L135 410 L135 165 L110 185 L75 150 Z',
  shirt: 'M128 92 L178 72 L200 108 L222 72 L272 92 L318 290 L285 298 L262 170 L264 370 L136 370 L138 170 L115 298 L82 290 Z',
  hoodie: 'M130 100 Q150 60 200 58 Q250 60 270 100 L322 160 L336 300 L300 305 L282 200 L278 400 L122 400 L118 200 L100 305 L64 300 L78 160 Z',
  jacket: 'M126 92 L176 70 L200 120 L224 70 L274 92 L326 160 L338 330 L302 334 L284 200 L282 400 L118 400 L116 200 L98 334 L62 330 L74 160 Z',
  pants: 'M140 70 L260 70 L278 430 L222 430 L200 170 L178 430 L122 430 Z',
  shorts: 'M135 140 L265 140 L285 340 L215 350 L200 230 L185 350 L115 340 Z',
  cap: 'M110 260 Q110 150 200 145 Q290 150 290 260 Z M280 255 L355 275 Q350 292 300 290 L280 285 Z',
  sneaker: 'M70 300 L95 230 Q130 225 160 245 L220 250 Q300 255 330 290 L335 320 L70 320 Z',
  bag: 'M120 170 L280 170 L295 400 L105 400 Z M160 170 Q160 110 200 110 Q240 110 240 170',
};

function shade(hex, amt) {
  const n = parseInt(hex.replace('#', ''), 16);
  const c = (v) => Math.max(0, Math.min(255, v));
  return '#' + ((1 << 24) + (c((n >> 16) + amt) << 16) + (c(((n >> 8) & 255) + amt) << 8) + c((n & 255) + amt)).toString(16).slice(1);
}
const uri = (svg) => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);

// Foto de produto quadrada, fundo cinza de estúdio (como as fotos de vitrine de roupas).
export function productPhoto(shape, color, variant = 0) {
  const path = SHAPES[shape] || SHAPES.tee;
  const dark = shade(color, -30), light = shade(color, 24);
  const bg = variant === 1 ? '#bdbcb8' : '#c9c8c4';
  const t = variant === 1 ? 'translate(250 250) rotate(-8) scale(1.08) translate(-200 -245)' : 'translate(50 30)';
  return uri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 500 500"><defs>
<radialGradient id="b" cx=".5" cy=".42" r=".75"><stop offset="0" stop-color="${shade(bg, 18)}"/><stop offset="1" stop-color="${shade(bg, -22)}"/></radialGradient>
<linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${light}"/><stop offset="1" stop-color="${dark}"/></linearGradient></defs>
<rect width="500" height="500" fill="url(#b)"/>
<g transform="${t}"><path d="${path}" transform="translate(4 8)" fill="#000" opacity=".18"/><path d="${path}" fill="url(#g)" stroke="${dark}" stroke-width="2" stroke-linejoin="round"/></g></svg>`);
}

// Imagem do círculo de categoria.
export function categoryIcon(shape, color = '#f2f2f2') {
  const path = SHAPES[shape] || SHAPES.tee;
  return uri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400"><rect width="400" height="400" fill="#111"/>
<g transform="translate(200 205) scale(.72) translate(-200 -250)"><path d="${path}" fill="${color}" stroke="#000" stroke-width="3"/></g></svg>`);
}

// Banner promocional "arte pronta" (o lojista sobe a arte já com o texto, como nas lojas de referência).
export function bannerArt({ w = 1280, h = 870, kicker, title, subtitle, note, shapes = [], tone = 'dark', align = 'left' }) {
  const bg = tone === 'dark' ? '#0d0d0d' : '#f1f0ec';
  const fg = tone === 'dark' ? '#ffffff' : '#0d0d0d';
  const x = align === 'center' ? w / 2 : Math.round(w * 0.07);
  const anchor = align === 'center' ? 'middle' : 'start';
  const big = Math.round(h * 0.17);
  const items = shapes.map((s, i) => `<g transform="translate(${s.x} ${s.y}) scale(${s.s}) rotate(${s.r || 0} 200 250)"><path d="${SHAPES[s.shape]}" fill="${s.color}" stroke="${shade(s.color, -40)}" stroke-width="3"/></g>`).join('');
  return uri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" preserveAspectRatio="xMidYMid slice">
<rect width="${w}" height="${h}" fill="${bg}"/>
<path d="M${w * 0.62} 40 H${w - 40} V${h * 0.28}" fill="none" stroke="${fg}" stroke-opacity=".5" stroke-width="3"/>
<path d="M40 ${h * 0.7} V${h - 40} H${w * 0.3}" fill="none" stroke="${fg}" stroke-opacity=".35" stroke-width="3"/>
${items}
<text x="${x}" y="${h * 0.3}" text-anchor="${anchor}" font-family="Inter,Arial,sans-serif" font-size="${Math.round(h * 0.035)}" font-weight="700" letter-spacing="6" fill="${fg}">${kicker || ''}</text>
<text x="${x}" y="${h * 0.3 + big * 1.05}" text-anchor="${anchor}" font-family="Impact,'Arial Narrow',Arial,sans-serif" font-size="${big}" font-weight="900" fill="${fg}">${title || ''}</text>
<text x="${x}" y="${h * 0.3 + big * 1.05 + h * 0.08}" text-anchor="${anchor}" font-family="Inter,Arial,sans-serif" font-size="${Math.round(h * 0.045)}" font-weight="600" fill="${fg}">${subtitle || ''}</text>
${note ? `<rect x="${align === 'center' ? x - w * 0.2 : x}" y="${h * 0.78}" width="${w * 0.4}" height="${h * 0.075}" fill="${fg}"/><text x="${align === 'center' ? x : x + w * 0.2}" y="${h * 0.828}" text-anchor="middle" font-family="Inter,Arial,sans-serif" font-size="${Math.round(h * 0.036)}" font-weight="800" fill="${bg}">${note}</text>` : ''}
</svg>`);
}

export function logoImage(text, color = '#ffffff') {
  const width = text.length * 40;
  return uri(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="64" viewBox="0 0 ${width} 64"><text x="0" y="48" textLength="${width}" lengthAdjust="spacingAndGlyphs" font-family="Inter, Helvetica, Arial, sans-serif" font-size="46" font-weight="900" fill="${color}">${text}</text></svg>`);
}
