# GROWISE SHOP — vitrine (modelo MODERN)

Loja virtual pública das lojas do GROWISE CONTROL. App separado do CONTROL, como a página pública do BARBER, que usa o mesmo Supabase e o mesmo cadastro de produtos.

## Rotas

| Caminho | Página |
|---|---|
| `/` | Página da plataforma |
| `/<loja>` | Início: barra superior, banner em carrossel + banner lateral, categorias em círculos, vitrines por categoria (carrossel ou lista), banners promocionais, selos de confiança, newsletter |
| `/<loja>/produtos` | Catálogo (filtros de cor, tamanho e preço; ordenação; busca `?q=`) |
| `/<loja>/categoria/<categoria>` | Catálogo de uma categoria |
| `/<loja>/produto/<id>/<nome>` | Produto (galeria com miniaturas, preço, Pix, parcelas, cor, tamanho, estoque, quantidade, frete por CEP, similares) |
| `/<loja>/carrinho` | Carrinho (o mesmo conteúdo do carrinho lateral) |
| `/<loja>/minha-conta` | Conta do cliente (pendente: entra com o checkout) |
| `/<loja>/sobre`, `/trocas-e-devolucoes`, `/entrega`, `/privacidade`, `/termos-de-uso` | Institucionais |
| `/<loja>/contato` | Contato e redes sociais |

## Rodar

```bash
npm install
cp .env.example .env      # padrão: modo demonstração (loja /demo)
npm run dev               # http://localhost:5174/demo
npm run build             # gera dist/ (Vercel: framework Vite, saída dist)
```

Sem acesso ao npm, existe um build equivalente com esbuild: `node scripts/build-local.mjs` (ou `--hash` para prévias estáticas).

## Testes

```bash
node scripts/build-local.mjs
python3 tests/serve.py dist-local 4173 &
python3 tests/e2e.py http://127.0.0.1:4173 tests/screenshots
```

São 30 verificações (15 em desktop e 15 em celular): estrutura da página inicial, barra superior, esgotados no fim, menu de categorias, catálogo (ordenação, ofertas, busca, filtro), produto (Pix, parcelas, variantes, limite, frete por CEP, aviso de adicionado), COMPRAR direto e compra rápida, carrinho lateral (frete, frete grátis, cupom, total, Pix), persistência, institucionais, 404, voltar, responsividade e erros de JavaScript.

`tests/e2e_supabase.py` testa a fonte real com respostas simuladas das RPCs (5 verificações).

## Estrutura

```
src/
  App.jsx                    rota raiz: /<slug> -> carrega a loja -> modelo
  lib/                       roteador sem dependências, formatação, SEO, localStorage seguro
  data/
    contract.js              formato normalizado (Store, Product, Variant...) e regras (grade, cores, estoque)
    demoSource.js            fonte demonstração (loja "demo", sinalizada na tela)
    supabaseSource.js        fonte real via RPCs shop_public_* (contrato em docs/INTEGRACAO_CONTROL.md)
  store/StoreContext.jsx     loja + catálogo carregados uma vez
  cart/CartContext.jsx       carrinho por loja, reconciliado com o catálogo
  templates/
    index.js                 registro de modelos
    modern/                  modelo MODERN: theme.js (opções de personalização), CSS, componentes, páginas
```

## Personalização do modelo MODERN

Definida em `src/templates/modern/theme.js` (`MODERN_OPTIONS`); contrato completo e mapa "opção do painel → campo" em `docs/INTEGRACAO_CONTROL.md`. São opções fechadas, não um construtor livre: logotipo, 8 cores, barra superior (liga/desliga + mensagens), banners principais/lateral/promocionais com link e ordem, categorias com imagem, vitrines da página inicial, produtos em destaque, selos de confiança, Pix e parcelamento, regras de frete, newsletter, textos institucionais (inclui termos de uso), empresa, contato e redes sociais.

As cores são validadas como hexadecimal antes de virar CSS; links só aceitam caminho interno da loja ou `https://`. Nenhum dado de lojista fica no código: a loja `demo` é fictícia e sinalizada na tela.
