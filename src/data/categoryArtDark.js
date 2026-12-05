// Ilustrações das categorias padrão em FUNDO PRETO (400 × 400), usadas na vitrine no lugar das imagens de fábrica
// claras ("padrao-..."). Peças com luz suave por trás para destacar no preto. Desenho próprio da GROWISE.
const DEFS = `<defs>
<radialGradient id="bg" cx="50%" cy="46%" r="62%"><stop offset="0" stop-color="#2e2e30"/><stop offset=".55" stop-color="#121213"/><stop offset="1" stop-color="#000"/></radialGradient>
<linearGradient id="sh" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#000" stop-opacity=".22"/><stop offset=".5" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".26"/></linearGradient>
<filter id="glow" x="-25%" y="-25%" width="150%" height="150%"><feDropShadow dx="0" dy="0" stdDeviation="14" flood-color="#fff" flood-opacity=".22"/></filter>
</defs><rect width="400" height="400" fill="url(#bg)"/>`;
const shadow = (cx, cy, rx, ry = 12) => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="#000" opacity=".6"/>`;
const wrap = (sh, body) => `${DEFS}${sh}<g filter="url(#glow)">${body}</g>`;

const ART = {
  // camiseta branca
  tee: wrap(shadow(200, 345, 120), `
<path d="M152 92 L120 100 L62 140 L88 196 L122 180 L122 330 Q200 342 278 330 L278 180 L312 196 L338 140 L280 100 L248 92 Q200 128 152 92 Z" fill="#f2f2f0"/>
<path d="M122 180 L122 330 Q200 342 278 330 L278 180 Z" fill="url(#sh)"/>
<path d="M152 92 Q200 128 248 92 L240 90 Q200 116 160 90 Z" fill="#d4d4d0"/>
<path d="M62 140 L88 196 L122 180 L104 128 Z" fill="#e2e2de"/><path d="M338 140 L312 196 L278 180 L296 128 Z" fill="#d0d0cc"/>
<path d="M90 190 L120 176" stroke="#bdbdb8" stroke-width="2"/><path d="M310 190 L280 176" stroke="#bdbdb8" stroke-width="2"/>`),
  // boné azul
  cap: wrap(shadow(215, 292, 140, 14), `
<path d="M86 236 C82 150 140 104 206 104 C266 104 302 146 304 214 L304 238 Z" fill="#2d5a94"/>
<path d="M206 104 C176 128 160 180 158 236 M206 104 C232 132 246 180 250 236 M206 104 C150 120 112 170 104 236" stroke="#22477a" stroke-width="3" fill="none"/>
<path d="M98 230 C96 170 130 128 172 112 C140 140 124 186 124 232 Z" fill="#fff" opacity=".1"/>
<ellipse cx="206" cy="106" rx="9" ry="5" fill="#22477a"/>
<path d="M232 166 L282 162 L286 196 L236 200 Z" fill="#f2efe6"/><path d="M244 176 L274 174 M246 186 L268 185" stroke="#2d5a94" stroke-width="4" stroke-linecap="round"/>
<path d="M84 236 L300 236 C334 226 370 234 388 256 C378 276 336 284 286 278 L92 252 Z" fill="#26507f"/>
<path d="M296 246 C332 238 364 244 382 258 C364 270 330 272 296 266 Z" fill="#1c3d63"/>`),
  // tênis branco com detalhes pretos
  sneaker: wrap(shadow(208, 300, 152, 12), `
<path d="M66 262 L72 218 C76 196 96 182 120 178 L146 172 C158 194 184 204 214 206 C252 210 300 220 330 236 C346 246 350 258 348 268 Z" fill="#f6f6f4" stroke="#cfcfcb" stroke-width="2"/>
<path d="M146 172 L156 150 C162 142 176 144 178 154 L186 200 C172 198 156 188 146 172 Z" fill="#e8e8e4" stroke="#cfcfcb" stroke-width="2"/>
<path d="M66 262 L72 218 C76 202 86 190 100 184 C102 214 108 240 120 262 Z" fill="#26262a"/>
<path d="M262 216 C292 222 318 232 336 244 C332 258 304 262 276 262 C272 246 268 230 262 216 Z" fill="#26262a"/>
<path d="M172 192 L190 176 M186 200 L204 184 M202 205 L218 190 M218 207 L232 194" stroke="#26262a" stroke-width="5" stroke-linecap="round"/>
<path d="M130 236 C170 222 222 226 262 246" stroke="#cfcfcb" stroke-width="3" fill="none"/>
<path d="M58 262 L352 262 C358 262 360 268 358 274 L354 284 C352 290 346 292 340 292 L72 292 C64 292 56 286 56 278 Z" fill="#ffffff" stroke="#d6d6d2" stroke-width="2"/>
<path d="M62 282 L354 282" stroke="#c8c8c2" stroke-width="3"/>`),
  // jaqueta/moletom verde-oliva
  hoodie: wrap(shadow(200, 352, 128), `
