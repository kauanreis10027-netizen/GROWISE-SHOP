"""Testa a fonte REAL (supabaseSource) com respostas simuladas do PostgREST. Uso: python3 tests/e2e_supabase.py http://127.0.0.1:4174"""
import json, sys
from playwright.sync_api import sync_playwright, expect
BASE = sys.argv[1]
results = []
def check(name, fn):
    try: fn(); results.append(('OK', name))
    except Exception as e: results.append(('FALHOU', f'{name}: {' | '.join(str(e).splitlines()[:5])[:600]}'))

STORE = {"id": "6f1c0b1e-0000-4000-8000-000000000001", "slug": "minha-loja", "name": "Loja Real Teste", "logo_path": None, "template": "modern",
         "theme": {"headerBg": "#0b3d2e", "accent": "red; background:url(x)"},
         "topbar": {"enabled": True, "messages": ["Aviso real da loja"]},
         "banners": [{"id": "b1", "alt": "Banner real", "href": "produtos", "image_path": "s/banner.webp"}],
         "side_banners": [], "promo_banners": [],
         "categories": [{"slug": "camisetas", "image_path": "s/cat.webp"}],
         "showcases": [{"id": "v1", "title": "Camisetas", "source": "category", "category_slug": "camisetas"}],
         "featured_product_ids": [], "trust": [{"icon": "truck", "title": "Envio real", "text": "x"}],
         "payments": {"pixDiscountPercent": 10, "maxInstallments": 3, "minInstallmentValue": 10, "methods": ["pix", "visa"]},
         "shipping": {"options": [{"name": "Motoboy", "price": 10, "days": "1 dia", "cepPrefixes": "29"}]},
         "texts": {"about": "Sobre real", "exchanges": "Trocas real", "terms": "Termos reais"}, "contact": {"whatsapp": "27988887777"},
         "social": {"instagram": "javascript:alert(1)", "facebook": "https://facebook.com/x"}}
P1 = "6f1c0b1e-0000-4000-8000-0000000000a1"
CATALOG = [{"id": P1, "name": "Camiseta Real", "description": "Desc", "category": "Camisetas", "price": 89.9, "compare_at_price": 99.9, "created_at": "2026-01-01T00:00:00Z",
            "images": [{"path": "s/p1.webp", "alt": "Camiseta", "color": "Preta"}],
            "variants": [{"id": "6f1c0b1e-0000-4000-8000-0000000000b1", "size": "M", "color": "Preta", "stock": "low", "max_qty": 2},
                         {"id": "6f1c0b1e-0000-4000-8000-0000000000b2", "size": "G", "color": "Preta", "stock": "out", "max_qty": 0}]}]

def run(mode):
    with sync_playwright() as pw:
        b = pw.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        pg = b.new_page()
        calls = []
        def handler(route):
            req = route.request
            fn = req.url.rsplit('/', 1)[-1]
            calls.append((fn, req.headers.get('apikey'), req.post_data))
            if mode == 'pending':
                return route.fulfill(status=404, content_type='application/json', body=json.dumps({"code": "PGRST202", "message": "Could not find the function"}))
            body = json.loads(req.post_data or '{}')
            if body.get('p_slug') != 'minha-loja':
                return route.fulfill(status=200, content_type='application/json', body='null')
            if fn == 'shop_public_coupon':
                return route.fulfill(status=404, content_type='application/json', body=json.dumps({"code": "PGRST202", "message": "Could not find the function"}))
            data = {'shop_public_store': STORE, 'shop_public_catalog': CATALOG, 'shop_public_product': CATALOG[0]}.get(fn)
            return route.fulfill(status=200, content_type='application/json', body=json.dumps(data))
        pg.route('https://mock-supabase.test/rest/v1/rpc/**', handler)
        pg.route('https://mock-supabase.test/storage/**', lambda r: r.fulfill(status=404))
        if mode == 'pending':
            def pending():
                pg.goto(f'{BASE}/minha-loja')
                expect(pg.get_by_test_id('store-pending')).to_be_visible()
                assert calls and calls[0][0] == 'shop_public_store' and calls[0][1] == 'anon-public-key'
            check('RPCs ainda inexistentes (PGRST202): mostra "Loja em preparação" sem quebrar', pending)
        else:
            def real():
                pg.goto(f'{BASE}/minha-loja')
                expect(pg.get_by_test_id('hero-slide').locator('img')).to_have_attribute('alt', 'Banner real')
                expect(pg.get_by_test_id('topbar')).to_contain_text('Aviso real da loja')
                expect(pg.get_by_test_id('showcase').get_by_test_id('card-pix')).to_contain_text('80,91')  # 89,90 com 10% no Pix da loja
                assert pg.get_by_test_id('demo-banner').count() == 0, 'faixa de demonstração não pode aparecer com dados reais'
                assert pg.get_by_test_id('newsletter').count() == 0, 'newsletter só aparece se a loja ativar'
                assert {c[0] for c in calls} == {'shop_public_store', 'shop_public_catalog'}, calls
                src = pg.get_by_test_id('hero-slide').locator('img').first.get_attribute('src')
                assert src == 'https://mock-supabase.test/storage/v1/object/public/shop-public/s/banner.webp', src
            check('dados reais: loja, banner e URL pública de imagem montados pelo contrato', real)
            def safety():
                accent = pg.evaluate("getComputedStyle(document.querySelector('.shop')).getPropertyValue('--c-accent').trim()")
                assert accent == '#fbff2e', f'cor inválida deveria cair no padrão, veio {accent}'
                hrefs = pg.locator('.social a').evaluate_all('els => els.map(e => e.href)')
                assert all(h.startswith('https://') for h in hrefs) and not any('javascript' in h for h in hrefs), hrefs
            check('segurança: CSS injetado na cor e link javascript: em rede social são descartados', safety)
            def product():
                pg.goto(f'{BASE}/minha-loja/produto/{P1}/camiseta-real')
                expect(pg.locator('.pdp-info h1')).to_have_text('Camiseta Real')
                assert pg.get_by_test_id('size-G').is_disabled()
                pg.get_by_test_id('size-M').click()
                expect(pg.get_by_test_id('stock-msg')).to_have_text('Últimas unidades · 2 em estoque')
                pg.locator('.pdp .buy').get_by_label('Aumentar').click()
                expect(pg.locator('.pdp .buy').get_by_label('Aumentar')).to_be_disabled()
                pg.get_by_test_id('add-to-cart').click()
                pg.get_by_test_id('cart-button').click()
                pg.get_by_test_id('coupon-input').fill('QUALQUER')
                pg.get_by_test_id('coupon-submit').click()
                expect(pg.get_by_test_id('coupon-msg')).to_have_text('Os cupons serão validados na etapa de checkout.')
            check('produto real: variante esgotada bloqueada, limite max_qty e cupom pendente de integração', product)
            def notfound():
                pg.goto(f'{BASE}/outra-loja')
                expect(pg.get_by_test_id('store-notfound')).to_be_visible()
            check('loja inexistente/não publicada (RPC retorna null): "Loja não encontrada"', notfound)
        b.close()

run('pending'); run('real')
for s, n in results: print(f'{s:7} {n}')
ok = sum(r[0] == 'OK' for r in results); print(f'\n{ok}/{len(results)} testes passaram'); sys.exit(0 if ok == len(results) else 1)
