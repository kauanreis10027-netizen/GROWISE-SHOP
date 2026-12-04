import { useMemo, useState } from 'react';
import { useRouter } from '../../../lib/router.jsx';
import { useStore } from '../../../store/StoreContext.jsx';
import { usePageMeta } from '../../../lib/seo.js';
import { sortSizes } from '../../../data/contract.js';
import { slugify } from '../../../lib/format.js';
import { Crumbs, Drawer } from '../components/ui.jsx';
import { ProductGrid } from '../components/ProductCard.jsx';
import { Icon } from '../components/Icons.jsx';
import { NotFoundPage } from './NotFoundPage.jsx';

const SORTS = [
  ['relevancia', 'Mais vendidos'],
  ['novidades', 'Mais novo ao mais antigo'],
  ['menor-preco', 'Preço: menor ao maior'],
  ['maior-preco', 'Preço: maior ao menor'],
  ['a-z', 'A - Z'],
  ['z-a', 'Z - A'],
  ['promocoes', 'Promoções'],
];

function FilterBox({ title, children, defaultOpen = true }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className={`filter${open ? ' open' : ''}`}>
      <button onClick={() => setOpen((v) => !v)} aria-expanded={open}>{title} <Icon.Right /></button>
      {open && <div className="filter-body">{children}</div>}
    </div>
  );
}

