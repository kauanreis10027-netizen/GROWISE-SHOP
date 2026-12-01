# GROWISE SHOP — Integração com o GROWISE CONTROL

Estado em 01/12/2026. Nenhuma alteração foi feita no banco nesta fase.

## Princípios

- **Cadastro único:** a vitrine lê os mesmos `products` e `product_variants` do CONTROL. Não existe cadastro de produto no SHOP.
- **A vitrine nunca lê tabelas.** O papel `anon` continua sem nenhuma permissão em `products`, `product_variants` e `stores` (verificado). Todo acesso público passa por RPCs `SECURITY DEFINER` que devolvem apenas dados publicados e seguros.
- **Nada privado sai do banco:** custo (`cost`, `unit_cost`), CNPJ, e-mail interno, quantidade exata de estoque, clientes, vendas e financeiro **não** fazem parte do contrato.

## O que já existe no banco e é aproveitado

| Necessidade da vitrine | Origem no CONTROL | Situação |
|---|---|---|
| Endereço da loja | `stores.public_slug` | Existe (usado pelo BARBER) |
| Nome da loja | `stores.display_name` / `stores.name` | Existe |
| Produto: nome, descrição, preço | `products.name`, `description`, `price` | Existe |
| Categoria | `products.category` (texto) | Existe. A vitrine gera o slug da categoria a partir do texto |
| Tamanho e cor | `product_variants.size`, `color` | Existe. A vitrine converte o nome da cor em amostra visual |
| Disponibilidade | `product_variants.quantity` (e `reserved_quantity` após a Etapa 1.1) | Existe. A RPC devolve só a faixa: `available`, `low` ou `out` |
| Endereço do produto | `products.id` | Existe. URL `/<loja>/produto/<id>/<nome>`, sem nova coluna |
| Logotipo | `stores.logo_path` | Existe, mas no bucket privado `store-assets` |
| Foto do produto | `products.image_path` | Existe, mas no bucket privado `store-assets` |

## Dependências que ainda não existem (Etapas 2 e 3 da arquitetura)

| # | Dependência | Por que é necessária | Etapa |
|---|---|---|---|
| D1 | RPC `shop_public_store(p_slug)` | Dados públicos da loja e personalização do modelo | 3 |
| D2 | RPC `shop_public_catalog(p_slug)` | Produtos publicados, com variantes e faixa de estoque | 3 |
| D3 | RPC `shop_public_product(p_slug, p_product_id)` | Produto avulso (link direto) | 3 |
| D4 | Tabela `shop_settings` | Modelo, cores, banners, destaques, textos, contato, redes, status publicada | 2 |
| D5 | `products.shop_published` | Só produtos marcados aparecem na vitrine | 2 |
| D6 | `products.compare_at_price` | Preço promocional ("de / por") | 2 |
| D7 | Bucket público `shop-public` + `product_images` + `shop-publish-image` | As fotos atuais estão no bucket privado. Link assinado não serve para SEO, prévia do WhatsApp nem cache | 2 |
| D8 | Módulo `shop` em `modules` / `store_modules` | Liberar o SHOP por loja | 2 |
| D9 | Etapa 1.1 aplicada (`reserved_quantity`) | Disponibilidade = físico − reservado | 1.1 (aguardando aprovação) |
| D10 | Painel de personalização no CONTROL | Lojista editar as opções do modelo MODERN | 2 |
| D11 | Pré-renderização das páginas (título e imagem por produto) | SEO e prévia de links no WhatsApp | 3 |

Enquanto essas dependências não existirem, a vitrine funciona no modo **demonstração**, sempre sinalizado na tela.

## Contrato das RPCs públicas

Formato que `src/data/supabaseSource.js` já consome. Ao implementar as RPCs (Etapa 3), basta seguir este formato. Nenhuma página precisa mudar.

### `shop_public_store(p_slug text) returns jsonb`

Retorna `null` se a loja não existe, não tem o módulo `shop` ativo, não está publicada ou a assinatura está suspensa.

```json
{
  "id": "uuid", "slug": "minha-loja", "name": "Minha Loja", "logo_path": "store-id/logo-abc.webp",
  "template": "modern",
  "theme": { "headerBg": "#000000", "headerText": "#ffffff", "primary": "#000000", "accent": "#fbff2e",
             "background": "#ffffff", "text": "#000000", "footerBg": "#000000", "footerText": "#ffffff" },
  "topbar": { "enabled": true, "messages": ["Enviamos para todo o Brasil!", "5% de desconto no Pix"] },
  "banners":       [{ "id": "b1", "alt": "texto alternativo", "href": "categoria/camisetas", "image_path": "store-id/banners/b1.webp", "mobile_image_path": "store-id/banners/b1-m.webp" }],
  "side_banners":  [{ "id": "s1", "alt": "...", "href": "entrega", "image_path": "..." }],
  "promo_banners": [{ "id": "p1", "alt": "...", "href": "https://instagram.com/minhaloja", "image_path": "..." }],
  "categories":    [{ "slug": "camisetas", "image_path": "store-id/categorias/camisetas.webp" }],
  "showcases": [
    { "id": "v1", "title": "Camisetas", "source": "category", "category_slug": "camisetas", "layout": "carousel", "limit": 15 },
    { "id": "promo", "type": "promoBanners" },
    { "id": "trust", "type": "trust" },
    { "id": "v2", "title": "Ofertas", "source": "sale", "layout": "list" }
  ],
  "featured_product_ids": ["uuid"],
  "trust": [{ "icon": "truck", "title": "Envio para todo o Brasil", "text": "..." }],
  "payments": { "pixDiscountPercent": 5, "maxInstallments": 12, "minInstallmentValue": 7.5, "methods": ["pix", "visa", "mastercard", "elo", "boleto"] },
  "shipping": { "freeShippingAbove": 299, "carriers": ["Correios"],
                "options": [{ "name": "Correios PAC", "price": 24.9, "days": "5 a 10 dias úteis", "cepPrefixes": "", "freeEligible": true }] },
  "newsletter": { "enabled": false, "title": "...", "subtitle": "..." },
  "texts": { "about": "...", "exchanges": "...", "shipping": "...", "privacy": "...", "terms": "...", "footer": "..." },
  "company": { "legalName": "Razão social (se o lojista quiser exibir)", "document": "" },
  "contact": { "whatsapp": "27999990000", "email": "contato@loja.com", "phone": "...", "address": "...", "hours": "..." },
  "social": { "instagram": "https://...", "facebook": "https://...", "tiktok": "https://...", "youtube": "https://..." }
}
```

