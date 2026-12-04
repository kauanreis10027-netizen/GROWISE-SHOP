import { useState } from 'react';
import { Link } from '../../../lib/router.jsx';
import { useStore } from '../../../store/StoreContext.jsx';
import { whatsappLink } from '../../../lib/format.js';
import { infoLinks } from '../pages/InfoPage.jsx';
import { safeUrl } from './ui.jsx';
import { Icon } from './Icons.jsx';

export { safeUrl };

// Selos de pagamento/envio em texto (sem logotipos de marcas de terceiros).
const PAY_LABELS = { pix: 'Pix', visa: 'Visa', mastercard: 'Master', elo: 'Elo', amex: 'Amex', hipercard: 'Hiper', diners: 'Diners', boleto: 'Boleto' };

const SOCIALS = [['instagram', 'Instagram', Icon.Instagram], ['facebook', 'Facebook', Icon.Facebook], ['tiktok', 'TikTok', Icon.TikTok], ['youtube', 'YouTube', Icon.YouTube]];

// "Faça parte da loja": o e-mail fica salvo na loja e aparece no CONTROL (nada de campo que não faz nada)
export function Newsletter() {
  const store = useStore();
  const s = store.store;
  const n = s.newsletter;
  const [email, setEmail] = useState('');
  const [state, setState] = useState({ busy: false, ok: false, error: '' });
  if (!n?.enabled) return null;
  const socials = SOCIALS.filter(([k]) => safeUrl(s.social?.[k]));
  const send = async (e) => {
    e.preventDefault();
    if (state.busy) return;
    if (!store.source?.newsletter || s.preview || s.demo) { setState({ busy: false, ok: true, error: '' }); return; }
    setState({ busy: true, ok: false, error: '' });
    try { await store.source.newsletter(s.slug, email.trim()); setState({ busy: false, ok: true, error: '' }); setEmail(''); }
    catch (err) { setState({ busy: false, ok: false, error: err?.message || 'Não foi possível cadastrar agora.' }); }
  };
  return (
    <section className="newsletter" data-testid="newsletter">
      <div className="wrap">
        <h2>{n.title || <>Faça parte da<br />{s.name}!</>}</h2>
        <p>{n.subtitle || 'Quer receber nossas ofertas? Cadastre-se e comece a recebê-las!'}</p>
        {state.ok ? (
          <div className="nl-ok" role="status">✓ Pronto! Você vai receber as novidades da {s.name}{s.preview || s.demo ? ' (na prévia nada é enviado)' : ''}.</div>
        ) : (
          <form onSubmit={send}>
            <label htmlFor="nl-email" className="sr-only">Seu e-mail</label>
            <input id="nl-email" type="email" required maxLength={160} className="field" placeholder="E-mail" value={email} onChange={(e) => setEmail(e.target.value)} />
            <button className="btn" type="submit" disabled={state.busy}>{state.busy ? 'Enviando…' : 'Enviar'}</button>
          </form>
        )}
        {state.error && <div className="note" role="alert">{state.error}</div>}
        {socials.length > 0 && (
          <div className="nl-social" aria-label="Redes sociais">
            {socials.map(([k, label, Ico]) => <a key={k} href={safeUrl(s.social[k])} target="_blank" rel="noopener noreferrer" aria-label={label}><Ico /></a>)}
          </div>
        )}
      </div>
    </section>
  );
}

// Coluna do rodapé: no computador fica sempre aberta; no celular vira uma linha que abre e fecha (rodapé compacto).
function FooterCol({ title, children }) {
  const [open, setOpen] = useState(false);
  return (
    <div className={`ft-col${open ? ' open' : ''}`}>
      <h3><button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open}>{title}<Icon.Down /></button></h3>
      <div className="ft-col-body">{children}</div>
    </div>
  );
}

// Newsletter pequena da coluna do rodapé (mesmo cadastro do bloco grande)
function MiniNewsletter() {
  const store = useStore();
  const s = store.store;
  const [email, setEmail] = useState('');
  const [state, setState] = useState({ busy: false, ok: false, error: '' });
  const send = async (e) => {
    e.preventDefault();
    if (state.busy) return;
    if (!store.source?.newsletter || s.preview || s.demo) { setState({ busy: false, ok: true, error: '' }); return; }
    setState({ busy: true, ok: false, error: '' });
    try { await store.source.newsletter(s.slug, email.trim()); setState({ busy: false, ok: true, error: '' }); setEmail(''); }
    catch (err) { setState({ busy: false, ok: false, error: err?.message || 'Não foi possível cadastrar agora.' }); }
  };
  if (state.ok) return <p className="ft-nl-ok" role="status">✓ E-mail cadastrado!</p>;
  return (
    <>
      <form className="ft-nl" onSubmit={send}>
        <label htmlFor="ft-nl-email" className="sr-only">Seu e-mail</label>
        <input id="ft-nl-email" type="email" required maxLength={160} placeholder="Cadastre seu e-mail..." value={email} onChange={(e) => setEmail(e.target.value)} />
        <button type="submit" disabled={state.busy}>{state.busy ? '...' : 'Enviar'}</button>
      </form>
      {state.error && <p className="ft-nl-err" role="alert">{state.error}</p>}
    </>
  );
}

