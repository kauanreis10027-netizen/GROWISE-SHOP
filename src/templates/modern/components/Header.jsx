import { useEffect, useRef, useState } from 'react';
import { Link, useRouter } from '../../../lib/router.jsx';
import { useStore } from '../../../store/StoreContext.jsx';
import { useCart } from '../../../cart/CartContext.jsx';
import { useAccount } from '../../../account/AccountContext.jsx';
import { formatPrice, discountPercent, whatsappLink } from '../../../lib/format.js';
import { INFO_PAGES, pageText } from '../pages/infoPages.js';
import { Drawer, ExampleChip, StoreLink } from './ui.jsx';
import { infoLinks } from '../pages/InfoPage.jsx';
import { Icon } from './Icons.jsx';

function AccountLabel() {
  const acc = useAccount();
  return acc.loggedIn
    ? <span className="desktop-only" style={{ display: 'block', color: 'inherit' }}><strong>Olá, {acc.account.first_name}!</strong><span>Minha conta</span></span>
    : <span className="desktop-only" style={{ display: 'block', color: 'inherit' }}><strong>Olá! Faça login</strong><span>Ou cadastre-se</span></span>;
}

function TopBar({ messages, example }) {
  const [i, setI] = useState(0);
  const n = messages.length;
  useEffect(() => {
    if (n < 2) return undefined;
    const t = setInterval(() => setI((x) => (x + 1) % n), 4500);
    return () => clearInterval(t);
  }, [n]);
  return (
    <div className="adbar" data-testid="topbar">
      <div className="wrap">
        {n > 1 && <button onClick={() => setI((i - 1 + n) % n)} aria-label="Mensagem anterior"><Icon.Left /></button>}
        <div className="adbar-msg" aria-live="polite">{messages[i % n]}</div>
        {example && <ExampleChip edit="inicio:avisos" className="adbar-ex">Exemplo</ExampleChip>}
        {n > 1 && <button onClick={() => setI((i + 1) % n)} aria-label="Próxima mensagem"><Icon.Right /></button>}
      </div>
    </div>
  );
}

// Logo animada: sem som, em repetição, sem controles. Só baixa depois que a página carregou; com "menos animação"
// no aparelho (ou economia de dados), mostra a capa parada.
function LogoVideo({ src, poster, name }) {
  const [go, setGo] = useState(false);
  const still = typeof window !== 'undefined' && ((window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) || (navigator.connection && navigator.connection.saveData === true));
  useEffect(() => {
    if (still) return undefined;
    if (document.readyState === 'complete') { const t = setTimeout(() => setGo(true), 300); return () => clearTimeout(t); }
    const on = () => setGo(true);
    window.addEventListener('load', on, { once: true });
    const t = setTimeout(on, 2500);
    return () => { window.removeEventListener('load', on); clearTimeout(t); };
  }, [still]);
  if (still || !go) return poster ? <img src={poster} alt={name} /> : <span className="logo-text">{name}</span>;
  return <video className="logo-video" src={src} poster={poster || undefined} muted loop autoPlay playsInline disablePictureInPicture disableRemotePlayback controls={false} aria-label={name} />;
}

export function Logo({ className = '' }) {
  const store = useStore();
  const s = store.store;
  return (
    <Link to={store.base} className={`logo${(s.logoUrl || s.logoVideoUrl) && s.logoShape === 'round' ? ' round' : ''} ${className}`} aria-label={`${s.name} — início`} data-testid="logo">
      {s.logoVideoUrl ? <LogoVideo src={s.logoVideoUrl} poster={s.logoUrl} name={s.name} />
        : s.logoUrl ? <img src={s.logoUrl} alt={s.name} />
        : s.logoPlaceholder ? <span className="logo-ph" data-edit="identidade" role="button"><i aria-hidden="true">＋</i><span>Adicione<br />sua logo</span></span>
        : <span className="logo-text">{s.name}</span>}
    </Link>
  );
}

