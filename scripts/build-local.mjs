// Build local sem Vite (ambiente sem acesso ao npm): usa o esbuild para gerar um bundle equivalente.
// Uso: node scripts/build-local.mjs [--hash] [--out=dist-local]
// Em produção, o build oficial é `npm run build` (Vite) na Vercel.
import { mkdirSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const hash = args.includes('--hash');
const out = resolve(root, (args.find((a) => a.startsWith('--out=')) || '--out=dist-local').slice(6));
const nodePaths = [...(process.env.NODE_PATH || '').split(':').filter(Boolean), '/opt/npm-tools/node_modules'];

// esbuild do projeto (node_modules) ou de um diretório global (NODE_PATH / /opt/npm-tools)
let build;
try { ({ build } = await import('esbuild')); } catch {
  for (const dir of nodePaths) {
    try { ({ build } = createRequire(resolve(dir, 'noop.js'))('esbuild')); break; } catch { /* tenta o próximo */ }
  }
  if (!build) throw new Error('esbuild não encontrado. Rode `npm install` ou defina NODE_PATH.');
}

const env = {
  VITE_SHOP_DATA_SOURCE: process.env.VITE_SHOP_DATA_SOURCE || 'demo',
  VITE_SUPABASE_URL: process.env.VITE_SUPABASE_URL || '',
  VITE_SUPABASE_ANON_KEY: process.env.VITE_SUPABASE_ANON_KEY || '',
  VITE_SHOP_PUBLIC_BUCKET: process.env.VITE_SHOP_PUBLIC_BUCKET || 'shop-public',
  VITE_ROUTER_MODE: hash ? 'hash' : (process.env.VITE_ROUTER_MODE || 'path'),
  MODE: 'production', PROD: true, DEV: false,
};

rmSync(out, { recursive: true, force: true });
mkdirSync(resolve(out, 'assets'), { recursive: true });

await build({
  entryPoints: [resolve(root, 'src/main.jsx')],
  bundle: true,
  minify: true,
  format: 'esm',
  target: ['es2020'],
  jsx: 'automatic',
  outfile: resolve(out, 'assets/app.js'),
  nodePaths,
  define: { 'import.meta.env': JSON.stringify(env), 'process.env.NODE_ENV': '"production"' },
  loader: { '.js': 'jsx' },
  logLevel: 'warning',
});

// Modo path: caminhos absolutos (/assets/...) para funcionar em URLs profundas (ex.: /loja/produtos), como o Vite.
// Modo hash: caminhos relativos (./assets/...) para prévias estáticas hospedadas em qualquer pasta.
const prefix = env.VITE_ROUTER_MODE === 'hash' ? './' : '/';
const html = readFileSync(resolve(root, 'index.html'), 'utf8')
  .replace('<script type="module" src="/src/main.jsx"></script>', `<script type="module" src="${prefix}assets/app.js"></script>`)
  .replace('</head>', `    <link rel="stylesheet" href="${prefix}assets/app.css" />\n  </head>`);
writeFileSync(resolve(out, 'index.html'), html);
console.log(`build ok -> ${out} (router: ${env.VITE_ROUTER_MODE}, dados: ${env.VITE_SHOP_DATA_SOURCE})`);
