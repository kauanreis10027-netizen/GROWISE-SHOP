import { Fragment, useEffect, useRef, useState } from 'react';
import { Link } from '../../../lib/router.jsx';
import { useStore } from '../../../store/StoreContext.jsx';
import { usePageMeta } from '../../../lib/seo.js';
import { categoryImage } from '../../../data/categoryArtDark.js';
import { ProductRail, ProductList } from '../components/ProductCard.jsx';
import { ExampleChip, StoreLink } from '../components/ui.jsx';
import { Icon, TRUST_ICONS } from '../components/Icons.jsx';
import '../hero-cats.css';

// ---------- Banner em vídeo (Etapa 4.2) ----------
// Toca sozinho, sem som, em repetição e sem controles. Para não pesar a loja:
// - só baixa o vídeo quando o banner está (quase) na tela e é o slide atual; fora disso, pausa;
// - no celular usa o vídeo de celular (mais leve), se houver;
// - quem pediu menos animação no aparelho, ou está economizando dados, vê só a capa (imagem).
const mq = (q) => typeof window !== 'undefined' && window.matchMedia && window.matchMedia(q).matches;
function BannerVideo({ b, active, eager }) {
  const ref = useRef(null);
  const [near, setNear] = useState(false);
  const mobile = mq('(max-width: 767px)');
  const src = (mobile && b.mobileVideoUrl) || b.videoUrl;
  const poster = (mobile && b.mobileVideoUrl ? b.mobilePosterUrl : b.posterUrl) || b.posterUrl || b.imageUrl || undefined;
  const still = mq('(prefers-reduced-motion: reduce)') || (typeof navigator !== 'undefined' && navigator.connection && navigator.connection.saveData === true);
  useEffect(() => {
    const el = ref.current;
    if (!el || still || typeof IntersectionObserver === 'undefined') { setNear(true); return undefined; }
    const io = new IntersectionObserver(([e]) => setNear(e.isIntersecting), { rootMargin: '200px' });
    io.observe(el);
    return () => io.disconnect();
  }, [still]);
  const play = near && active && !still;
  useEffect(() => {
    const v = ref.current;
    if (!v || still) return;
    if (play) { const p = v.play(); if (p && p.catch) p.catch(() => { /* navegador bloqueou: fica a capa */ }); } else v.pause();
  }, [play, still, src]);
  if (still) return poster ? <img src={poster} alt={b.alt || ''} loading={eager ? 'eager' : 'lazy'} /> : null;
  const portrait = !mobile || !b.mobileVideoUrl ? (b.videoH > b.videoW * 1.05) : false;
  if (portrait && !mobile) {
    return (
      <div className="slide-video slide-video-fit">
        {poster && <img className="slide-video-bg" src={poster} alt="" aria-hidden="true" />}
        <video ref={ref} src={near || eager ? src : undefined} poster={poster} muted loop playsInline autoPlay={eager}
          preload={eager ? 'auto' : 'none'} disablePictureInPicture disableRemotePlayback controls={false} aria-label={b.alt || undefined} data-testid="hero-video" />
      </div>
    );
  }
  return (
    <video ref={ref} className="slide-video" src={near || eager ? src : undefined} poster={poster} muted loop playsInline autoPlay={eager}
      preload={eager ? 'auto' : 'none'} disablePictureInPicture disableRemotePlayback controls={false} aria-label={b.alt || undefined} data-testid="hero-video"
      onContextMenu={(e) => e.preventDefault()} />
  );
}

