import { useEffect } from 'react';
import { Link, useRouter } from '../lib/router.jsx';
import { config } from '../lib/env.js';

export function PlatformHome() {
  const { navigate } = useRouter();
  // Prévia estática (hash + demonstração): abre direto na loja de demonstração.
  useEffect(() => {
    if (config.routerMode === 'hash' && config.dataSource === 'demo') navigate('/demo', { replace: true });
  }, [navigate]);

  return (
    <div className="platform">
      <div className="box">
        <h1>GROWISE <span>SHOP</span></h1>
        <p>As lojas virtuais dos clientes GROWISE ficam em endereços próprios, como <strong>/nome-da-loja</strong>.</p>
        {config.dataSource === 'demo'
          ? <Link to="/demo">Ver loja de demonstração</Link>
          : <p>Acesse o link da loja enviado pelo lojista.</p>}
      </div>
    </div>
  );
}
