import { useState } from 'react';
import { Link } from '../../../lib/router.jsx';
import { useStore } from '../../../store/StoreContext.jsx';
import { whatsappLink } from '../../../lib/format.js';
import { infoLinks } from '../pages/InfoPage.jsx';
import { safeUrl } from './ui.jsx';
import { Icon } from './Icons.jsx';
import { Logo } from './Header.jsx';

export { safeUrl };

// Selos de pagamento/envio em texto (sem logotipos de marcas de terceiros).
const PAY_LABELS = { pix: 'Pix', visa: 'Visa', mastercard: 'Master', elo: 'Elo', amex: 'Amex', hipercard: 'Hiper', diners: 'Diners', boleto: 'Boleto' };

export function Newsletter() {
  const store = useStore();
  const n = store.store.newsletter;
  const [sent, setSent] = useState(false);
  if (!n?.enabled) return null;
  return (
    <section className="newsletter" data-testid="newsletter">
      <div className="wrap">
        <h2>{n.title || `Faça parte da ${store.store.name}!`}</h2>
        {n.subtitle && <p>{n.subtitle}</p>}
        <form onSubmit={(e) => { e.preventDefault(); setSent(true); }}>
          <label htmlFor="nl-email" className="sr-only">Seu e-mail</label>
          <input id="nl-email" type="email" required className="field" placeholder="Seu e-mail" />
          <button className="btn" type="submit">Enviar</button>
        </form>
        {sent && <div className="note" role="status">Cadastro de e-mails será ativado com a integração da loja. Nenhum dado foi enviado.</div>}
      </div>
    </section>
  );
}

export function Footer() {
  const store = useStore();
  const s = store.store;
  const c = s.contact || {};
  const wa = whatsappLink(c.whatsapp, `Olá! Vim pela loja virtual da ${s.name}.`);
  const socials = [['instagram', 'Instagram', Icon.Instagram], ['facebook', 'Facebook', Icon.Facebook], ['tiktok', 'TikTok', Icon.TikTok], ['youtube', 'YouTube', Icon.YouTube]]
    .filter(([k]) => safeUrl(s.social?.[k]));
  const methods = (s.payments?.methods || []).filter((m) => PAY_LABELS[m]);
  const carriers = s.shipping?.carriers || [];
  const year = new Date().getFullYear();

  return (
    <>
      <Newsletter />
      <footer className="footer" data-testid="footer">
        <div className="footer-top">
          <div className="wrap">
            <Logo />
            {(s.footerAbout || s.texts?.footer) && <p className={`footer-about${s.footerExample ? ' is-example' : ''}`} {...(s.footerExample ? { 'data-edit': 'informacoes' } : {})}>{s.footerAbout || s.texts.footer}</p>}
            {socials.length > 0 && (
              <div className="social">
                {socials.map(([k, label, Ico]) => <a key={k} href={safeUrl(s.social[k])} target="_blank" rel="noopener noreferrer" aria-label={label}><Ico /></a>)}
              </div>
            )}
          </div>
        </div>
        <div className="wrap">
          <div className="footer-cols">
            <div>
              <h3>Departamentos</h3>
              <ul>{store.categories.map((cat) => <li key={cat.slug}><Link to={store.path(`categoria/${cat.slug}`)}>{cat.name}</Link></li>)}</ul>
            </div>
            <div>
              <h3>Institucional</h3>
              <ul>
                {infoLinks(store).map((l) => <li key={l.key}><Link to={l.to}>{l.title}</Link></li>)}
                <li><Link to={store.path('contato')}>Contato</Link></li>
              </ul>
            </div>
            <div>
              <h3>Entre em contato</h3>
              <ul>
                {wa && <li><a href={wa} target="_blank" rel="noopener noreferrer">WhatsApp: {c.phone || c.whatsapp}</a></li>}
                {c.phone && !wa && <li>{c.phone}</li>}
                {c.email && <li><a href={`mailto:${c.email}`}>{c.email}</a></li>}
                {c.address && <li>{c.address}</li>}
                {c.hours && <li>{c.hours}</li>}
              </ul>
            </div>
            <div>
              <h3>Compra segura</h3>
              <ul>
                <li><Icon.Shield style={{ width: 15, height: 15, display: 'inline', verticalAlign: '-3px', marginRight: 6 }} />Site protegido</li>
                {s.capabilities && !s.capabilities.checkout ? <li>Pedido confirmado direto com a loja pelo WhatsApp</li> : <li>Pagamento processado por intermediador seguro</li>}
                {s.shipping?.freeShippingAbove > 0 && <li>Frete grátis acima de {new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(s.shipping.freeShippingAbove)}</li>}
              </ul>
            </div>
          </div>
          {(methods.length > 0 || carriers.length > 0) && (
            <div className="footer-pay">
              {methods.length > 0 && <div><h4>Meios de pagamento</h4><div className="chips">{methods.map((m) => <span key={m} className="chip-pay">{PAY_LABELS[m]}</span>)}</div></div>}
              {carriers.length > 0 && <div><h4>Meios de envio</h4><div className="chips">{carriers.map((m) => <span key={m} className="chip-pay">{m}</span>)}</div></div>}
            </div>
          )}
        </div>
        <div className="footer-bottom">
          <div className="wrap">
            <span>© {year} {s.company?.legalName || s.name}{s.company?.document ? ` · CNPJ ${s.company.document}` : ''}. Todos os direitos reservados.</span>
            <span>Loja criada com GROWISE SHOP</span>
          </div>
        </div>
      </footer>
      {wa && <a className="wa-float" href={wa} target="_blank" rel="noopener noreferrer" aria-label="Falar no WhatsApp" data-testid="wa-float"><Icon.WhatsApp /></a>}
    </>
  );
}