function SearchBox({ id }) {
  const store = useStore();
  const { navigate, search } = useRouter();
  const submit = (e) => {
    e.preventDefault();
    const q = String(new FormData(e.currentTarget).get('q') || '').trim();
    navigate(store.path(`produtos${q ? `?q=${encodeURIComponent(q)}` : ''}`));
  };
  return (
    <form className="search" role="search" onSubmit={submit}>
      <label htmlFor={id} className="sr-only">Buscar produtos</label>
      <input id={id} name="q" type="search" placeholder="O que você está buscando?" defaultValue={search.get('q') || ''} key={search.get('q') || ''} data-testid="search-input" autoComplete="off" />
      <button type="submit" aria-label="Buscar"><Icon.Search /></button>
    </form>
  );
}

function AddedPopover() {
  const cart = useCart();
  const a = cart.added;
  if (!a) return null;
  const off = discountPercent(a.price, a.compareAtPrice);
  return (
    <div className="added-pop" role="status" data-testid="added-popover">
      {a.image ? <img src={a.image} alt="" /> : <span />}
      <div>
        <div className="t">{a.name} ({a.size}{a.color && a.color !== 'Única' ? ` · ${a.color}` : ''})</div>
        <div className="p">{a.qty}x {formatPrice(a.price)} {off > 0 && <span className="tag-off">{off}% OFF</span>}</div>
        <div className="ok">Adicionado ao carrinho!</div>
      </div>
      <button className="x" onClick={cart.dismissAdded} aria-label="Fechar aviso"><Icon.Close /></button>
      <div className="actions">
        <button className="btn sm" onClick={() => { cart.dismissAdded(); cart.setDrawerOpen(true); }} data-testid="popover-view-cart">Ver carrinho</button>
      </div>
    </div>
  );
}