Regras de leitura no SHOP:
- `href` aceita caminho interno da loja (`produtos`, `categoria/x`, `trocas-e-devolucoes`) ou URL `https://`; qualquer outra coisa vira bloco sem link.
- Cores só em hexadecimal; valor inválido cai no padrão do modelo.
- `showcases.source`: `category`, `featured`, `sale` (com preço "de") ou `new`; `layout`: `carousel` (padrão) ou `list`; blocos `type: promoBanners` e `type: trust` posicionam os banners promocionais e os selos entre as vitrines.
- Página institucional sem texto não aparece em menu nem rodapé. `company` só aparece se preenchido (o CNPJ de `stores` nunca é lido automaticamente).
- `newsletter.enabled` é `false` por padrão; o envio de e-mails depende de uma tabela futura (não existe hoje).
- `shipping.options` é estimativa pelas regras do lojista; o valor final será recalculado no servidor no checkout.

### Painel do CONTROL → campos

| Opção do painel | Campo |
|---|---|
| 1. Logotipo | `logo_path` (upload no bucket `shop-public`) |
| 2. Cores | `theme.*` (8 cores) |
| 3. Banners | `banners`, `side_banners`, `promo_banners` (ordem = ordem da lista; link em `href`) |
| 4. Categorias | `categories` (ordem e imagem do círculo; nomes vêm do cadastro de produtos) |
| 5. Produtos em destaque | `featured_product_ids` + `showcases` |
| 6. Barra superior | `topbar.enabled`, `topbar.messages` |
| 7. Rodapé | `texts.footer`, `company`, `payments.methods`, `shipping.carriers`, `trust` |
| 8. WhatsApp e redes | `contact.whatsapp`, `social.*` |
| 9. Entrega | `shipping.*`, `texts.shipping` |
| 10. Páginas institucionais | `texts.about`, `exchanges`, `privacy`, `terms`, `shipping` |

Tudo isso cabe numa coluna `jsonb` de `shop_settings` (D4), validada no servidor contra `MODERN_OPTIONS` (`src/templates/modern/theme.js`).

### `shop_public_catalog(p_slug text) returns jsonb` (array)

Só produtos com `shop_published = true` da loja do slug. Cada variante traz a faixa de estoque, nunca a quantidade exata.

```json
[{
  "id": "uuid", "name": "Camiseta Essential", "description": "...", "category": "Camisetas",
  "price": 79.90, "compare_at_price": 99.90, "created_at": "2026-11-20T12:00:00Z",
  "images": [{ "path": "store-id/product-id/img-hash.webp", "alt": "...", "color": "Preta" }],
  "variants": [{ "id": "uuid", "size": "M", "color": "Preta", "stock": "available", "max_qty": 10 }]
}]
```

- `stock`: `available` (> 3 disponíveis), `low` (1 a 3), `out` (0). Disponível = `quantity − reserved_quantity`.
- `max_qty`: `least(disponível, 10)`. Limita a quantidade no carrinho sem revelar o estoque real.

### `shop_public_product(p_slug text, p_product_id uuid) returns jsonb`

Mesmo formato de um item do catálogo, ou `null`.

### `shop_public_coupon(p_slug text, p_code text) returns jsonb` (Etapa 5)

Retorna `{ "code": "BEMVINDO5", "kind": "percent" | "fixed", "value": 5, "label": "5% de desconto" }` ou `null`. Enquanto a função não existir, o carrinho mostra "Os cupons serão validados na etapa de checkout." O desconto exibido no carrinho é só uma prévia: o checkout recalcula tudo no servidor.

### Regras de segurança das RPCs

- `SECURITY DEFINER`, `set search_path = ''`, `grant execute ... to anon`.
- Validar o slug (`^[a-z0-9-]{1,64}$`) e aplicar limite de requisições (reaproveitando `barber_rate_check` com prefixo `shop:`).
- Nunca selecionar `cost`, `unit_cost`, `stores.cnpj`, `stores.email`, `stores.settings` brutos nem dados de clientes.
- Imagens sempre do bucket público `shop-public`, com caminhos imutáveis.

## Fotos atuais

`products.image_path` aponta para o bucket privado `store-assets`. A vitrine **não** gera links assinados para ele. A arquitetura aprovada prevê copiar as fotos marcadas como publicadas para `shop-public` (Etapa 2). Até lá, produtos reais sem foto pública mostram um espaço reservado.

## Como ativar os dados reais (quando D1–D7 existirem)

```
VITE_SHOP_DATA_SOURCE=supabase
VITE_SUPABASE_URL=https://bhndakkaewlgwqaeijsi.supabase.co
VITE_SUPABASE_ANON_KEY=<chave pública anon / publishable>
VITE_SHOP_PUBLIC_BUCKET=shop-public
```

Se a fonte `supabase` for ligada antes de as RPCs existirem, a loja mostra "Loja em preparação". O PostgREST responde `PGRST202` e o código trata o caso; nada quebra e nenhum dado é exposto.
