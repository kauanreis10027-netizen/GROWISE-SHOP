// Leitura centralizada das variáveis de ambiente (Vite expõe só as prefixadas com VITE_).
// Etapa 3: a fonte padrão passa a ser a real (Supabase). A loja "demo" continua usando a demonstração.
const env = (typeof import.meta !== 'undefined' && import.meta.env) || {};

export const config = {
  dataSource: (env.VITE_SHOP_DATA_SOURCE || 'supabase').toLowerCase(),
  supabaseUrl: (env.VITE_SUPABASE_URL || 'https://bhndakkaewlgwqaeijsi.supabase.co').replace(/\/+$/, ''),
  publicBucket: env.VITE_SHOP_PUBLIC_BUCKET || 'shop-public',
  videoBucket: env.VITE_SHOP_VIDEO_BUCKET || 'shop-video',
  routerMode: (env.VITE_ROUTER_MODE || 'path').toLowerCase() === 'hash' ? 'hash' : 'path',
};
