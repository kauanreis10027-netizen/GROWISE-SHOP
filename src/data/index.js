import { config } from '../lib/env.js';
import { demoSource } from './demoSource.js';
import { supabaseSource } from './supabaseSource.js';

// Fonte única para toda a vitrine. Trocar de "demo" para "supabase" não exige mudar nenhuma página.
export const dataSource = config.dataSource === 'supabase' ? supabaseSource : demoSource;
export { IntegrationPendingError } from './supabaseSource.js';
