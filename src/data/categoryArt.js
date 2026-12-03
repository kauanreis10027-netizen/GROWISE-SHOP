// Ilustrações das categorias padrão (desenhadas pela GROWISE, sem marca nem foto de terceiros). Mesmas imagens que o
// painel grava como imagem de fábrica das categorias (GROWISE CONTROL › lojaPadroes.js).
// Ilustrações das categorias padrão (400 × 400). Fundo claro, peça com volume (sombra e luz).
const DEFS = `<defs><radialGradient id="bg" cx="50%" cy="42%" r="70%"><stop offset="0" stop-color="#f7f7f5"/><stop offset="1" stop-color="#e3e2de"/></radialGradient>
<linearGradient id="sh" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#000" stop-opacity=".18"/><stop offset=".5" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".22"/></linearGradient></defs>`;
const RECT = `<rect width="400" height="400" fill="url(#bg)"/>`;
const BG = DEFS + RECT;
const shadow = (cx, cy, rx, ry = 12) => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="#000" opacity=".13"/>`;
export const ART = {
  // camiseta preta, mangas curtas proporcionais, gola canelada
  tee: `${BG}${shadow(200, 345, 120)}
<path d="M152 92 L120 100 L62 140 L88 196 L122 180 L122 330 Q200 342 278 330 L278 180 L312 196 L338 140 L280 100 L248 92 Q200 128 152 92 Z" fill="#1d1d1f"/>
<path d="M122 180 L122 330 Q200 342 278 330 L278 180 Z" fill="url(#sh)"/>
<path d="M152 92 Q200 128 248 92 L240 90 Q200 116 160 90 Z" fill="#3a3a3d"/>
<path d="M62 140 L88 196 L122 180 L104 128 Z" fill="#2a2a2d"/><path d="M338 140 L312 196 L278 180 L296 128 Z" fill="#141416"/>
<path d="M90 190 L120 176" stroke="#444" stroke-width="2"/><path d="M310 190 L280 176" stroke="#333" stroke-width="2"/>`,
  // boné (vista 3/4): copa com gomos e botão, aba para a frente
  cap: `${BG}${shadow(215, 292, 140, 14)}
<path d="M86 236 C82 150 140 104 206 104 C266 104 302 146 304 214 L304 238 Z" fill="#1f3b63"/>
<path d="M206 104 C176 128 160 180 158 236 M206 104 C232 132 246 180 250 236 M206 104 C150 120 112 170 104 236" stroke="#16304f" stroke-width="3" fill="none"/>
<path d="M98 230 C96 170 130 128 172 112 C140 140 124 186 124 232 Z" fill="#fff" opacity=".07"/>
<ellipse cx="206" cy="106" rx="9" ry="5" fill="#16304f"/>
<path d="M232 166 L282 162 L286 196 L236 200 Z" fill="#f2efe6"/><path d="M244 176 L274 174 M246 186 L268 185" stroke="#1f3b63" stroke-width="4" stroke-linecap="round"/>
<path d="M84 236 L300 236 C334 226 370 234 388 256 C378 276 336 284 286 278 L92 252 Z" fill="#1a3356"/>
<path d="M296 246 C332 238 364 244 382 258 C364 270 330 272 296 266 Z" fill="#12263f"/>`,
  // tênis de lado: cabedal, língua, cadarço, biqueira e solado branco
  sneaker: `${BG}${shadow(208, 300, 152, 12)}
<path d="M66 262 L72 218 C76 196 96 182 120 178 L146 172 C158 194 184 204 214 206 C252 210 300 220 330 236 C346 246 350 258 348 268 Z" fill="#f6f6f4" stroke="#cfcfcb" stroke-width="2"/>
<path d="M146 172 L156 150 C162 142 176 144 178 154 L186 200 C172 198 156 188 146 172 Z" fill="#e8e8e4" stroke="#cfcfcb" stroke-width="2"/>
<path d="M66 262 L72 218 C76 202 86 190 100 184 C102 214 108 240 120 262 Z" fill="#26262a"/>
<path d="M262 216 C292 222 318 232 336 244 C332 258 304 262 276 262 C272 246 268 230 262 216 Z" fill="#26262a"/>
<path d="M172 192 L190 176 M186 200 L204 184 M202 205 L218 190 M218 207 L232 194" stroke="#26262a" stroke-width="5" stroke-linecap="round"/>
<path d="M130 236 C170 222 222 226 262 246" stroke="#cfcfcb" stroke-width="3" fill="none"/>
<path d="M58 262 L352 262 C358 262 360 268 358 274 L354 284 C352 290 346 292 340 292 L72 292 C64 292 56 286 56 278 Z" fill="#ffffff" stroke="#d6d6d2" stroke-width="2"/>
<path d="M62 282 L354 282" stroke="#c8c8c2" stroke-width="3"/>`,
  // moletom/jaqueta com capuz (capuz atrás da gola) e zíper
  hoodie: `${BG}${shadow(200, 352, 128)}