// Blocos que aparecem com um leve movimento ao entrar na tela (sem nada se o cliente pediu menos movimento)
function useReveal() {
  useEffect(() => {
    const els = Array.from(document.querySelectorAll('.reveal:not(.in)'));
    if (!('IntersectionObserver' in window) || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) { els.forEach((el) => el.classList.add('in')); return undefined; }
    const io = new IntersectionObserver((entries) => entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px' });
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  });
}

// Proporção (largura ÷ altura) de cada banner, medida no navegador a partir da imagem real.
// Serve para o banner ter a altura certa da imagem (sem faixas vazias nos lados).
function useBannerRatios(banners) {
  const [ratios, setRatios] = useState({});
  const key = banners.map((b) => b.videoUrl ? `v:${b.videoW}x${b.videoH}` : b.imageUrl).join('|');
  useEffect(() => {
    let alive = true;
    banners.forEach((b, idx) => {
      if (b.videoUrl) {
        if (b.videoW && b.videoH) setRatios((r) => ({ ...r, [idx]: b.videoW / b.videoH }));
        return;
      }
      if (!b.imageUrl) return;
      const img = new Image();
      img.onload = () => { if (alive && img.naturalWidth && img.naturalHeight) setRatios((r) => ({ ...r, [idx]: img.naturalWidth / img.naturalHeight })); };
      img.src = b.imageUrl;
    });
    return () => { alive = false; };
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  return ratios;
}
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

// ---------- Carrossel principal (automático + manual) + banner lateral ----------
function BannerSlider({ banners, full }) {
  const [i, setI] = useState(0);
  const n = banners.length;
  const touch = useRef(null);
  const ratios = useBannerRatios(banners);
  // altura do banner = proporção do 1º banner (limitada: nem fino demais, nem alto demais)
  const frame = full && ratios[0] ? clamp(ratios[0], 2, 4.2) : 0;
  useEffect(() => {
    if (n < 2) return undefined;
    // troca sozinha a cada 10 s, sem setas nem bolinhas (no celular ainda dá para arrastar com o dedo)
    const t = setTimeout(() => setI((x) => (x + 1) % n), 10000);
    return () => clearTimeout(t);
  }, [n, i, banners]);
  const go = (d) => setI((x) => (x + d + n) % n);
  // imagem quase com a mesma proporção do banner: preenche tudo (sem fundo desfocado nos lados)
  const fits = (idx) => {
    const r = ratios[idx];
    const f = frame || (full ? 3 : 641 / 437);
    return !!r && Math.abs(r / f - 1) <= 0.18;
  };
  return (
    <div className="slider" data-testid="hero" style={frame ? { '--hero-r': frame } : undefined}
      onTouchStart={(e) => { touch.current = e.touches[0].clientX; }}
      onTouchEnd={(e) => { const dx = e.changedTouches[0].clientX - (touch.current ?? 0); if (Math.abs(dx) > 40) go(dx < 0 ? 1 : -1); }}>
      <div className="slider-track" style={{ transform: `translateX(-${i * 100}%)` }}>
        {banners.map((b, idx) => (
          <StoreLink key={b.id || idx} href={b.href} className={`slide${(b.videoUrl ? b.mobileVideoUrl : b.mobileImageUrl) ? '' : ' no-mobile'}`} aria-hidden={idx !== i} tabIndex={idx === i ? 0 : -1} data-testid="hero-slide">
            {b.videoUrl ? <BannerVideo b={b} active={idx === i} eager={idx === 0} /> : (
              // qualquer resolução: se a proporção bate com o banner, a imagem preenche tudo;
              // se for bem diferente, aparece inteira e o espaço que sobra leva a própria imagem desfocada por trás
              <span className={`slide-fit${fits(idx) ? ' is-cover' : ''}`}>
                <picture className="slide-fit-bg" aria-hidden="true">
                  {b.mobileImageUrl && <source media="(max-width: 767px)" srcSet={b.mobileImageUrl} />}
                  <img src={b.imageUrl} alt="" loading={idx === 0 ? 'eager' : 'lazy'} />
                </picture>
                <picture className="slide-fit-main">
                  {b.mobileImageUrl && <source media="(max-width: 767px)" srcSet={b.mobileImageUrl} />}
                  <img src={b.imageUrl} alt={b.alt || ''} loading={idx === 0 ? 'eager' : 'lazy'} decoding="async" />
                </picture>
              </span>
            )}
            {b.example && <ExampleChip edit={b.example.edit}>Exemplo · {b.example.label}</ExampleChip>}
            {(b.title || b.subtitle || b.buttonText) && (
              <span className="slide-text">
                {b.title && <strong className="slide-title">{b.title}</strong>}
                {b.subtitle && <span className="slide-sub">{b.subtitle}</span>}
                {b.buttonText && <span className="slide-btn">{b.buttonText}</span>}
              </span>
            )}
          </StoreLink>
        ))}
      </div>
    </div>
  );
}

function Banners({ banners, side }) {
  if (!banners.length && !side) return null;
  // sem banner lateral: o banner principal vai de ponta a ponta da tela
  const full = banners.length > 0 && !side;
  const grid = (
    <div className={`banners-grid${side && banners.length ? '' : ' single'}`}>
      {banners.length > 0 && <BannerSlider banners={banners} full={full} />}
      {side && (
        <StoreLink href={side.href} className="side-banner" data-testid="side-banner">
          <img src={side.imageUrl} alt={side.alt || ''} />
          {side.example && <ExampleChip edit={side.example.edit}>Exemplo · {side.example.label}</ExampleChip>}
        </StoreLink>
      )}
    </div>
  );
  return (
    <section className={`banners${full ? ' full' : ''}`}>
      {full ? grid : <div className="wrap">{grid}</div>}
    </section>
  );
}

// ---------- Categorias em círculos ----------
function CategoryCircles({ items }) {
  const store = useStore();
  if (!items.length) return null;
  return (
    <section className="section" style={{ paddingTop: 30 }} data-testid="category-circles">
      <div className="wrap">
        <div className="cats">
          <h2 className="cats-title">Categorias{items.some((c) => c.demo) && <><br /><ExampleChip edit="categorias" className="inline">Exemplos · crie as suas</ExampleChip></>}</h2>
          <div className="cats-list">
            {items.map((c) => {
              const img = categoryImage(c);
              return (
                <Link key={c.slug} to={store.path(`categoria/${c.slug}`)} className="cat">
                  <span className="cat-img">{img && <img src={img} alt="" loading="lazy" />}</span>
                  <span className="cat-name">{c.name.split('/').map((part, i) => <span key={i}>{i > 0 && <>/<wbr /></>}{part}</span>)}</span>
                </Link>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}

function PromoBanners({ items, pair = 0 }) {
  const store = useStore();
  const list = (items || []).slice(pair * 2, pair * 2 + 2).filter(Boolean);
  if (!list.length) return null;
  return (
    <section className="section reveal" data-testid="promo-banners">
      <div className={`wrap promo-banners${list.length === 1 ? ' single' : ''}`}>
        {list.map((b, idx) => (
          <StoreLink key={b.id || idx} href={b.href} className={`promo-banner${b.title || b.subtitle ? ' has-text tone-' + (b.tone || 'photo') : ''}`}><img src={b.imageUrl} alt={b.alt || ''} loading="lazy" />
            {(b.title || b.subtitle) && (
              <span className="promo-text">
                <em className="promo-kicker">{store.store.name}</em>
                {b.title && <strong>{b.title}</strong>}
                {b.subtitle && <small>{b.subtitle}</small>}
                <svg className="promo-arrow" viewBox="0 0 64 34" aria-hidden="true"><path d="M8 10c-6 6 2 14 8 8s-2-14-8-6c-6 9 4 20 18 16 9-2 18-8 26-15" /><path d="M44 8l9 5-8 7" /></svg>
              </span>
            )}
            {b.example && <ExampleChip edit={b.example.edit}>Exemplo · {b.example.label}</ExampleChip>}</StoreLink>
        ))}
      </div>
    </section>
  );
}

// Faixa de marcas: logos que a loja enviou, em círculos (como nas lojas de referência)
function Brands({ items }) {
  if (!items?.length) return null;
  return (
    <section className="section reveal" data-testid="brands">
      <div className="wrap brands" aria-label="Marcas">
        {items.map((b) => {
          const inner = <span className="brand-img"><img src={b.imageUrl} alt={b.name || 'Marca'} loading="lazy" /></span>;
          // clique na marca: a página com os produtos dela (ou o link que a loja escolheu)
          const href = b.href || (b.name ? `produtos?marca=${encodeURIComponent(b.name)}` : '');
          return href ? <StoreLink key={b.id} href={href} className="brand" title={b.name}>{inner}{b.name && <span className="brand-name">{b.name}</span>}</StoreLink>
            : <span key={b.id} className="brand" title={b.name}>{inner}</span>;
        })}
      </div>
    </section>
  );
}

function Trust({ items }) {
  if (!items.length) return null;
  return (
    <section className="section reveal" data-testid="trust">
      <div className="wrap trust">
        {items[0]?.example && <ExampleChip edit="inicio" className="corner">Benefícios de exemplo · coloque os seus</ExampleChip>}
        {items.map((t, idx) => {
          const Ico = TRUST_ICONS[t.icon] || Icon.Check;
          return (
            <div key={idx} className="trust-item">
              <span className="trust-icon"><Ico /></span>
              <span className="trust-body">
                <strong>{t.title}</strong>
                {t.text && <span>{t.text}</span>}
              </span>
            </div>
          );
        })}
      </div>
    </section>
  );
}

// Bloco "texto com imagem" (seção opcional da página inicial)
function TextImage({ b }) {
  if (!b.title && !b.text) return null;
  return (
    <section className="section" data-testid="text-image">
      <div className={`wrap text-image${b.imageUrl ? '' : ' no-img'}`}>
        {b.imageUrl && <img src={b.imageUrl} alt="" loading="lazy" />}
        <div>
          {b.title && <h2 className="section-title">{b.title}</h2>}
          {b.text && <p className="prose">{b.text}</p>}
        </div>
      </div>
    </section>
  );
}

// Produtos de uma vitrine conforme a origem configurada pela loja.
function showcaseProducts(store, sc) {
  const all = store.products || [];
  let list;
  if (sc.source === 'featured') list = (store.store.featuredProductIds || []).map((id) => store.productById(id)).filter(Boolean);
  else if (sc.source === 'sale') list = all.filter((p) => p.compareAtPrice && p.stock !== 'out');
  else if (sc.source === 'new') list = [...all].sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
  else list = all.filter((p) => p.category?.slug === sc.categorySlug);
  return list.slice(0, Math.max(1, Math.min(Number(sc.limit) || 15, 30)));
}

function Showcase({ sc }) {
  const store = useStore();
  const products = showcaseProducts(store, sc);
  if (!products.length) return null;
  const category = sc.source === 'category' ? store.categories.find((c) => c.slug === sc.categorySlug) : null;
  const title = sc.title || category?.name || 'Destaques';
  const more = category ? store.path(`categoria/${category.slug}`) : sc.source === 'sale' ? store.path('produtos?ordem=promocoes') : store.path('produtos');
  return (
    <section className="section reveal" data-testid="showcase">
      <div className="wrap">
        <div className="section-head">
          <h2 className="section-title">{title}</h2>
          <Link to={more}>Ver todos</Link>
        </div>
        {sc.layout === 'list' ? <ProductList products={products} /> : <ProductRail products={products} label={title} />}
      </div>
    </section>
  );
}

// Página inicial montada a partir de store.showcases (ordem e tipo de cada bloco definidos pela loja).
export function HomePage() {
  const store = useStore();
  const s = store.store;
  const circles = (s.categories?.length ? s.categories : store.categories.map((c) => ({ slug: c.slug })))
    .map((c) => {
      const cat = store.categories.find((x) => x.slug === c.slug);
      return cat ? { slug: cat.slug, name: c.name || cat.name, imageUrl: c.imageUrl || cat.imageUrl, demo: !!(c.demo || cat.demo) } : null;
    })
    .filter(Boolean);
  const blocks = s.showcases?.length ? s.showcases
    : [{ id: 'f', source: 'featured', title: 'Destaques' }, ...store.categories.map((c) => ({ id: c.slug, source: 'category', categorySlug: c.slug }))];

  const firstTrust = blocks.findIndex((b) => b.type === 'trust');
  useReveal();

  usePageMeta({ title: s.seo?.title || `${s.name} | Loja virtual`, description: s.seo?.description || s.texts?.footer || `Compre online na ${s.name}.`, image: s.banners?.[0]?.imageUrl, themeColor: s.theme?.headerBg });

  return (
    <>
      <Banners banners={s.banners || []} side={(s.sideBanners || [])[0]} />
      {s.showCategoryCircles !== false && <CategoryCircles items={circles} />}
      {blocks.map((b, idx) => {
        const key = b.id || idx;
        if (b.type === 'promoBanners') return <PromoBanners key={key} items={s.promoBanners || []} pair={b.pair || 0} />;
        // as marcas aparecem logo antes dos benefícios
        if (b.type === 'trust') return <Fragment key={key}>{idx === firstTrust && <Brands items={s.brands} />}<Trust items={s.trust || []} /></Fragment>;
        if (b.type === 'textImage') return <TextImage key={key} b={b} />;
        return <Showcase key={key} sc={b} />;
      })}
      {firstTrust < 0 && <Brands items={s.brands} />}
    </>
  );
}
