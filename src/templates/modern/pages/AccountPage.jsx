import { useEffect, useState } from 'react';
import { Link } from '../../../lib/router.jsx';
import { useStore } from '../../../store/StoreContext.jsx';
import { useAccount } from '../../../account/AccountContext.jsx';
import { usePageMeta } from '../../../lib/seo.js';
import { formatPrice, whatsappLink } from '../../../lib/format.js';
import { Crumbs } from '../components/ui.jsx';
import { readJSON, writeJSON } from '../../../lib/storage.js';
import { AuthPanel } from '../components/AuthPanel.jsx';
import { Icon } from '../components/Icons.jsx';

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

const SECTIONS = [['pedidos', 'Meus pedidos', 'Box'], ['dados', 'Meus dados', 'User'], ['endereco', 'Endereço de entrega', 'Pin'], ['seguranca', 'Privacidade e segurança', 'Lock']];

const digits = (v) => String(v || '').replace(/\D/g, '');
const maskPhone = (v) => { const d = digits(v).slice(0, 11); return d.length <= 2 ? d : d.length <= 7 ? `(${d.slice(0, 2)}) ${d.slice(2)}` : `(${d.slice(0, 2)}) ${d.slice(2, d.length - 4)}-${d.slice(-4)}`; };

function Profile() {
  const acc = useAccount();
  const a = acc.account;
  const [f, setF] = useState(() => ({ name: a.name || '', phone: maskPhone(String(a.phone || '').replace(/^55(?=\d{10,11}$)/, '')) }));
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);
  async function save(e) {
    e.preventDefault(); setMsg(null);
    if (f.name.trim().length < 3 || !f.name.trim().includes(' ')) return setMsg({ t: 'error', x: 'Informe nome e sobrenome.' });
    if (f.phone && ![10, 11].includes(digits(f.phone).length)) return setMsg({ t: 'error', x: 'Informe o WhatsApp com DDD (ou deixe em branco).' });
    setBusy(true);
    try { await acc.update({ name: f.name.trim(), phone: f.phone ? '55' + digits(f.phone) : '' }); setMsg({ t: 'info', x: 'Dados salvos.' }); }
    catch (err) { if (err.code === 'session_invalid') acc.expired(); setMsg({ t: 'error', x: err.message }); }
    setBusy(false);
  }
  return (
    <form className="acc-form" onSubmit={save} noValidate data-testid="account-profile">
      <label className="co-field"><span>Nome completo</span><input value={f.name} maxLength={120} autoComplete="name" onChange={(e) => setF({ ...f, name: e.target.value })} /></label>
      <label className="co-field"><span>E-mail (não dá para trocar)</span><input value={a.email} readOnly /></label>
      <label className="co-field"><span>WhatsApp com DDD</span><input value={f.phone} inputMode="tel" autoComplete="tel-national" placeholder="(27) 99999-9999" onChange={(e) => setF({ ...f, phone: maskPhone(e.target.value) })} /></label>
      {a.since && <p className="muted small">Cliente desde {day(a.since)}</p>}
      {msg && <div className={`notice ${msg.t}`} role="status">{msg.x}</div>}
      <button type="submit" className="btn" disabled={busy} data-testid="profile-save">{busy ? 'Salvando…' : 'Salvar alterações'}</button>
    </form>
  );
}

function ChangePassword() {
  const acc = useAccount();
  const [f, setF] = useState({ cur: '', pw: '', pw2: '' });
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);
  async function save(e) {
    e.preventDefault(); setMsg(null);
    if (!f.cur) return setMsg({ t: 'error', x: 'Digite a senha atual.' });
    if (f.pw.length < 8) return setMsg({ t: 'error', x: 'A nova senha precisa ter pelo menos 8 caracteres.' });
    if (f.pw !== f.pw2) return setMsg({ t: 'error', x: 'As duas senhas novas não são iguais.' });
    setBusy(true);
    try { await acc.changePassword(f.cur, f.pw); setF({ cur: '', pw: '', pw2: '' }); setMsg({ t: 'info', x: 'Senha trocada. Os outros aparelhos foram desconectados.' }); }
    catch (err) { if (err.code === 'session_invalid') acc.expired(); setMsg({ t: 'error', x: err.message }); }
    setBusy(false);
  }
  const inp = (k, label, auto) => <label className="co-field"><span>{label}</span><input type="password" value={f[k]} maxLength={72} autoComplete={auto} onChange={(e) => setF({ ...f, [k]: e.target.value })} /></label>;
  return (
    <form className="acc-form" onSubmit={save} noValidate data-testid="change-password">
      <h2 className="acc-h2">Trocar senha</h2>
      {inp('cur', 'Senha atual', 'current-password')}
      {inp('pw', 'Nova senha (mínimo 8 caracteres)', 'new-password')}
      {inp('pw2', 'Repita a nova senha', 'new-password')}
      {msg && <div className={`notice ${msg.t}`} role="status">{msg.x}</div>}
      <button type="submit" className="btn" disabled={busy} data-testid="password-save">{busy ? 'Salvando…' : 'Trocar senha'}</button>
    </form>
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
                  {(() => { const I = Icon[ic]; return <I className="acc-ic" />; })()}{label}
                </button>
              ))}
              {wa && <a href={wa} target="_blank" rel="noopener noreferrer"><Icon.WhatsApp className="acc-ic" />Suporte pelo WhatsApp</a>}
              <button type="button" className="acc-out" onClick={() => acc.logout()} data-testid="logout"><Icon.Logout className="acc-ic" />Sair da conta</button>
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
                <ChangePassword />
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