<path d="M138 120 C126 74 160 52 200 52 C240 52 274 74 262 120 Z" fill="#53613f"/>
<path d="M156 118 C152 86 174 70 200 70 C226 70 248 86 244 118 Z" fill="#2f3824"/>
<path d="M138 112 L96 128 C78 142 70 172 68 210 L64 318 L102 322 L112 214 L118 336 Q200 346 282 336 L288 214 L298 322 L336 318 L332 210 C330 172 322 142 304 128 L262 112 C246 130 222 138 200 138 C178 138 154 130 138 112 Z" fill="#5d6c48"/>
<path d="M118 214 L118 336 Q200 346 282 336 L288 214 L282 150 L118 150 Z" fill="url(#sh)"/>
<path d="M200 138 L200 340" stroke="#d9d4c3" stroke-width="4"/><path d="M200 138 L200 340" stroke="#2f3824" stroke-width="1.5" stroke-dasharray="3 3"/>
<path d="M186 136 L182 178 M214 136 L218 178" stroke="#e8e2cf" stroke-width="3" stroke-linecap="round"/>
<path d="M132 252 L178 252 L176 290 L130 290 Z M222 252 L268 252 L270 290 L224 290 Z" fill="#53613f"/>
<path d="M64 318 L102 322 L104 300 L66 296 Z M336 318 L298 322 L296 300 L334 296 Z" fill="#46533a"/>`,
  // calça jeans
  pants: `${BG}${shadow(200, 360, 100, 10)}
<path d="M132 70 L268 70 L272 100 L292 350 L222 352 L202 160 L198 160 L178 352 L108 350 L128 100 Z" fill="#3c5c86"/>
<path d="M132 70 L268 70 L270 92 L130 92 Z" fill="#2f4a6e"/>
<path d="M128 100 L108 350 L132 350 L150 110 Z" fill="#000" opacity=".14"/><path d="M272 100 L292 350 L268 350 L252 112 Z" fill="#000" opacity=".1"/>
<path d="M200 92 L200 150" stroke="#29425f" stroke-width="3"/><path d="M200 92 C214 110 214 132 202 150" stroke="#e0a64b" stroke-width="2" fill="none"/>
<path d="M140 100 C150 124 168 128 182 118 M260 100 C250 124 232 128 218 118" stroke="#e0a64b" stroke-width="2" fill="none"/>
<rect x="156" y="66" width="8" height="30" rx="2" fill="#2a4363"/><rect x="236" y="66" width="8" height="30" rx="2" fill="#2a4363"/><circle cx="200" cy="81" r="5" fill="#c9a24a"/>`,
  // acessórios: óculos de sol + relógio
  bag: `${BG}${shadow(200, 330, 130, 12)}
<rect x="128" y="236" width="40" height="92" rx="12" fill="#7a5532"/><rect x="128" y="120" width="40" height="92" rx="12" fill="#7a5532"/>
<circle cx="148" cy="224" r="44" fill="#d9d6ce"/><circle cx="148" cy="224" r="36" fill="#1d1d1f"/><circle cx="148" cy="224" r="36" fill="none" stroke="#c9a24a" stroke-width="3"/>
<path d="M148 200 L148 224 L164 232" stroke="#f2efe6" stroke-width="4" stroke-linecap="round" fill="none"/><rect x="190" y="219" width="8" height="10" rx="2" fill="#bdb9ae"/>
<path d="M206 132 C226 122 330 122 352 132" stroke="#111" stroke-width="5" fill="none"/>
<path d="M206 136 C206 128 270 128 272 140 C272 176 252 190 236 188 C214 186 206 166 206 136 Z" fill="#141414"/>
<path d="M286 140 C288 128 352 128 352 136 C352 166 344 186 322 188 C306 190 286 176 286 140 Z" fill="#141414"/>
<path d="M272 142 C278 136 282 136 286 142" stroke="#111" stroke-width="5" fill="none"/>
<path d="M216 144 C226 138 238 138 244 142" stroke="#fff" stroke-opacity=".35" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M296 144 C306 138 318 138 324 142" stroke="#fff" stroke-opacity=".35" stroke-width="4" fill="none" stroke-linecap="round"/>`,
};
export const svg = (k) => `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400" viewBox="0 0 400 400">${ART[k]}</svg>`;

// Só a peça (sem o fundo), para montar artes maiores
const item = (k) => ART[k].replace(RECT, '');

// Artes de fábrica das imagens promocionais (1280 × 620). O texto vai por cima, editável no painel.
// As 2 imagens promocionais FIXAS da página inicial (mesmas do CONTROL). Vaga sem imagem própria usa esta arte.
export const DEFAULT_PROMOS = [
  { preset: 'calcados', title: 'CALÇADOS', subtitle: 'Os modelos mais procurados da loja', href: 'categoria/tenis-calcados' },
  { preset: 'ofertas', title: 'OFERTAS', subtitle: 'Descontos especiais por tempo limitado', href: 'produtos' },
];
export const PROMO_PRESETS = {
  calcados: { tone: 'light', bg: '#f1f0ec', items: [['sneaker', 800, 90, 1.2, -6]] },
  ofertas: { tone: 'dark', bg: '#101010', items: [['hoodie', 640, 70, 1.25, -5], ['tee', 860, 120, 1.05, 7]] },
};
export function presetArt(key) {
  const p = PROMO_PRESETS[key];
  if (!p) return null;
  const fg = p.tone === 'dark' ? '#ffffff' : '#0d0d0d';
  const g = p.items.map(([k, x, y, sc, r]) => `<g transform="translate(${x} ${y}) scale(${sc}) rotate(${r} 200 200)">${item(k)}</g>`).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 620" preserveAspectRatio="xMidYMid slice">${DEFS}<rect width="1280" height="620" fill="${p.bg}"/>
<path d="M800 34 H1246 V180" fill="none" stroke="${fg}" stroke-opacity=".45" stroke-width="3"/><path d="M34 430 V586 H380" fill="none" stroke="${fg}" stroke-opacity=".3" stroke-width="3"/>${g}</svg>`;
}