// Rodapé no formato das lojas de referência: 3 colunas (Departamentos, Entre em contato, Newsletter),
// faixa de meios de pagamento e de envio, e a linha de direitos.
export function Footer() {
  const store = useStore();
  const s = store.store;
  const c = s.contact || {};
  const wa = whatsappLink(c.whatsapp, `Olá! Vim pela loja virtual da ${s.name}.`);
  const waLabel = c.phone || (c.whatsapp ? String(c.whatsapp).replace(/^55/, '').replace(/^(\d{2})(\d{4,5})(\d{4})$/, '($1) $2-$3') : '');
  // com a newsletter ligada, as redes sociais ficam no bloco dela (centralizadas); sem ela, ficam aqui
  const socials = s.newsletter?.enabled ? [] : SOCIALS.filter(([k]) => safeUrl(s.social?.[k]));
  const methods = (s.payments?.methods || []).filter((m) => PAY_LABELS[m]);
  const carriers = s.shipping?.carriers || [];
  const year = new Date().getFullYear();
  const freeAbove = Number(s.shippingTable?.freeAbove) || s.shipping?.freeShippingAbove || 0;
  const money = (v) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(v);

  return (
    <>
      <Newsletter />
      <footer className="footer ft ft2" data-testid="footer">
        <div className="wrap ft-cols ft2-cols">
          <FooterCol title="Departamentos">
            <ul>
              <li><Link to={store.base}>Início</Link></li>
              <li><Link to={store.path('produtos')}>Produtos</Link></li>
              <li><Link to={store.path('contato')}>Contato</Link></li>
              {infoLinks(store).filter((l) => ['trocas-e-devolucoes', 'privacidade', 'termos-de-uso'].includes(l.key)).map((l) => <li key={l.key}><Link to={l.to}>{l.title}</Link></li>)}
            </ul>
          </FooterCol>
          <FooterCol title="Entre em contato">
            <ul className="ft-contact">
              {wa && <li><Icon.WhatsApp /><a href={wa} target="_blank" rel="noopener noreferrer">{waLabel || 'WhatsApp'}</a></li>}
              {c.email && <li><Icon.Mail /><a href={`mailto:${c.email}`}>{c.email}</a></li>}
              {c.address && <li><Icon.Pin /><span>{c.address}</span></li>}
              {c.hours && <li><Icon.Clock /><span>{c.hours}</span></li>}
              {!wa && !c.email && !c.address && <li><Link to={store.path('contato')}>Fale com a loja</Link></li>}
            </ul>
            {socials.length > 0 && (
              <div className="social" aria-label="Redes sociais">
                {socials.map(([k, label, Ico]) => <a key={k} href={safeUrl(s.social[k])} target="_blank" rel="noopener noreferrer" aria-label={label}><Ico /></a>)}
              </div>
            )}
          </FooterCol>
          {s.newsletter?.enabled ? (
            <FooterCol title="Newsletter">
              <MiniNewsletter />
              <p className="ft-small">Receba lançamentos e ofertas da {s.name}.</p>
            </FooterCol>
          ) : (
            <FooterCol title="Compra segura">
              <ul className="ft-contact">
                <li><Icon.Shield /><span>Site protegido com conexão segura (HTTPS)</span></li>
                <li><Icon.Card /><span>{methods.length ? 'Pagamento por Pix ou cartão no Mercado Pago' : 'Seus dados protegidos conforme a LGPD'}</span></li>
                {freeAbove > 0 && <li><Icon.Truck /><span>Frete grátis acima de {money(freeAbove)}</span></li>}
              </ul>
            </FooterCol>
          )}
        </div>

        {(methods.length > 0 || carriers.length > 0) && (
          <div className="wrap ft-pay">
            {methods.length > 0 && <div><span className="ft-pay-t">Meios de pagamento</span><div className="ft-pay-row">{methods.map((m) => <span key={m} className={`pay-badge pay-${m}`}>{PAY_LABELS[m]}</span>)}</div></div>}
            {carriers.length > 0 && <div><span className="ft-pay-t">Meios de envio</span><div className="ft-pay-row">{carriers.map((m) => <span key={m} className="pay-badge">{m}</span>)}</div></div>}
          </div>
        )}
        <div className="footer-bottom ft-bottom">
          <div className="wrap">
            <span>© {year} {s.company?.legalName || s.name}. Todos os direitos reservados.{s.company?.document ? ` · CNPJ/CPF ${s.company.document}` : ''}{c.address ? ` · ${c.address}` : ''}</span>
            <span className="ft-made">Loja criada com <b>GROWISE SHOP</b></span>
          </div>
        </div>
      </footer>
      {wa && <a className="wa-float" href={wa} target="_blank" rel="noopener noreferrer" aria-label="Falar no WhatsApp" data-testid="wa-float"><Icon.WhatsApp /></a>}
    </>
  );
}
