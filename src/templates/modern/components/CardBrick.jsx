import { useEffect, useRef, useState } from 'react';

// Formulário de cartão do Mercado Pago (Card Payment Brick) dentro da loja.
// O número do cartão é digitado num campo do próprio Mercado Pago e vira um token de uso único:
// a loja e o servidor nunca veem o cartão. Quem cobra é o servidor (shop-mp, ação "card"), com o valor do pedido no banco.
const SDK = 'https://sdk.mercadopago.com/js/v2';
let sdkPromise = null;
function loadSdk() {
  if (typeof window === 'undefined') return Promise.reject(new Error('sem navegador'));
  if (window.MercadoPago) return Promise.resolve(window.MercadoPago);
  if (!sdkPromise) {
    sdkPromise = new Promise((resolve, reject) => {
      const el = document.createElement('script');
      el.src = SDK; el.async = true;
      el.onload = () => (window.MercadoPago ? resolve(window.MercadoPago) : reject(new Error('sdk')));
      el.onerror = () => { sdkPromise = null; reject(new Error('sdk')); };
      document.head.appendChild(el);
    });
  }
  return sdkPromise;
}

export function CardBrick({ publicKey, amount, onPay, onFallback }) {
  const box = useRef(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const pay = useRef(onPay); pay.current = onPay;

  useEffect(() => {
    let ctrl = null; let alive = true;
    const id = `mp-card-${Math.random().toString(36).slice(2, 9)}`;
    if (box.current) box.current.id = id;
    loadSdk().then(async (MercadoPago) => {
      if (!alive) return;
      const mp = new MercadoPago(publicKey, { locale: 'pt-BR' });
      ctrl = await mp.bricks().create('cardPayment', id, {
        initialization: { amount: Number(amount) },
        customization: { paymentMethods: { maxInstallments: 12 }, visual: { hidePaymentButton: false, style: { theme: 'default' } } },
        callbacks: {
          onReady: () => alive && setReady(true),
          // devolver uma Promise mantém o botão em "processando"; rejeitar libera para tentar de novo
          onSubmit: (data) => pay.current(data).then((ok) => (ok ? undefined : Promise.reject(new Error('recusado')))),
          onError: (e) => { console.warn('[cartao]', e?.message || e); if (e?.type === 'critical' && alive) setFailed(true); },
        },
      });
      if (!alive) ctrl?.unmount?.();
    }).catch(() => alive && setFailed(true));
    return () => { alive = false; try { ctrl?.unmount?.(); } catch { /* já desmontado */ } };
  }, [publicKey, amount]);

  if (failed) {
    return (
      <div className="card-brick-fail">
        <p>Não foi possível abrir o formulário de cartão aqui.</p>
        {onFallback && <button type="button" className="btn outline block" onClick={onFallback}>Pagar com cartão no Mercado Pago</button>}
      </div>
    );
  }
  return (
    <div className="card-brick" data-testid="card-brick">
      {!ready && <p className="muted card-brick-load">Carregando pagamento seguro…</p>}
      <div ref={box} />
    </div>
  );
}
