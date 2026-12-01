// Leitura centralizada das variáveis de ambiente (Vite expõe só as prefixadas com VITE_).
const env = (typeof import.meta !== 'undefined' && import.meta.env) || {};

export const config = {
  dataSource: (env.VITE_SHOP_DATA_SOURCE || 'demo').toLowerCase(),
  supabaseUrl: (env.VITE_SUPABASE_URL || '').replace(/\/+$/, ''),
  supabaseAnonKey: env.VITE_SUPABASE_ANON_KEY || '',
  publicBucket: env.VITE_SHOP_PUBLIC_BUCKET || 'shop-public',
  routerMode: (env.VITE_ROUTER_MODE || 'path').toLowerCase() === 'hash' ? 'hash' : 'path',
};
