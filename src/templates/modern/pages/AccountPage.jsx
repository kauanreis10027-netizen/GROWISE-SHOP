import { useEffect, useState } from 'react';
import { Link } from '../../../lib/router.jsx';
import { useStore } from '../../../store/StoreContext.jsx';
import { useAccount } from '../../../account/AccountContext.jsx';
import { usePageMeta } from '../../../lib/seo.js';
import { formatPrice, whatsappLink } from '../../../lib/format.js';
import { Crumbs } from '../components/ui.jsx';
import { AuthPanel } from '../components/AuthPanel.jsx';

// Minha conta (Etapa 5.1): entrar/criar conta e ver todas as compras feitas nesta loja.
const STATUS = {
  novo: ['Aguardando pagamento', 'st-warn'], pago: ['Pago', 'st-ok'], separando: ['Em separação', 'st-info'],
  enviado: ['Enviado', 'st-info'], entregue: ['Entregue', 'st-ok'], cancelado: ['Cancelado', 'st-bad'], expirado: ['Expirado', 'st-bad'],
};
const day = (d) => new Date(d).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' });

function Orders() {
  const store = useStore();
  const acc = useAccount();
  const [st, setSt] = useState({ loading: true, list: [], error: null });
  useEffect(() => {
    let alive = true;
    acc.orders().then((list) => alive && setSt({ loading: false, list, error: null }))
      .catch((e) => { if (!alive) return; if (e.code === 'session_invalid') acc.expired(); setSt({ loading: false, list: [], error: e.message }); });
    return () => { alive = false; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  if (st.loading) return <p className="muted">Carregando seus pedidos…</p>;
  if (st.error) return <div className="notice error">{st.error}</div>;
  if (!st.list.length) {
    return (
      <div className="acc-empty" data-testid="account-no-orders">
        <p>Você ainda não fez pedidos nesta loja.</p>
        <Link to={store.path('produtos')} className="btn">Ver produtos</Link>
      </div>
    );
  }
  return (
    <ul className="acc-orders" data-testid="account-orders">
      {st.list.map((o) => {
        const [label, cls] = STATUS[o.status] || STATUS.novo;
        return (
          <li key={o.token}>
            <Link to={store.path(`pedido/${o.token}`)} className="acc-order">
              <span className="co-thumb">{o.imageUrl ? <img src={o.imageUrl} alt="" /> : null}</span>
              <span className="acc-o-main"><strong>Pedido nº {o.number}</strong><small>{day(o.created_at)} · {o.items} {Number(o.items) === 1 ? 'item' : 'itens'}{o.first_item ? ` · ${o.first_item}` : ''}</small></span>
              <span className="acc-o-side"><strong>{formatPrice(Number(o.total))}</strong><em className={`acc-st ${cls}`}>{label}</em></span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

function DeleteAccount() {
  const acc = useAccount();
  const [open, setOpen] = useState(false);
  const [pw, setPw] = useState('');
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);
  if (!open) return <button type="button" className="link acc-del" onClick={() => setOpen(true)}>Excluir minha conta</button>;
  return (
    <div className="acc-delbox">
      <p>Ao excluir a conta, seus dados de acesso são apagados. Os pedidos já feitos continuam registrados na loja (exigência fiscal), mas não ficam mais ligados a você.</p>
      <label className="co-field"><span>Digite sua senha para confirmar</span><input type="password" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="current-password" /></label>
      {msg && <div className="notice error">{msg}</div>}
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
        <button type="button" className="btn" disabled={busy || !pw} onClick={async () => { setBusy(true); setMsg(null); try { await acc.remove(pw); } catch (e) { setMsg(e.message); setBusy(false); } }}>{busy ? 'Excluindo…' : 'Excluir conta'}</button>
        <button type="button" className="btn outline" onClick={() => setOpen(false)}>Cancelar</button>
      </div>
    </div>
  );
}

export function AccountPage() {
  const store = useStore();
  const acc = useAccount();
  const s = store.store;
  usePageMeta({ title: `Minha conta | ${s.name}` });
  const wa = whatsappLink(s.contact?.whatsapp, `Olá! Preciso de ajuda com minha conta na loja virtual da ${s.name}.`);

  return (
    <div className="wrap acc" style={{ paddingBottom: 50 }}>
      <Crumbs items={[{ label: 'Início', to: store.base }, { label: 'Minha conta' }]} />
      {!acc.enabled ? (
        <div className="empty" data-testid="account-pending"><h1>Minha conta</h1><p>A conta de cliente não está disponível nesta loja.</p></div>
      ) : acc.checking ? (
        <p className="muted" style={{ padding: '30px 0' }}>Carregando…</p>
      ) : !acc.loggedIn ? (
        <div className="acc-auth">
          <AuthPanel title="Minha conta" subtitle="Entre para ver e acompanhar todas as suas compras nesta loja." />
        </div>
      ) : (
        <div className="acc-grid" data-testid="account-page">
          <section className="co-box">
            <h1 className="page-title" style={{ margin: 0 }}>Olá, {acc.account.first_name}!</h1>
            <p className="muted" style={{ margin: 0 }}>{acc.account.email}{acc.account.demo ? ' · conta de demonstração' : ''}</p>
            <button type="button" className="btn outline" onClick={() => acc.logout()} data-testid="logout">Sair da conta</button>
            {wa && <a className="link" href={wa} target="_blank" rel="noopener noreferrer">Precisa de ajuda? Fale com a loja</a>}
            <DeleteAccount />
          </section>
          <section className="co-box">
            <h2>Meus pedidos</h2>
            <Orders />
          </section>
        </div>
      )}
    </div>
  );
}
