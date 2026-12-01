import { useStore } from '../../../store/StoreContext.jsx';
import { usePageMeta } from '../../../lib/seo.js';
import { whatsappLink } from '../../../lib/format.js';
import { Crumbs } from '../components/ui.jsx';
import { Icon } from '../components/Icons.jsx';
import { safeUrl } from '../components/ui.jsx';

export function ContactPage() {
  const store = useStore();
  const s = store.store;
  const c = s.contact || {};
  const wa = whatsappLink(c.whatsapp, `Olá! Vim pela loja virtual da ${s.name}.`);
  usePageMeta({ title: `Contato | ${s.name}` });

  const socials = [['instagram', 'Instagram', Icon.Instagram], ['facebook', 'Facebook', Icon.Facebook], ['tiktok', 'TikTok', Icon.TikTok], ['youtube', 'YouTube', Icon.YouTube]]
    .filter(([k]) => safeUrl(s.social?.[k]));

  return (
    <div className="wrap" style={{ paddingBottom: 72 }}>
      <div className="page-head" style={{ paddingBottom: 6 }}>
        <Crumbs items={[{ label: 'Início', to: store.base }, { label: 'Contato' }]} />
        <h1 className="page-title">Fale com a gente</h1>
        <p style={{ margin: "6px 0 0", color: "var(--c-muted)" }}>Tire dúvidas sobre produtos, tamanhos, trocas e pedidos.</p>
      </div>
      <div className="contact-grid" >
        {wa && <div className="contact-card"><Icon.WhatsApp /><div><strong>WhatsApp</strong><a href={wa} target="_blank" rel="noopener noreferrer" data-testid="contact-wa">Iniciar conversa</a></div></div>}
        {c.email && <div className="contact-card"><Icon.Mail /><div><strong>E-mail</strong><a href={`mailto:${c.email}`}>{c.email}</a></div></div>}
        {c.phone && <div className="contact-card"><Icon.Phone /><div><strong>Telefone</strong><span>{c.phone}</span></div></div>}
        {c.address && <div className="contact-card"><Icon.Pin /><div><strong>Endereço</strong><span>{c.address}</span></div></div>}
        {c.hours && <div className="contact-card"><Icon.Clock /><div><strong>Horário de atendimento</strong><span>{c.hours}</span></div></div>}
        {socials.length > 0 && (
          <div className="contact-card"><Icon.Instagram /><div><strong>Redes sociais</strong>
            <div className="social" style={{ marginTop: 8 }}>{socials.map(([k, label, Ico]) => <a key={k} href={safeUrl(s.social[k])} target="_blank" rel="noopener noreferrer" aria-label={label}><Ico /></a>)}</div>
          </div></div>
        )}
      </div>
    </div>
  );
}
