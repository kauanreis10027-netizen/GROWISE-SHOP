import { useState } from 'react';
import { Link } from '../../../lib/router.jsx';
import { useStore } from '../../../store/StoreContext.jsx';
import { useAccount } from '../../../account/AccountContext.jsx';

// Entrar / Criar conta / Esqueci a senha — usado na página "Minha conta" e no checkout.
const digits = (s) => String(s || '').replace(/\D/g, '');
const maskPhone = (v) => { const d = digits(v).slice(0, 11); return d.length <= 2 ? d : d.length <= 7 ? `(${d.slice(0, 2)}) ${d.slice(2)}` : `(${d.slice(0, 2)}) ${d.slice(2, d.length - 4)}-${d.slice(-4)}`; };
const okEmail = (e) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e.trim());

export function AuthPanel({ title, subtitle, onDone, initial = 'login' }) {
  const store = useStore();
  const acc = useAccount();
  const [mode, setMode] = useState(initial);
  const [f, setF] = useState({ name: '', email: '', phone: '', password: '', password2: '', code: '', terms: false });
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  const [codeSent, setCodeSent] = useState(false);
  const set = (k, mask) => (e) => { const v = e.target.type === 'checkbox' ? e.target.checked : e.target.value; setF((x) => ({ ...x, [k]: mask ? mask(v) : v })); setMsg(null); };
  const go = (m) => { setMode(m); setMsg(null); setCodeSent(false); };

  async function run(fn) {
    setBusy(true); setMsg(null);
    try { await fn(); } catch (e) { setMsg({ type: 'error', text: e.message || 'Não foi possível concluir. Tente de novo.' }); }
    setBusy(false);
  }
  function submit(e) {
    e.preventDefault();
    if (mode === 'login') {
      if (!okEmail(f.email) || !f.password) return setMsg({ type: 'error', text: 'Informe seu e-mail e sua senha.' });
      return run(async () => { await acc.login(f.email, f.password); onDone?.(); });
    }
    if (mode === 'register') {
      if (f.name.trim().length < 3 || !f.name.trim().includes(' ')) return setMsg({ type: 'error', text: 'Informe nome e sobrenome.' });
      if (!okEmail(f.email)) return setMsg({ type: 'error', text: 'O e-mail parece incorreto.' });
      if (f.phone && ![10, 11].includes(digits(f.phone).length)) return setMsg({ type: 'error', text: 'Informe o WhatsApp com DDD (ou deixe em branco).' });
      if (f.password.length < 8) return setMsg({ type: 'error', text: 'A senha precisa ter pelo menos 8 caracteres.' });
      if (f.password !== f.password2) return setMsg({ type: 'error', text: 'As duas senhas não são iguais.' });
      if (!f.terms) return setMsg({ type: 'error', text: 'É preciso aceitar os Termos de uso e a Política de privacidade.' });
      return run(async () => { await acc.register({ name: f.name.trim(), email: f.email.trim(), phone: f.phone ? '55' + digits(f.phone) : undefined, password: f.password }); onDone?.(); });
    }
    // esqueci a senha
    if (!codeSent) {
      if (!okEmail(f.email)) return setMsg({ type: 'error', text: 'Informe o e-mail da sua conta.' });
      return run(async () => { await acc.resetRequest(f.email); setCodeSent(true); setMsg({ type: 'ok', text: 'Se existir uma conta com este e-mail, enviamos um código de 6 números. Confira também a caixa de spam.' }); });
    }
    if (!/^\d{6}$/.test(f.code.trim())) return setMsg({ type: 'error', text: 'Digite o código de 6 números que chegou no e-mail.' });
    if (f.password.length < 8) return setMsg({ type: 'error', text: 'A nova senha precisa ter pelo menos 8 caracteres.' });
    return run(async () => { await acc.resetConfirm(f.email, f.code, f.password); onDone?.(); });
  }

  const pw = (k, label, auto) => (
    <label className="co-field"><span>{label}</span>
      <span className="auth-pw">
        <input type={show ? 'text' : 'password'} name={k} value={f[k]} onChange={set(k)} autoComplete={auto} maxLength={72} />
        <button type="button" className="link" onClick={() => setShow((v) => !v)} aria-label={show ? 'Esconder senha' : 'Mostrar senha'}>{show ? 'Esconder' : 'Mostrar'}</button>
      </span>
    </label>
  );

  return (
    <section className="co-box auth" data-testid="auth-panel">
      {title && <h2 className="auth-title">{title}</h2>}
      {subtitle && <p className="auth-sub">{subtitle}</p>}
      {mode !== 'forgot' && (
        <div className="auth-tabs" role="tablist">
          <button type="button" role="tab" aria-selected={mode === 'login'} className={mode === 'login' ? 'on' : ''} onClick={() => go('login')} data-testid="auth-tab-login">Já tenho conta</button>
          <button type="button" role="tab" aria-selected={mode === 'register'} className={mode === 'register' ? 'on' : ''} onClick={() => go('register')} data-testid="auth-tab-register">Criar conta</button>
        </div>
      )}
      {mode === 'forgot' && <h3 className="auth-h3">Criar uma nova senha</h3>}
      <form onSubmit={submit} noValidate className="auth-form">
        {mode === 'register' && <label className="co-field"><span>Nome completo</span><input name="name" value={f.name} onChange={set('name')} autoComplete="name" maxLength={120} /></label>}
        <label className="co-field"><span>E-mail</span><input name="email" type="email" value={f.email} onChange={set('email')} autoComplete="email" maxLength={160} disabled={mode === 'forgot' && codeSent} /></label>
        {mode === 'register' && <label className="co-field"><span>WhatsApp com DDD (opcional)</span><input name="phone" value={f.phone} onChange={set('phone', maskPhone)} inputMode="tel" autoComplete="tel-national" placeholder="(27) 99999-9999" /></label>}
        {mode === 'login' && pw('password', 'Senha', 'current-password')}
        {mode === 'register' && <>{pw('password', 'Crie uma senha (mínimo 8 caracteres)', 'new-password')}{pw('password2', 'Repita a senha', 'new-password')}</>}
        {mode === 'forgot' && codeSent && <>
          <label className="co-field"><span>Código recebido por e-mail</span><input name="code" value={f.code} onChange={set('code', (v) => digits(v).slice(0, 6))} inputMode="numeric" autoComplete="one-time-code" placeholder="000000" /></label>
          {pw('password', 'Nova senha (mínimo 8 caracteres)', 'new-password')}
        </>}
        {mode === 'register' && (
          <label className="co-terms"><input type="checkbox" checked={f.terms} onChange={set('terms')} name="terms" />
            <span>Li e aceito os <Link to={store.path('termos-de-uso')} target="_blank">Termos de uso</Link> e a <Link to={store.path('privacidade')} target="_blank">Política de privacidade</Link>.</span></label>
        )}
        {msg && <div className={`notice ${msg.type === 'ok' ? 'info' : 'error'}`} role="alert" data-testid="auth-msg">{msg.text}</div>}
        <button type="submit" className="btn block co-submit" disabled={busy} data-testid="auth-submit">
          {busy ? 'Aguarde…' : mode === 'login' ? 'Entrar' : mode === 'register' ? 'Criar minha conta' : codeSent ? 'Salvar nova senha e entrar' : 'Enviar código por e-mail'}
        </button>
      </form>
      {mode === 'login' && <button type="button" className="link auth-forgot" onClick={() => go('forgot')}>Esqueci minha senha</button>}
      {mode === 'forgot' && <button type="button" className="link auth-forgot" onClick={() => go('login')}>Voltar para o login</button>}
      {mode === 'register' && <p className="co-legal">Sua conta é só desta loja. Usamos seus dados apenas para seus pedidos.</p>}
    </section>
  );
}
