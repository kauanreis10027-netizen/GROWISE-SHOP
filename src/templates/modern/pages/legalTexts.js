// Textos legais PADRÃO de cada loja (montados com os dados que a própria loja preencheu no painel).
// Base: Código de Defesa do Consumidor (Lei 8.078/1990), Decreto 7.962/2013 (comércio eletrônico),
// LGPD (Lei 13.709/2018) e Marco Civil da Internet (Lei 12.965/2014).
// São modelos gerais para a loja começar protegida; não substituem a revisão de um advogado.
// Se a loja tiver um texto próprio para a página, o texto próprio é usado no lugar deste.

function who(s) {
  const legal = s.company?.legalName || s.name;
  const doc = s.company?.document ? `, inscrita no CNPJ/CPF ${s.company.document}` : '';
  const addr = s.contact?.address ? `, com endereço em ${s.contact.address}` : '';
  return `${legal}${doc}${addr}`;
}
function channels(s) {
  const c = s.contact || {};
  const list = [];
  if (c.whatsapp) list.push(`WhatsApp ${c.whatsapp}`);
  if (c.email) list.push(`e-mail ${c.email}`);
  return list.length ? list.join(' ou ') : 'os canais informados na página Contato';
}

export function legalText(key, s) {
  const loja = s.name;
  const canais = channels(s);
  switch (key) {
    case 'privacy':
      return `Esta Política de Privacidade explica como ${who(s)} ("${loja}", "nós") trata os dados pessoais de quem visita e compra nesta loja virtual, conforme a Lei Geral de Proteção de Dados (Lei 13.709/2018 – LGPD).

1. Quais dados coletamos
• Dados que você nos informa ao fazer um pedido ou falar com a gente: nome, telefone/WhatsApp, e-mail, endereço de entrega e, quando exigido para emissão de nota fiscal, CPF.
• Dados da sua conta na loja: nome, e-mail, WhatsApp (opcional) e senha. A senha é guardada de forma criptografada (nem a loja consegue vê-la), e a conta serve só para você acompanhar seus pedidos nesta loja.
• Dados de navegação necessários para o site funcionar: itens do carrinho e o acesso à sua conta (guardados no seu próprio aparelho) e registros técnicos de acesso (endereço IP, data e hora), mantidos pelo prazo exigido pelo Marco Civil da Internet (Lei 12.965/2014).
• Não pedimos e não guardamos dados de cartão de crédito. Quando houver pagamento online, ele é processado diretamente pela empresa de pagamento, em ambiente próprio e seguro.

2. Para que usamos
• Processar e entregar o seu pedido, emitir documentos fiscais e prestar atendimento (base legal: execução de contrato e cumprimento de obrigação legal).
• Responder suas mensagens e dúvidas.
• Enviar novidades e promoções somente se você autorizar, com opção de cancelar a qualquer momento (base legal: consentimento).
• Prevenir fraudes e garantir a segurança do site (base legal: legítimo interesse).

3. Com quem compartilhamos
Somente com quem é necessário para concluir a sua compra: transportadoras ou serviços de entrega, empresas de pagamento, provedores de hospedagem e tecnologia do site e órgãos públicos quando a lei exigir. Não vendemos seus dados.

4. Por quanto tempo guardamos
Pelo tempo necessário para cumprir as finalidades acima e as obrigações legais (por exemplo, fiscais e de defesa do consumidor). Depois disso, os dados são apagados ou anonimizados.

5. Seus direitos (art. 18 da LGPD)
Você pode pedir a qualquer momento: confirmação de que tratamos seus dados, acesso, correção, anonimização, bloqueio ou eliminação de dados desnecessários, portabilidade, informação sobre com quem compartilhamos e a revogação do consentimento. Você mesmo pode excluir sua conta em “Minha conta”. Para os outros pedidos, fale com a gente por ${canais}. Você também pode reclamar à Autoridade Nacional de Proteção de Dados (ANPD).

6. Segurança
O site usa conexão criptografada (HTTPS) e adotamos medidas para proteger seus dados contra acessos não autorizados.

7. Cookies
Veja como usamos cookies e armazenamento local na nossa Política de Cookies.

8. Alterações
Esta política pode ser atualizada. A versão em vigor é sempre a publicada nesta página.`;

    case 'cookies':
      return `Esta Política de Cookies explica como a ${loja} usa cookies e tecnologias parecidas.

O que são
Cookies e o "armazenamento local" (localStorage) são pequenos registros guardados no seu navegador.

O que usamos
• Essenciais: guardam os itens do seu carrinho, o acesso à sua conta (para você não precisar entrar toda vez) e a sua escolha sobre este aviso, no seu próprio aparelho. Sem eles, o carrinho e o login não funcionam. Não são usados para publicidade.
• Fontes e recursos do site: as letras do site são carregadas de um serviço externo (Google Fonts), que recebe dados técnicos da conexão, como o endereço IP, para entregar os arquivos.

O que não usamos
Hoje esta loja não usa cookies de publicidade nem de rastreamento de terceiros. Se isso mudar, esta página será atualizada e pediremos a sua autorização antes.

Como controlar
Você pode apagar ou bloquear cookies e o armazenamento local nas configurações do seu navegador. Se bloquear os essenciais, o carrinho pode deixar de guardar seus produtos e você precisará entrar na conta a cada visita.

Dúvidas: ${canais}.`;

    case 'terms':
      return `Estes Termos de Uso valem para o uso do site e para as compras feitas na loja virtual ${loja}, mantida por ${who(s)}.

1. Informações da loja
Os dados de identificação e contato da loja estão no rodapé de todas as páginas e na página Contato, conforme o Decreto 7.962/2013.

2. Produtos, preços e estoque
Fotos e descrições buscam mostrar o produto com fidelidade; pequenas variações de cor podem ocorrer conforme a tela. Preços e disponibilidade podem mudar sem aviso, mas o preço que vale é o confirmado no momento do pedido. Se um produto ficar indisponível depois do pedido, avisaremos e você poderá escolher outro produto ou receber o valor pago de volta.

3. Pedido e pagamento
O pedido só é confirmado após a confirmação do pagamento ou do combinado com a loja. Antes de finalizar, você vê o resumo com produtos, quantidades, valores, frete e formas de pagamento.

4. Entrega
O prazo e o valor do frete são informados antes da finalização. O prazo começa a contar a partir da confirmação do pagamento.

5. Trocas, devoluções e arrependimento
Veja a nossa Política de Trocas e Devoluções. Você pode desistir da compra em até 7 dias após receber o produto (art. 49 do Código de Defesa do Consumidor).

6. Uso do site
É proibido usar o site para fins ilegais, tentar acessar áreas restritas ou copiar o conteúdo (textos, fotos e marcas) sem autorização.

7. Privacidade
O tratamento de dados pessoais segue a nossa Política de Privacidade.

8. Atendimento
Dúvidas, reclamações ou pedidos de cancelamento: ${canais}. Respondemos o mais rápido possível.

9. Lei aplicável
Estes termos seguem a lei brasileira, em especial o Código de Defesa do Consumidor. Fica eleito o foro do domicílio do consumidor.`;

    case 'exchanges':
      return `Na ${loja}, você compra com tranquilidade. Estas são as regras de trocas e devoluções, de acordo com o Código de Defesa do Consumidor (CDC).

Direito de arrependimento (7 dias)
Comprou pela internet e desistiu? Você tem até 7 dias corridos a partir do recebimento do produto para desistir da compra, sem precisar explicar o motivo (art. 49 do CDC). Devolvemos o valor total pago, incluindo o frete. O produto deve ser devolvido sem sinais de uso.

Produto com defeito
Se o produto apresentar defeito, você pode reclamar em até 30 dias (produtos não duráveis) ou 90 dias (produtos duráveis), contados da entrega (art. 26 do CDC). Vamos analisar e resolver em até 30 dias, com troca por outro igual, devolução do valor ou abatimento no preço, conforme o CDC.

Troca por tamanho ou cor
Trocas por tamanho, cor ou modelo dependem de disponibilidade no estoque. Para trocar, o produto deve estar sem uso, com etiqueta e na embalagem original.

Como pedir
Fale com a gente por ${canais}, informando o número ou os dados do pedido. Vamos explicar como enviar o produto.

Reembolso
O valor é devolvido pelo mesmo meio de pagamento usado na compra, assim que recebermos e conferirmos o produto.`;

    case 'security':
      return `A segurança de quem compra na ${loja} é prioridade.

• Conexão segura: todo o site usa HTTPS, com criptografia entre o seu aparelho e o nosso servidor (veja o cadeado na barra do navegador).
• Pagamentos: nesta loja nós não recebemos nem guardamos dados de cartão. Quando houver pagamento online, ele é feito diretamente no ambiente da empresa de pagamento.
• Seus dados: usamos seus dados só para processar o pedido e atender você, como explica a nossa Política de Privacidade.
• Sua conta: a senha é guardada criptografada e o acesso fica bloqueado por 15 minutos depois de 5 tentativas erradas. O código de troca de senha só chega no e-mail da conta.
• Fique atento: nunca pedimos sua senha nem códigos por telefone, WhatsApp ou SMS. Desconfie de mensagens em nosso nome com links estranhos ou preços muito abaixo do normal; na dúvida, fale com a gente pelos canais oficiais: ${canais}.`;

    default:
      return null;
  }
}