<path d="M138 120 C126 74 160 52 200 52 C240 52 274 74 262 120 Z" fill="#6a7a52"/>
<path d="M156 118 C152 86 174 70 200 70 C226 70 248 86 244 118 Z" fill="#3a442d"/>
<path d="M138 112 L96 128 C78 142 70 172 68 210 L64 318 L102 322 L112 214 L118 336 Q200 346 282 336 L288 214 L298 322 L336 318 L332 210 C330 172 322 142 304 128 L262 112 C246 130 222 138 200 138 C178 138 154 130 138 112 Z" fill="#74855a"/>
<path d="M118 214 L118 336 Q200 346 282 336 L288 214 L282 150 L118 150 Z" fill="url(#sh)"/>
<path d="M200 138 L200 340" stroke="#e4dfcd" stroke-width="4"/><path d="M200 138 L200 340" stroke="#3a442d" stroke-width="1.5" stroke-dasharray="3 3"/>
<path d="M186 136 L182 178 M214 136 L218 178" stroke="#efe9d6" stroke-width="3" stroke-linecap="round"/>
<path d="M132 252 L178 252 L176 290 L130 290 Z M222 252 L268 252 L270 290 L224 290 Z" fill="#66764e"/>
<path d="M64 318 L102 322 L104 300 L66 296 Z M336 318 L298 322 L296 300 L334 296 Z" fill="#5b6a45"/>`),
  // calça jeans
  pants: wrap(shadow(200, 360, 100, 10), `
<path d="M132 70 L268 70 L272 100 L292 350 L222 352 L202 160 L198 160 L178 352 L108 350 L128 100 Z" fill="#4a72a6"/>
<path d="M132 70 L268 70 L270 92 L130 92 Z" fill="#3a5d8a"/>
<path d="M128 100 L108 350 L132 350 L150 110 Z" fill="#000" opacity=".16"/><path d="M272 100 L292 350 L268 350 L252 112 Z" fill="#000" opacity=".12"/>
<path d="M200 92 L200 150" stroke="#34537b" stroke-width="3"/><path d="M200 92 C214 110 214 132 202 150" stroke="#e0a64b" stroke-width="2" fill="none"/>
<path d="M140 100 C150 124 168 128 182 118 M260 100 C250 124 232 128 218 118" stroke="#e0a64b" stroke-width="2" fill="none"/>
<rect x="156" y="66" width="8" height="30" rx="2" fill="#34537b"/><rect x="236" y="66" width="8" height="30" rx="2" fill="#34537b"/><circle cx="200" cy="81" r="5" fill="#c9a24a"/>`),
  // acessórios: relógio + óculos (com brilho para aparecer no preto)
  bag: wrap(shadow(200, 330, 130, 12), `
<rect x="128" y="236" width="40" height="92" rx="12" fill="#9a6c40"/><rect x="128" y="120" width="40" height="92" rx="12" fill="#9a6c40"/>
<circle cx="148" cy="224" r="44" fill="#e6e3db"/><circle cx="148" cy="224" r="36" fill="#1d1d1f"/><circle cx="148" cy="224" r="36" fill="none" stroke="#d4ad55" stroke-width="3"/>
<path d="M148 200 L148 224 L164 232" stroke="#f2efe6" stroke-width="4" stroke-linecap="round" fill="none"/><rect x="190" y="219" width="8" height="10" rx="2" fill="#d6d2c6"/>
<path d="M206 132 C226 122 330 122 352 132" stroke="#9a9a9a" stroke-width="5" fill="none"/>
<path d="M206 136 C206 128 270 128 272 140 C272 176 252 190 236 188 C214 186 206 166 206 136 Z" fill="#1a1a1a" stroke="#8a8a8a" stroke-width="3"/>
<path d="M286 140 C288 128 352 128 352 136 C352 166 344 186 322 188 C306 190 286 176 286 140 Z" fill="#1a1a1a" stroke="#8a8a8a" stroke-width="3"/>
<path d="M272 142 C278 136 282 136 286 142" stroke="#9a9a9a" stroke-width="5" fill="none"/>
<path d="M216 144 C226 138 238 138 244 142" stroke="#fff" stroke-opacity=".5" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M296 144 C306 138 318 138 324 142" stroke="#fff" stroke-opacity=".5" stroke-width="4" fill="none" stroke-linecap="round"/>`),
};

const toUrl = (k) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400" viewBox="0 0 400 400">${ART[k]}</svg>`)}`;
const cache = {};
const darkArt = (k) => (cache[k] ||= toUrl(k));

// Qual desenho usar para a categoria (pelo endereço/nome dela)
function artKey(slug = '', name = '') {
  const s = `${slug} ${name}`.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  if (/camis|regata|polo/.test(s)) return 'tee';
  if (/bone|chapeu|touca/.test(s)) return 'cap';
  if (/tenis|calcad|sapat|chinel/.test(s)) return 'sneaker';
  if (/calca|bermud|short/.test(s)) return 'pants';
  if (/blus|jaquet|moletom|casac/.test(s)) return 'hoodie';
  if (/acess|relog|ocul|cord/.test(s)) return 'bag';
  return null;
}

// Troca SÓ a imagem de fábrica (clara, "padrao-...") ou a falta de imagem pela versão em fundo preto.
// Foto enviada pelo lojista é mantida como está.
export function categoryImage(c) {
  const url = c.imageUrl || '';
  const factory = !url || /\/categories\/padrao-/.test(url);
  if (!factory) return url;
  const k = artKey(c.slug, c.name);
  return k ? darkArt(k) : url;
}
