import { config } from '../lib/env.js';
import { demoSource } from './demoSource.js';
import { supabaseSource } from './supabaseSource.js';

// Fonte por loja: a loja "demo" sempre usa a demonstração; as demais usam os dados reais do CONTROL
// (ou a demonstração, se VITE_SHOP_DATA_SOURCE=demo). Nenhuma página precisa saber de onde vêm os dados.
export function sourceFor(slug) {
  if (slug === 'demo' || config.dataSource === 'demo') return demoSource;
  return supabaseSource;
}
export const dataSource = config.dataSource === 'demo' ? demoSource : supabaseSource;
export { IntegrationPendingError } from './supabaseSource.js';
