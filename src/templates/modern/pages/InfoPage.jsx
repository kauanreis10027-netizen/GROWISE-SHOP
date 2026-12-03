import { Link } from '../../../lib/router.jsx';
import { useStore } from '../../../store/StoreContext.jsx';
import { usePageMeta } from '../../../lib/seo.js';
import { Crumbs } from '../components/ui.jsx';
import { INFO_PAGES, pageText } from './infoPages.js';
import { NotFoundPage } from './NotFoundPage.jsx';

// Lista de páginas institucionais: fixas (com texto), páginas criadas pela loja, perguntas frequentes e contato
export function infoLinks(store) {
  const s = store.store;
  return [
    ...INFO_PAGES.filter((p) => pageText(s, p.key)).map((p) => ({ key: p.slug, to: store.path(p.slug), title: p.title })),
    ...(s.customPages || []).map((p) => ({ key: 'p/' + p.slug, to: store.path('p/' + p.slug), title: p.title })),
    ...((s.faq || []).length ? [{ key: 'perguntas-frequentes', to: store.path('perguntas-frequentes'), title: 'Perguntas frequentes' }] : []),
  ];
}

function InfoNav({ current }) {
  const store = useStore();
  return (
    <>
      {infoLinks(store).map((l) => <li key={l.key}><Link to={l.to} className={l.key === current ? 'on' : ''}>{l.title}</Link></li>)}
      <li><Link to={store.path('contato')}>Contato</Link></li>
    </>
  );
}

function InfoLayout({ current, title, children }) {
  const store = useStore();
  return (
    <div className="wrap">
      <div className="page-head" style={{ paddingBottom: 6 }}>
        <Crumbs items={[{ label: 'Início', to: store.base }, { label: title }]} />
        <h1 className="page-title">{title}</h1>
      </div>
      <div className="info-layout">
        <ul className="info-nav"><InfoNav current={current} /></ul>
        {children}
      </div>
    </div>
  );
}

// Página criada pela loja no painel (/<loja>/p/<endereço>)
export function CustomPage({ slug }) {
  const store = useStore();
  const p = (store.store.customPages || []).find((x) => x.slug === slug);
  usePageMeta({ title: p ? `${p.title} | ${store.store.name}` : store.store.name });
  if (!p) return <NotFoundPage />;
  return <InfoLayout current={'p/' + slug} title={p.title}><div className="prose" data-testid="info-text">{p.text}</div></InfoLayout>;
}

// Perguntas frequentes (/<loja>/perguntas-frequentes)
export function FaqPage() {
  const store = useStore();
  const faq = store.store.faq || [];
  usePageMeta({ title: `Perguntas frequentes | ${store.store.name}` });
  if (!faq.length) return <NotFoundPage />;
  return (
    <InfoLayout current="perguntas-frequentes" title="Perguntas frequentes">
      <div className="faq" data-testid="faq">
        {faq.map((x, i) => (
          <details key={i} className="faq-item">
            <summary>{x.q}</summary>
            {x.a && <p className="prose">{x.a}</p>}
          </details>
        ))}
      </div>
    </InfoLayout>
  );
}

export function InfoPage({ page }) {
  const store = useStore();
  const def = INFO_PAGES.find((p) => p.slug === page);
  const text = def ? pageText(store.store, def.key) : null;
  usePageMeta({ title: def ? `${def.title} | ${store.store.name}` : store.store.name });
  if (!def || !text) return <NotFoundPage message="Esta página ainda não foi configurada pela loja." />;

  return (
    <div className="wrap">
      <div className="page-head" style={{ paddingBottom: 6 }}>
        <Crumbs items={[{ label: 'Início', to: store.base }, { label: def.title }]} />
        <h1 className="page-title">{def.title}</h1>
      </div>
      <div className="info-layout">
        <ul className="info-nav">
          <InfoNav current={page} />
        </ul>
        <div className="prose" data-testid="info-text">{text}</div>
      </div>
    </div>
  );
}
