import { useEffect, useRef, useState } from 'react';
import { Link } from '../../../lib/router.jsx';
import { useStore } from '../../../store/StoreContext.jsx';
import { usePageMeta } from '../../../lib/seo.js';
import { ProductRail, ProductList } from '../components/ProductCard.jsx';
import { ExampleChip, StoreLink } from '../components/ui.jsx';
import { Icon, TRUST_ICONS } from '../components/Icons.jsx';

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

// ---------- Carrossel principal (automático + manual) + banner lateral ----------
function BannerSlider({ banners }) {
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  const n = banners.length;
  const touch = useRef(null);
  useEffect(() => {
    if (n < 2 || paused) return undefined;
    // troca automática a cada 10 s; as setas e as bolinhas continuam funcionando
    const t = setTimeout(() => setI((x) => (x + 1) % n), 10000); // 10 s por banner (imagem ou vídeo)
    return () => clearTimeout(t);
  }, [n, paused, i, banners]);
  const go = (d) => setI((x) => (x + d + n) % n);
  return (
    <div className="slider" data-testid="hero" onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}
      onTouchStart={(e) => { touch.current = e.touches[0].clientX; }}
      onTouchEnd={(e) => { const dx = e.changedTouches[0].clientX - (touch.current ?? 0); if (Math.abs(dx) > 40) go(dx < 0 ? 1 : -1); }}>
      <div className="slider-track" style={{ transform: `translateX(-${i * 100}%)` }}>
        {banners.map((b, idx) => (
          <StoreLink key={b.id || idx} href={b.href} className={`slide${(b.videoUrl ? b.mobileVideoUrl : b.mobileImageUrl) ? '' : ' no-mobile'}`} aria-hidden={idx !== i} tabIndex={idx === i ? 0 : -1} data-testid="hero-slide">
            {b.videoUrl ? <BannerVideo b={b} active={idx === i} eager={idx === 0} /> : (
              <picture>
                {b.mobileImageUrl && <source media="(max-width: 767px)" srcSet={b.mobileImageUrl} />}
                <img src={b.imageUrl} alt={b.alt || ''} loading={idx === 0 ? 'eager' : 'lazy'} />
              </picture>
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
      {n > 1 && (
        <>
          <button className="slider-arrow prev" onClick={() => go(-1)} aria-label="Banner anterior"><Icon.Left /></button>
          <button className="slider-arrow next" onClick={() => go(1)} aria-label="Próximo banner" data-testid="hero-next"><Icon.Right /></button>
          <div className="slider-dots">
            {banners.map((b, idx) => <button key={b.id || idx} className={idx === i ? 'on' : ''} onClick={() => setI(idx)} aria-label={`Banner ${idx + 1}`} aria-current={idx === i} />)}
          </div>
        </>
      )}
    </div>
  );
}

function Banners({ banners, side }) {
  if (!banners.length && !side) return null;
  return (
    <section className="banners">
      <div className="wrap">
        <div className={`banners-grid${side && banners.length ? '' : ' single'}`}>
          {banners.length > 0 && <BannerSlider banners={banners} />}
          {side && (
            <StoreLink href={side.href} className="side-banner" data-testid="side-banner">
              <img src={side.imageUrl} alt={side.alt || ''} />
              {side.example && <ExampleChip edit={side.example.edit}>Exemplo · {side.example.label}</ExampleChip>}
            </StoreLink>
          )}
        </div>
      </div>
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
            {items.map((c) => (
              <Link key={c.slug} to={store.path(`categoria/${c.slug}`)} className="cat">
                <span className="cat-img">{c.imageUrl && <img src={c.imageUrl} alt="" loading="lazy" />}</span>
                <span className="cat-name">{c.name.split('/').map((part, i) => <span key={i}>{i > 0 && <>/<wbr /></>}{part}</span>)}</span>
              </Link>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

function PromoBanners({ items }) {
  if (!items.length) return null;
  return (
    <section className="section" data-testid="promo-banners">
      <div className="wrap promo-banners">
        {items.map((b, idx) => (
          <StoreLink key={b.id || idx} href={b.href} className={`promo-banner${b.title || b.subtitle ? ' has-text tone-' + (b.tone || 'photo') : ''}`}><img src={b.imageUrl} alt={b.alt || ''} loading="lazy" />
            {(b.title || b.subtitle) && <span className="promo-text">{b.title && <strong>{b.title}</strong>}{b.subtitle && <small>{b.subtitle}</small>}</span>}{b.example && <ExampleChip edit={b.example.edit}>Exemplo · {b.example.label}</ExampleChip>}</StoreLink>
        ))}
      </div>
    </section>
  );
}

function Trust({ items }) {
  if (!items.length) return null;
  return (
    <section className="section" data-testid="trust">
      <div className="wrap trust">
        {items[0]?.example && <ExampleChip edit="inicio" className="corner">Benefícios de exemplo · coloque os seus</ExampleChip>}
        {items.map((t, idx) => {
          const Ico = TRUST_ICONS[t.icon] || Icon.Check;
          return (
            <div key={idx} className="trust-item">
              <span className="trust-icon"><Ico /></span>
              <strong>{t.title}</strong>
              {t.text && <span>{t.text}</span>}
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
    <section className="section" data-testid="showcase">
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

  usePageMeta({ title: s.seo?.title || `${s.name} | Loja virtual`, description: s.seo?.description || s.texts?.footer || `Compre online na ${s.name}.`, image: s.banners?.[0]?.imageUrl, themeColor: s.theme?.headerBg });

  return (
    <>
      <Banners banners={s.banners || []} side={(s.sideBanners || [])[0]} />
      {s.showCategoryCircles !== false && <CategoryCircles items={circles} />}
      {blocks.map((b, idx) => {
        const key = b.id || idx;
        if (b.type === 'promoBanners') return <PromoBanners key={key} items={s.promoBanners || []} />;
        if (b.type === 'trust') return <Trust key={key} items={s.trust || []} />;
        if (b.type === 'textImage') return <TextImage key={key} b={b} />;
        return <Showcase key={key} sc={b} />;
      })}
    </>
  );
}