export function CatalogPage({ categorySlug }) {
  const store = useStore();
  const { search, navigate } = useRouter();
  const [filtersOpen, setFiltersOpen] = useState(false);

  const category = categorySlug ? store.categories.find((c) => c.slug === categorySlug) : null;
  const q = (search.get('q') || '').trim();
  // página da marca (clique no logo da faixa de marcas): produtos com o nome da marca
  const marca = (search.get('marca') || '').trim().slice(0, 40);
  const sort = search.get('ordem') || 'relevancia';
  const sizes = (search.get('tamanho') || '').split(',').filter(Boolean);
  const colors = (search.get('cor') || '').split(',').filter(Boolean);
  const min = Number(search.get('de')) || 0;
  const max = Number(search.get('ate')) || 0;

  const base = useMemo(() => (store.products || []).filter((p) => !categorySlug || p.category?.slug === categorySlug), [store.products, categorySlug]);
  const allSizes = useMemo(() => sortSizes(base.flatMap((p) => p.sizes)), [base]);
  const allColors = useMemo(() => {
    const m = new Map();
    base.forEach((p) => p.colors.forEach((c) => m.set(slugify(c.name), c)));
    return [...m.entries()];
  }, [base]);

  const results = useMemo(() => {
    const term = slugify(q).replace(/-/g, ' ');
    const brandTerm = slugify(marca).replace(/-/g, ' ');
    const avail = (p, pred) => p.variants.some((v) => v.stock !== 'out' && pred(v));
    let list = base.filter((p) => {
      if (term && !slugify(`${p.name} ${p.category?.name || ''} ${p.description}`).replace(/-/g, ' ').includes(term)) return false;
      // marca cadastrada no estoque; produto sem marca cadastrada: procura a marca no nome
      if (brandTerm && (p.brand ? slugify(p.brand).replace(/-/g, ' ') !== brandTerm
        : !` ${slugify(`${p.name} ${p.description || ''}`).replace(/-/g, ' ')} `.includes(` ${brandTerm}`))) return false;
      if (sizes.length && !avail(p, (v) => sizes.includes(v.size) && (!colors.length || colors.includes(slugify(v.color))))) return false;
      if (colors.length && !avail(p, (v) => colors.includes(slugify(v.color)))) return false;
      if (min && p.price < min) return false;
      if (max && p.price > max) return false;
      if (sort === 'promocoes' && !p.compareAtPrice) return false;
      return true;
    });
    const cmp = {
      'menor-preco': (a, b) => a.price - b.price,
      'maior-preco': (a, b) => b.price - a.price,
      novidades: (a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''),
      'a-z': (a, b) => a.name.localeCompare(b.name, 'pt-BR'),
      'z-a': (a, b) => b.name.localeCompare(a.name, 'pt-BR'),
    }[sort];
    list = [...list].sort((a, b) => ((a.stock === 'out') - (b.stock === 'out')) || (cmp ? cmp(a, b) : 0));
    return list;
  }, [base, q, marca, sizes.join(), colors.join(), min, max, sort]);

  const title = category ? category.name : marca ? marca : q ? `Resultados para “${q}”` : sort === 'promocoes' ? 'Ofertas' : 'Produtos';
  usePageMeta({ title: `${title} | ${store.store.name}`, description: `${title} na ${store.store.name}.` });

  if (categorySlug && !category) return <NotFoundPage message="Esta categoria não existe." />;

  const setParams = (changes) => {
    const p = new URLSearchParams(search);
    Object.entries(changes).forEach(([k, v]) => (v ? p.set(k, v) : p.delete(k)));
    const qs = p.toString();
    navigate(store.path(`${categorySlug ? `categoria/${categorySlug}` : 'produtos'}${qs ? `?${qs}` : ''}`), { replace: true, keepScroll: true });
  };
  const toggle = (key, list, value) => setParams({ [key]: (list.includes(value) ? list.filter((x) => x !== value) : [...list, value]).join(',') });

  const applyPrice = (e) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setParams({ de: String(Number(f.get('de')) || ''), ate: String(Number(f.get('ate')) || '') });
  };

  const filtersUI = (
    <>
      {!categorySlug && store.categories.length > 0 && (
        <FilterBox title="Categorias">
          {store.categories.map((c) => (
            <button key={c.slug} className="filter-opt" onClick={() => { setFiltersOpen(false); navigate(store.path(`categoria/${c.slug}`)); }}>
              {c.name} ({c.productCount})
            </button>
          ))}
        </FilterBox>
      )}
      {allColors.length > 0 && (
        <FilterBox title="Cor">
          {allColors.map(([key, c]) => (
            <button key={key} className={`filter-opt${colors.includes(key) ? ' on' : ''}`} onClick={() => toggle('cor', colors, key)} aria-pressed={colors.includes(key)}>
              <span className="box" /><span className="sw" style={{ background: c.hex }} />{c.name}
            </button>
          ))}
        </FilterBox>
      )}
      {allSizes.length > 0 && (
        <FilterBox title="Tamanho">
          {allSizes.map((s) => (
            <button key={s} className={`filter-opt${sizes.includes(s) ? ' on' : ''}`} onClick={() => toggle('tamanho', sizes, s)} aria-pressed={sizes.includes(s)} data-testid={`filter-size-${s}`}>
              <span className="box" />{s}
            </button>
          ))}
        </FilterBox>
      )}
      <FilterBox title="Preço">
        <form onSubmit={applyPrice} style={{ display: 'grid', gap: 8 }}>
          <div className="price-range">
            <label>De<input name="de" className="field" inputMode="numeric" placeholder="R$ 0" defaultValue={min || ''} /></label>
            <label>Até<input name="ate" className="field" inputMode="numeric" placeholder="R$ 999" defaultValue={max || ''} /></label>
          </div>
          <button className="btn sm" type="submit">Aplicar</button>
        </form>
      </FilterBox>
    </>
  );

  const active = [
    ...(q ? [[`Busca: ${q}`, { q: '' }]] : []),
    ...(marca ? [[`Marca: ${marca}`, { marca: '' }]] : []),
    ...sizes.map((s) => [`Tamanho ${s}`, { tamanho: sizes.filter((x) => x !== s).join(',') }]),
    ...colors.map((c) => [allColors.find(([k]) => k === c)?.[1].name || c, { cor: colors.filter((x) => x !== c).join(',') }]),
    ...(min || max ? [[`Preço ${min || 0} – ${max || '∞'}`, { de: '', ate: '' }]] : []),
  ];
  const crumbs = [{ label: 'Início', to: store.base }, ...(category ? [{ label: 'Produtos', to: store.path('produtos') }, { label: category.name }] : [{ label: 'Produtos' }])];

  return (
    <div className="catalog-wrap">
      <div className="wrap">
        <Crumbs items={crumbs} />
        <div className="catalog-head">
          <h1 className="page-title">{title}</h1>
          <div className="catalog-tools">
            <button className="btn outline sm filters-mobile-btn" onClick={() => setFiltersOpen(true)}><Icon.Filter /> Filtrar</button>
            <label className="sort">
              <Icon.Sort /><span className="sr-only">Ordenar por</span>
              <select value={sort} onChange={(e) => setParams({ ordem: e.target.value === 'relevancia' ? '' : e.target.value })} data-testid="sort">
                {SORTS.map(([v, l]) => <option key={v} value={v}>{v === 'relevancia' ? 'Ordenar' : l}</option>)}
              </select>
            </label>
          </div>
        </div>
        <div className="catalog">
          <aside className="filters desktop" aria-label="Filtros">{filtersUI}</aside>
          <div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center', marginBottom: 14, fontSize: 12 }}>
              <span data-testid="result-count">{results.length} {results.length === 1 ? 'produto' : 'produtos'}</span>
              {active.map(([label, change]) => (
                <button key={label} className="btn outline sm" onClick={() => setParams(change)}>{label} <Icon.Close /></button>
              ))}
            </div>
            {results.length ? <ProductGrid products={results} /> : (
              <div className="empty">
                <h2>Nenhum produto encontrado</h2>
                <p>Tente remover algum filtro ou buscar por outro termo.</p>
                <button className="btn outline" onClick={() => navigate(store.path('produtos'))}>Ver todos os produtos</button>
              </div>
            )}
          </div>
        </div>
      </div>
      <Drawer open={filtersOpen} onClose={() => setFiltersOpen(false)} side="left" title="Filtrar" testId="filters-drawer">
        <div className="filters">{filtersUI}</div>
        <button className="btn block" style={{ marginTop: 14 }} onClick={() => setFiltersOpen(false)}>Ver {results.length} produtos</button>
      </Drawer>
    </div>
  );
}