export function Header() {
  const store = useStore();
  const cart = useCart();
  const { path } = useRouter();
  const s = store.store;
  const [menu, setMenu] = useState(false);
  const [cats, setCats] = useState(false);
  const catsRef = useRef(null);
  const wa = whatsappLink(s.contact?.whatsapp, `Olá! Vim pela loja virtual da ${s.name}.`);
  const messages = (s.topbar?.messages || []).map((m) => String(m || '').trim()).filter(Boolean);
  const showTop = s.topbar?.enabled !== false && messages.length > 0;
  const pages = INFO_PAGES.filter((p) => p.nav && pageText(s, p.key));

  useEffect(() => {
    if (!cats) return undefined;
    const close = (e) => { if (!catsRef.current?.contains(e.target)) setCats(false); };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [cats]);
  useEffect(() => { setCats(false); setMenu(false); }, [path]);

  // Menu: o que o lojista montou no painel; sem menu próprio, o automático (Início, Produtos, Contato e páginas).
  const auto = [
    { to: store.base, label: 'Início' },
    { to: store.path('produtos'), label: 'Produtos' },
    { to: store.path('contato'), label: 'Contato' },
    ...pages.map((p) => ({ to: store.path(p.slug), label: p.title })),
    ...(s.customPages || []).slice(0, 3).map((p) => ({ to: store.path('p/' + p.slug), label: p.title })),
  ];
  const custom = (s.menu || []).map((m) => ({ href: /^https:\/\//.test(m.href) ? m.href : null, label: m.label, to: /^https:\/\//.test(m.href) ? null : (m.href === 'inicio' ? store.base : store.path(m.href.replace(/^\/+/, ''))) }));
  // Trocas e devoluções e Política de privacidade sempre no menu (páginas obrigatórias), mesmo com menu próprio
  const withPages = custom.length ? [...custom, ...pages.map((p) => ({ to: store.path(p.slug), label: p.title })).filter((p) => !custom.some((c) => c.to === p.to))] : auto;
  const links = withPages.filter((l, i, a) => a.findIndex((x) => (x.to || x.href) === (l.to || l.href)) === i).slice(0, 9);
  const NavItem = ({ l, className }) => (l.href ? <StoreLink href={l.href} className={className}>{l.label}</StoreLink> : <Link to={l.to} className={className}>{l.label}</Link>);

  return (
    <>
      {s.demo && <div className="demo-bar" data-testid="demo-banner">Loja de demonstração — produtos, preços e imagens fictícios, apenas para visualizar o modelo.</div>}
      {s.preview && (s.previewFilled || []).length > 0 && <div className="demo-bar preview-bar" data-testid="preview-example-bar">Prévia: os itens marcados <b>EXEMPLO</b> mostram como a loja fica pronta. Clique neles para trocar pelos seus. Eles somem sozinhos e <b>nunca aparecem na loja publicada</b>.</div>}
      {showTop && <TopBar messages={messages} example={!!s.topbar?.example} />}
      <header className="header" data-testid="header">
        <div className="header-main">
          <div className="wrap">
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
              <button className="head-icon mobile-only" onClick={() => setMenu(true)} aria-label="Abrir menu" data-testid="menu-button"><Icon.Menu /></button>
              <Logo />
            </div>
            <div className="desktop-only" style={{ display: 'flex', justifyContent: 'center', width: '100%' }}><SearchBox id="q-desktop" /></div>
            <div className="head-actions">
              {(!s.capabilities || s.capabilities.customer_accounts || s.capabilities.orders) && !s.preview && <Link to={store.path('minha-conta')} className="account" data-testid="account-link">
                <Icon.User />
                <AccountLabel />
              </Link>}
              {wa && <a className="head-icon" href={wa} target="_blank" rel="noopener noreferrer" aria-label="Falar no WhatsApp"><Icon.WhatsApp /></a>}
              <button className="head-icon" onClick={() => cart.setDrawerOpen(true)} aria-label={`Carrinho com ${cart.count} ${cart.count === 1 ? 'item' : 'itens'}`} data-testid="cart-button">
                <Icon.Basket />
                <span className="cart-badge" data-testid="cart-count">{cart.count}</span>
              </button>
            </div>
          </div>
          <div className="wrap header-search-row mobile-only"><SearchBox id="q-mobile" /></div>
        </div>
        <nav className="header-nav" aria-label="Navegação principal">
          <div className="wrap">
            <div className="nav-cats" ref={catsRef}>
              <button onClick={() => setCats((v) => !v)} aria-expanded={cats} data-testid="categories-button"><Icon.Menu /> Categorias</button>
              {cats && (
                <div className="mega" data-testid="categories-menu">
                  {store.categories.map((c) => <Link key={c.slug} to={store.path(`categoria/${c.slug}`)}>{c.name}</Link>)}
                </div>
              )}
            </div>
            <div className="nav-links">
              {links.map((l) => <NavItem key={l.label + (l.to || l.href)} l={l} className={l.to && path === l.to ? 'active' : ''} />)}
            </div>
          </div>
        </nav>
        <AddedPopover />
      </header>

      <Drawer open={menu} onClose={() => setMenu(false)} side="left" title="Menu" testId="mobile-menu">
        <ul className="menu-list">
          {links.map((l) => <li key={l.label + (l.to || l.href)}><NavItem l={l} /></li>)}
        </ul>
        <div className="menu-sub">Categorias</div>
        <ul className="menu-list">
          {store.categories.map((c) => <li key={c.slug}><Link to={store.path(`categoria/${c.slug}`)}>{c.name}</Link></li>)}
        </ul>
        <div className="menu-sub">Atendimento</div>
        <ul className="menu-list">
          {(!s.capabilities || s.capabilities.customer_accounts || s.capabilities.orders) && !s.preview && <li><Link to={store.path('minha-conta')}>Minha conta</Link></li>}
          {custom.length > 0 && <li><Link to={store.path('contato')}>Contato</Link></li>}
        </ul>
      </Drawer>
    </>
  );
}
