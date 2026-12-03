import { useEffect, useState } from 'react';
import { Link } from '../../../lib/router.jsx';
import { useStore } from '../../../store/StoreContext.jsx';
import { useAccount } from '../../../account/AccountContext.jsx';
import { usePageMeta } from '../../../lib/seo.js';
import { formatPrice, whatsappLink } from '../../../lib/format.js';
import { Crumbs } from '../components/ui.jsx';
import { readJSON, writeJSON } from '../../../lib/storage.js';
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

const SECTIONS = [['pedidos', 'Meus pedidos', '📦'], ['dados', 'Meus dados', '👤'], ['endereco', 'Endereço de entrega', '📍'], ['seguranca', 'Privacidade e segurança', '🔒']];

function Profile() {
  const acc = useAccount();
  const a = acc.account;
  const phone = String(a.phone || '').replace(/^55(?=\d{10,11}$)/, '');
  const fmt = phone.length === 11 ? `(${phone.slice(0, 2)}) ${phone.slice(2, 7)}-${phone.slice(7)}` : phone.length === 10 ? `(${phone.slice(0, 2)}) ${phone.slice(2, 6)}-${phone.slice(6)}` : '';
  return (
    <dl className="acc-dl" data-testid="account-profile">
      <div><dt>Nome</dt><dd>{a.name}</dd></div>
      <div><dt>E-mail</dt><dd>{a.email}</dd></div>
      <div><dt>WhatsApp</dt><dd>{fmt || <span className="muted">Ainda não informado — ele é salvo no seu próximo pedido.</span>}</dd></div>
      {a.since && <div><dt>Cliente desde</dt><dd>{day(a.since)}</dd></div>}
    </dl>
  );
}

function Address() {
  const store = useStore();
  const key = `growise-shop:buyer:${store.slug}`;
  const [b, setB] = useState(() => readJSON(key, {}));
  if (!b || !b.cep) return <p className="muted" data-testid="account-address">Nenhum endereço salvo neste aparelho ainda. Ele é guardado quando você faz um pedido com entrega e já vem preenchido na próxima compra.</p>;
  return (
    <div className="acc-addr" data-testid="account-address">
      <p><strong>{b.street}, {b.number}{b.complement ? ` — ${b.complement}` : ''}</strong><br />{b.district} · {b.city}/{b.uf}<br />CEP {b.cep}</p>
      <p className="muted small">Este endereço fica salvo só neste aparelho e preenche o checkout automaticamente. Para trocar, é só digitar outro no próximo pedido.</p>
      <button type="button" className="link" onClick={() => { writeJSON(key, { name: b.name, phone: b.phone, email: b.email }); setB({}); }}>Apagar endereço salvo</button>
    </div>
  );
}

export function AccountPage() {
  const store = useStore();
  const acc = useAccount();
  const s = store.store;
  const [tab, setTab] = useState('pedidos');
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
          <aside className="acc-side">
            <div className="acc-hello">
              <span className="acc-avatar" aria-hidden="true">{String(acc.account.first_name || '?').charAt(0).toUpperCase()}</span>
              <span><strong>Olá, {acc.account.first_name}!</strong><small>{acc.account.email}{acc.account.demo ? ' · demonstração' : ''}</small></span>
            </div>
            <nav className="acc-menu" aria-label="Minha conta">
              {SECTIONS.map(([id, label, ic]) => (
                <button key={id} type="button" className={tab === id ? 'on' : ''} aria-current={tab === id ? 'page' : undefined} onClick={() => setTab(id)} data-testid={`acc-tab-${id}`}>
                  <span aria-hidden="true">{ic}</span>{label}
                </button>
              ))}
              {wa && <a href={wa} target="_blank" rel="noopener noreferrer"><span aria-hidden="true">💬</span>Suporte pelo WhatsApp</a>}
              <button type="button" className="acc-out" onClick={() => acc.logout()} data-testid="logout"><span aria-hidden="true">↩</span>Sair da conta</button>
            </nav>
          </aside>
          <section className="co-box acc-main">
            <h1 className="acc-h1">{SECTIONS.find((x) => x[0] === tab)[1]}</h1>
            {tab === 'pedidos' && <Orders />}
            {tab === 'dados' && <Profile />}
            {tab === 'endereco' && <Address />}
            {tab === 'seguranca' && (
              <div className="acc-sec">
                <p>Sua senha é guardada criptografada e a conta é bloqueada por 15 minutos depois de 5 tentativas erradas.</p>
                <p>Para trocar a senha, saia da conta e use <b>“Esqueci minha senha”</b> na tela de login.</p>
                <p>Veja como usamos seus dados na <Link to={store.path('privacidade')}>Política de privacidade</Link>.</p>
                <DeleteAccount />
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
