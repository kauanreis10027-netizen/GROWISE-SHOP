"""Testes ponta a ponta da vitrine MODERN (Playwright + Chrome).
Uso: python3 tests/e2e.py http://127.0.0.1:4173 [pasta_screenshots]"""
import os
import re
import sys
from playwright.sync_api import sync_playwright, expect

BASE = sys.argv[1] if len(sys.argv) > 1 else 'http://127.0.0.1:4173'
SHOTS = sys.argv[2] if len(sys.argv) > 2 else 'tests/screenshots'
os.makedirs(SHOTS, exist_ok=True)
results = []


def check(name, fn):
    try:
        fn()
        results.append(('OK', name))
    except Exception as e:  # noqa: BLE001
        results.append(('FALHOU', f'{name}: {' | '.join(str(e).splitlines()[:6])[:700]}'))


def money(text):
    m = re.search(r'([\d.]+,\d{2})', text)
    return float(m.group(1).replace('.', '').replace(',', '.'))


def run(browser, label, viewport, mobile):
    ctx = browser.new_context(viewport=viewport, is_mobile=mobile, has_touch=mobile, device_scale_factor=2 if mobile else 1, locale='pt-BR')
    page = ctx.new_page()
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    # fontes externas podem não carregar no ambiente de teste: não contam como erro do app
    page.on('console', lambda m: errors.append(m.text) if m.type == 'error' and 'fonts.g' not in m.text and 'ERR_' not in m.text else None)
    p = lambda name: os.path.join(SHOTS, f'{label}-{name}.png')

    def home():
        page.goto(f'{BASE}/demo')
        expect(page.get_by_test_id('demo-banner')).to_be_visible()
        expect(page.get_by_test_id('topbar')).to_contain_text('Enviamos para todo o Brasil')
        expect(page.get_by_test_id('hero')).to_be_visible()
        expect(page.get_by_test_id('hero-slide')).to_have_count(2)
        expect(page.get_by_test_id('category-circles').locator('.cat')).to_have_count(6)
        expect(page.get_by_test_id('showcase')).to_have_count(6)
        expect(page.get_by_test_id('promo-banners')).to_be_visible()
        expect(page.get_by_test_id('trust').locator('.trust-item')).to_have_count(4)
        expect(page.get_by_test_id('newsletter')).to_be_visible()
        first = page.get_by_test_id('showcase').first.get_by_test_id('product-card').first
        expect(first.get_by_test_id('card-pix')).to_contain_text('com Pix')
        expect(first.locator('.card-off')).to_contain_text('% OFF')
        page.wait_for_timeout(500)
        page.screenshot(path=p('01-home'))
        page.screenshot(path=p('01-home-full'), full_page=True)
    check(f'[{label}] página inicial: barra, banners, categorias, vitrines, selos e newsletter', home)

    def topbar_rotates():
        page.goto(f'{BASE}/demo')
        bar = page.get_by_test_id('topbar')
        before = bar.locator('.adbar-msg').inner_text()
        bar.get_by_label('Próxima mensagem').click()
        expect(bar.locator('.adbar-msg')).not_to_have_text(before)
    check(f'[{label}] barra superior alterna mensagens', topbar_rotates)

    def sold_out_last():
        page.goto(f'{BASE}/demo')
        expect(page.get_by_test_id('showcase').first.get_by_test_id('card-stock').first).to_be_attached()
        cards = page.get_by_test_id('showcase').nth(0).get_by_test_id('card-stock').all_text_contents()
        assert cards[-1] == '' and '' not in cards[:-1], cards  # esgotado: botão ESGOTADO, sem texto de estoque
    check(f'[{label}] esgotados aparecem no fim da vitrine', sold_out_last)

    def nav_category():
        page.goto(f'{BASE}/demo')
        if mobile:
            page.get_by_test_id('menu-button').click()
            expect(page.get_by_test_id('mobile-menu')).to_be_visible()
            page.screenshot(path=p('02-menu'))
            page.get_by_test_id('mobile-menu').get_by_role('link', name='Camisetas').click()
        else:
            page.get_by_test_id('categories-button').click()
            expect(page.get_by_test_id('categories-menu')).to_be_visible()
            page.screenshot(path=p('02-menu-categorias'))
            page.get_by_test_id('categories-menu').get_by_role('link', name='Camisetas').click()
        expect(page.locator('h1.page-title')).to_have_text('Camisetas')
        expect(page).to_have_url(f'{BASE}/demo/categoria/camisetas')
        expect(page.get_by_test_id('product-card')).to_have_count(6)
    check(f'[{label}] navegação por categoria', nav_category)

    def catalog_filters():
        page.goto(f'{BASE}/demo/produtos')
        expect(page.get_by_test_id('product-card')).to_have_count(23)
        page.get_by_test_id('sort').select_option('menor-preco')
        page.wait_for_timeout(200)
        nums = [money(x) for x in page.get_by_test_id('card-price').all_inner_texts()]
        in_stock = nums[:-2]  # os 2 esgotados vão para o fim
        assert in_stock == sorted(in_stock), nums
        page.screenshot(path=p('03-catalogo'))
        page.goto(f'{BASE}/demo/produtos?ordem=promocoes')
        expect(page.get_by_test_id('product-card')).to_have_count(19)
        page.goto(f'{BASE}/demo/produtos?q=linho')
        expect(page.get_by_test_id('product-card')).to_have_count(1)
        page.goto(f'{BASE}/demo/categoria/calcas-bermudas?tamanho=44')
        expect(page.get_by_test_id('product-card')).to_have_count(3)  # alfaiataria preta, jeans e bermuda bege têm 44 em estoque
    check(f'[{label}] catálogo: ordenação, ofertas, busca e filtro de tamanho', catalog_filters)

    def product_page():
        page.goto(f'{BASE}/demo/produto/demo-04/polo')
        expect(page.get_by_test_id('pdp')).to_be_visible()
        expect(page.locator('.pdp-info h1')).to_have_text('Polo Piquet Classic - Azul Marinho')
        expect(page.get_by_test_id('pdp-pix')).to_contain_text('180,41')  # 189,90 com 5% no Pix
        page.get_by_test_id('payment-toggle').click()
        expect(page.get_by_test_id('payment-details')).to_contain_text('12 x de')
        page.get_by_test_id('add-to-cart').click()
        expect(page.get_by_test_id('pdp-error')).to_have_text('Selecione um tamanho.')
        page.get_by_role('radio', name='Branca', exact=True).click()
        expect(page.get_by_test_id('selected-color')).to_have_text('Branca')
        assert page.get_by_test_id('size-P').is_disabled(), 'P branca deveria estar esgotado'
        page.get_by_test_id('size-M').click()
        expect(page.get_by_test_id('stock-msg')).to_have_text('Últimas unidades · 2 em estoque')
        buy = page.locator('.pdp .buy')
        buy.get_by_label('Aumentar').click()
        expect(buy.get_by_test_id('qty-value')).to_have_text('2')
        expect(buy.get_by_label('Aumentar')).to_be_disabled()
        page.get_by_test_id('cep-input-product').fill('29050-000')
        page.get_by_test_id('cep-submit-product').click()
        expect(page.get_by_test_id('ship-options-product').locator('li')).to_have_count(4)
        page.screenshot(path=p('04-produto'))
        page.get_by_test_id('add-to-cart').click()
        expect(page.get_by_test_id('added-popover')).to_be_visible()
        expect(page.get_by_test_id('added-popover')).to_contain_text('Adicionado ao carrinho!')
        expect(page.get_by_test_id('cart-count')).to_have_text('2')
        expect(page.get_by_test_id('added-line')).to_contain_text('Você já adicionou este produto')
        page.screenshot(path=p('05-adicionado'))
        expect(page.get_by_test_id('related').get_by_test_id('product-card').first).to_be_visible()
    check(f'[{label}] produto: preços, Pix, parcelas, cor/tamanho, limite, frete por CEP e aviso de adicionado', product_page)

    def quick_buy():
        page.goto(f'{BASE}/demo')
        cap = page.get_by_test_id('product-card').filter(has_text='Boné Aba Curva Classic - Preto')
        cap.get_by_test_id('card-buy').click()  # variação única: adiciona direto
        expect(page.get_by_test_id('cart-count')).to_have_text('3')
        tee = page.get_by_test_id('product-card').filter(has_text='Camiseta Essential Algodão Pima - Preta').first
        tee.get_by_test_id('card-buy').click()
        modal = page.get_by_test_id('quick-buy')
        expect(modal).to_be_visible()
        modal.get_by_test_id('size-M').click()
        page.screenshot(path=p('06-compra-rapida'))
        modal.get_by_test_id('quick-add').click()
        expect(modal).to_have_count(0)
        expect(page.get_by_test_id('cart-count')).to_have_text('4')
    check(f'[{label}] botão COMPRAR do card: direto (variação única) e compra rápida', quick_buy)

    def cart_drawer():
        page.get_by_test_id('cart-button').click()
        drawer = page.get_by_test_id('cart-drawer')
        expect(drawer).to_be_visible()
        expect(drawer.get_by_test_id('cart-line')).to_have_count(3)
        subtotal = money(drawer.get_by_test_id('cart-subtotal').inner_text())
        assert abs(subtotal - (189.9 * 2 + 129.9 + 129.9)) < 0.01, subtotal
        drawer.get_by_test_id('cep-input-cart').fill('01310100')
        drawer.get_by_test_id('cep-submit-cart').click()
        expect(drawer.get_by_test_id('ship-options-cart').locator('li')).to_have_count(2)  # fora da Grande Vitória: só Correios
        expect(drawer.get_by_test_id('cart-shipping')).to_have_text('Grátis')  # acima de R$ 299
        drawer.get_by_test_id('coupon-input').fill('bemvindo5')
        drawer.get_by_test_id('coupon-submit').click()
        expect(drawer.get_by_test_id('coupon-applied')).to_contain_text('BEMVINDO5')
        disc = money(drawer.get_by_test_id('cart-discount').inner_text())
        total = money(drawer.get_by_test_id('cart-total').inner_text())
        assert abs(disc - round(subtotal * 0.05, 2)) < 0.011 and abs(total - (subtotal - disc)) < 0.011, (subtotal, disc, total)
        expect(drawer.get_by_test_id('cart-pix')).to_contain_text('com Pix')
        drawer.get_by_test_id('checkout').click()
        expect(drawer.get_by_test_id('checkout-pending')).to_be_visible()
        page.screenshot(path=p('07-carrinho-lateral'))
        page.keyboard.press('Escape')
        expect(drawer).to_have_count(0)
    check(f'[{label}] carrinho lateral: itens, frete por CEP, frete grátis, cupom, total, Pix e iniciar compra', cart_drawer)

    def cart_persist():
        page.reload()
        page.goto(f'{BASE}/demo/carrinho')
        expect(page.get_by_test_id('cart-line')).to_have_count(3)
        page.get_by_test_id('cart-line').filter(has_text='Boné').get_by_test_id('remove-line').click()
        expect(page.get_by_test_id('cart-line')).to_have_count(2)
        expect(page.get_by_test_id('cart-count')).to_have_text('3')
    check(f'[{label}] carrinho persiste após recarregar e remove itens', cart_persist)

    def sold_out():
        page.goto(f'{BASE}/demo/produto/demo-06/x')
        expect(page.get_by_test_id('add-to-cart')).to_be_disabled()
        expect(page.get_by_test_id('add-to-cart')).to_have_text('Esgotado')
    check(f'[{label}] produto esgotado não pode ser comprado', sold_out)

    def info_pages():
        page.goto(f'{BASE}/demo/termos-de-uso')
        expect(page.get_by_test_id('info-text')).to_contain_text('condições de venda')
        page.goto(f'{BASE}/demo/trocas-e-devolucoes')
        expect(page.get_by_test_id('info-text')).to_contain_text('30 dias')
        page.goto(f'{BASE}/demo/contato')
        href = page.get_by_test_id('contact-wa').get_attribute('href')
        assert href.startswith('https://wa.me/5527999990000'), href
        page.goto(f'{BASE}/demo/minha-conta')
        expect(page.get_by_test_id('account-pending')).to_be_visible()
        footer = page.get_by_test_id('footer')
        expect(footer.get_by_role('link', name='Termos de uso')).to_be_visible()
        expect(footer).to_contain_text('Meios de pagamento')
        footer.scroll_into_view_if_needed()
        page.screenshot(path=p('08-rodape'))
    check(f'[{label}] institucionais (inclui termos de uso), contato, conta e rodapé completo', info_pages)

    def not_found():
        page.goto(f'{BASE}/demo/produto/nao-existe')
        expect(page.get_by_test_id('not-found')).to_be_visible()
        page.goto(f'{BASE}/loja-que-nao-existe')
        expect(page.get_by_test_id('store-notfound')).to_be_visible()
        page.goto(f'{BASE}/demo/pagina/inexistente')
        expect(page.get_by_test_id('not-found')).to_be_visible()
    check(f'[{label}] loja, produto e página inexistentes tratados', not_found)

    def back_button():
        page.goto(f'{BASE}/demo')
        page.get_by_test_id('card-name').first.click()
        expect(page.get_by_test_id('pdp')).to_be_visible()
        page.go_back()
        expect(page.get_by_test_id('hero')).to_be_visible()
    check(f'[{label}] botão voltar do navegador', back_button)

    def no_overflow():
        for path in ['/demo', '/demo/produtos', '/demo/produto/demo-04/x', '/demo/carrinho', '/demo/contato']:
            page.goto(BASE + path)
            page.wait_for_timeout(200)
            w = page.evaluate('document.documentElement.scrollWidth - window.innerWidth')
            assert w <= 1, f'{path}: rolagem horizontal de {w}px'
    check(f'[{label}] sem rolagem horizontal (responsivo)', no_overflow)

    check(f'[{label}] nenhum erro de JavaScript no console', lambda: (_ for _ in ()).throw(AssertionError('; '.join(errors[:3]))) if errors else None)
    ctx.close()


with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    run(browser, 'desktop', {'width': 1366, 'height': 860}, False)
    run(browser, 'celular', {'width': 390, 'height': 844}, True)
    browser.close()

ok = sum(1 for r in results if r[0] == 'OK')
for status, name in results:
    print(f'{status:7} {name}')
print(f'\n{ok}/{len(results)} testes passaram')
sys.exit(0 if ok == len(results) else 1)
