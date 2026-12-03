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

export function Footer() {
  const store = useStore();
  const s = store.store;
  const c = s.contact || {};
  const wa = whatsappLink(c.whatsapp, `Olá! Vim pela loja virtual da ${s.name}.`);
  const waLabel = c.phone || (c.whatsapp ? String(c.whatsapp).replace(/^55/, '').replace(/^(\d{2})(\d{4,5})(\d{4})$/, '($1) $2-$3') : '');
  const socials = [['instagram', 'Instagram', Icon.Instagram], ['facebook', 'Facebook', Icon.Facebook], ['tiktok', 'TikTok', Icon.TikTok], ['youtube', 'YouTube', Icon.YouTube]]
    .filter(([k]) => safeUrl(s.social?.[k]));
  const methods = (s.payments?.methods || []).filter((m) => PAY_LABELS[m]);
  const carriers = s.shipping?.carriers || [];
  const year = new Date().getFullYear();
  const about = s.footerAbout || s.texts?.footer;
  const cats = store.categories.slice(0, 8);
  const hasContact = wa || c.email || c.address || c.hours;
  const viaWhatsApp = s.capabilities && !s.capabilities.checkout;

  return (
    <>
      <Newsletter />
      <footer className="footer ft" data-testid="footer">
        <div className="wrap ft-brand">
          <div className="ft-id">
            <Logo />
            {about && <p className={`footer-about${s.footerExample ? ' is-example' : ''}`} {...(s.footerExample ? { 'data-edit': 'informacoes' } : {})}>{about}</p>}
            {socials.length > 0 && (
              <div className="social" aria-label="Redes sociais">
                {socials.map(([k, label, Ico]) => <a key={k} href={safeUrl(s.social[k])} target="_blank" rel="noopener noreferrer" aria-label={label}><Ico /></a>)}
              </div>
            )}
          </div>
          {wa ? (
            <div className="ft-cta">
              <span className="ft-cta-k">Atendimento</span>
              <strong>Ficou com dúvida? Fale com a gente.</strong>
              {c.hours && <span className="ft-cta-s">{c.hours}</span>}
              <a className="ft-wa" href={wa} target="_blank" rel="noopener noreferrer"><Icon.WhatsApp /> Chamar no WhatsApp</a>
            </div>
          ) : s.preview && (
            <div className="ft-cta is-example" data-edit="informacoes" role="button">
              <span className="ft-cta-k">Atendimento</span>
              <strong>Seu WhatsApp aparece aqui</strong>
              <span className="ft-cta-s">Preencha em “Contato e entrega”.</span>
              <span className="ft-wa"><Icon.WhatsApp /> Chamar no WhatsApp</span>
            </div>
          )}
        </div>

        <div className="wrap ft-cols">
          {cats.length > 0 && (
            <FooterCol title="Departamentos">
              <ul>
                {cats.map((cat) => <li key={cat.slug}><Link to={store.path(`categoria/${cat.slug}`)}>{cat.name}</Link></li>)}
                <li><Link to={store.path('produtos')} className="ft-all">Ver todos os produtos</Link></li>
              </ul>
            </FooterCol>
          )}
          <FooterCol title="Institucional">
            <ul>
              <li><Link to={store.base}>Início</Link></li>
              {infoLinks(store).map((l) => <li key={l.key}><Link to={l.to}>{l.title}</Link></li>)}
              <li><Link to={store.path('contato')}>Contato</Link></li>
            </ul>
          </FooterCol>
          <FooterCol title="Atendimento">
            <ul className="ft-contact">
              {wa && <li><Icon.WhatsApp /><a href={wa} target="_blank" rel="noopener noreferrer">{waLabel || 'WhatsApp'}</a></li>}
              {c.email && <li><Icon.Mail /><a href={`mailto:${c.email}`}>{c.email}</a></li>}
              {c.address && <li><Icon.Pin /><span>{c.address}</span></li>}
              {c.hours && <li><Icon.Clock /><span>{c.hours}</span></li>}
              {!hasContact && <li className="ft-muted">{s.preview ? <span data-edit="informacoes" className="is-example-inline">Seus contatos aparecem aqui</span> : <Link to={store.path('contato')}>Fale com a loja</Link>}</li>}
            </ul>
          </FooterCol>
          <FooterCol title="Compra segura">
            <ul className="ft-contact">
              <li><Icon.Shield /><span>Site protegido com conexão segura (HTTPS)</span></li>
              {viaWhatsApp
                ? <li><Icon.Card /><span>Seus dados protegidos conforme a LGPD</span></li>
                : <li><Icon.Card /><span>Pagamento por Pix ou cartão no Mercado Pago</span></li>}
              {(Number(s.shippingTable?.freeAbove) || s.shipping?.freeShippingAbove) > 0 && <li><Icon.Truck /><span>Frete grátis acima de {new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(Number(s.shippingTable?.freeAbove) || s.shipping.freeShippingAbove)}</span></li>}
            </ul>
            {methods.length > 0 && <><h4 className="ft-h4">Meios de pagamento</h4><div className="chips ft-chips">{methods.map((m) => <span key={m} className="chip-pay">{PAY_LABELS[m]}</span>)}</div></>}
            {carriers.length > 0 && <><h4 className="ft-h4">Meios de envio</h4><div className="chips ft-chips">{carriers.map((m) => <span key={m} className="chip-pay">{m}</span>)}</div></>}
          </FooterCol>
        </div>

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
