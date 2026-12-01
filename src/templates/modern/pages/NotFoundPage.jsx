import { Link } from '../../../lib/router.jsx';
import { useStore } from '../../../store/StoreContext.jsx';

export function NotFoundPage({ message = 'A página que você procura não existe ou foi removida.' }) {
  const store = useStore();
  return (
    <div className="wrap">
      <div className="empty" data-testid="not-found">
        <h1>Página não encontrada</h1>
        <p>{message}</p>
        <Link to={store.base} className="btn">Voltar para o início</Link>
      </div>
    </div>
  );
}
