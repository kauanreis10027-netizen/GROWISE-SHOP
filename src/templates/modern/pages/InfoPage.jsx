import { Link } from '../../../lib/router.jsx';
import { useStore } from '../../../store/StoreContext.jsx';
import { usePageMeta } from '../../../lib/seo.js';
import { Crumbs } from '../components/ui.jsx';
import { INFO_PAGES } from './infoPages.js';
import { NotFoundPage } from './NotFoundPage.jsx';

export function InfoPage({ page }) {
  const store = useStore();
  const def = INFO_PAGES.find((p) => p.slug === page);
  const text = def ? store.store.texts?.[def.key] : null;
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
          {INFO_PAGES.filter((p) => store.store.texts?.[p.key]).map((p) => (
            <li key={p.slug}><Link to={store.path(p.slug)} className={p.slug === page ? 'on' : ''}>{p.title}</Link></li>
          ))}
          <li><Link to={store.path('contato')}>Contato</Link></li>
        </ul>
        <div className="prose" data-testid="info-text">{text}</div>
      </div>
    </div>
  );
}
