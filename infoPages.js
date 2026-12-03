import { legalText } from './legalTexts.js';
// Páginas institucionais do modelo MODERN (o texto de cada uma vem de store.texts; página sem texto não aparece).
// nav: aparece na barra de navegação do cabeçalho (como na referência: Trocas e devoluções, Política de privacidade).
export const INFO_PAGES = [
  { slug: 'sobre', title: 'Sobre nós', key: 'about' },
  { slug: 'trocas-e-devolucoes', title: 'Trocas e devoluções', key: 'exchanges', nav: true },
  { slug: 'entrega', title: 'Entrega e frete', key: 'shipping' },
  { slug: 'privacidade', title: 'Política de privacidade', key: 'privacy', nav: true },
  { slug: 'termos-de-uso', title: 'Termos de uso', key: 'terms' },
  { slug: 'cookies', title: 'Política de cookies', key: 'cookies' },
  { slug: 'seguranca', title: 'Segurança', key: 'security' },
];

// Texto da página: o que a loja escreveu; sem texto próprio, o modelo legal padrão (privacidade, termos,
// trocas, cookies e segurança sempre existem — exigência do CDC, do Decreto 7.962/2013 e da LGPD).
export function pageText(s, key) {
  return (s.texts && s.texts[key]) || legalText(key, s);
}
