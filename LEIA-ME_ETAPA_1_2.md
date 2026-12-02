# GROWISE CONTROL — Etapa 1.2 (Ajustar estoque)

## Arquivos
- `AjusteEstoque.jsx` — NOVO: modal "Ajustar estoque" (motivo + observação), histórico de movimentações e mensagens de erro.
- `Estoque.jsx` — alterado: em tamanho/cor já cadastrado, a quantidade fica só leitura, com os botões "Ajustar estoque" e "Histórico". Salvar o produto não grava mais a quantidade direto.
- `Vendas.jsx` — alterado: a Nova Venda mostra o disponível (estoque − reservado) e explica quando o item está ocupado por outra operação.
- `StockEntry.jsx` — alterado: duas mensagens de erro novas.

Nenhuma mudança no banco: usa as funções da Etapa 1.1 (já aplicadas).

## Como aplicar
1. Faça uma cópia da pasta atual do CONTROL (backup).
2. Copie os 4 arquivos para a pasta do CONTROL, substituindo os 3 que já existem.
3. Rode `npm run build` e publique como de costume.

## Roteiro de teste (fazer numa loja de teste antes de publicar para as lojas)
1. Abrir um produto existente: a quantidade aparece cinza (só leitura), com "Ajustar estoque" e "Histórico".
2. Ajustar de 5 para 4, motivo "Avaria": a linha passa a mostrar 4 e aparece a confirmação verde.
3. Abrir "Histórico": aparecem "Saldo inicial" e "Ajuste — Avaria / peça com defeito", de 5 para 4.
4. Ajustar com motivo "Outro" sem observação: deve pedir a observação.
5. Ajustar para o mesmo número: deve avisar que não há nada para ajustar.
6. Abrir o ajuste, fazer uma venda desse item em outra aba e confirmar o ajuste: deve avisar que o estoque mudou.
7. Mudar só o tamanho ou a cor de uma linha existente e salvar: a quantidade não muda.
8. Adicionar um tamanho/cor novo com quantidade e custo: continua oferecendo "Lançar como compra" (entrada + despesa), como antes.
9. Nova venda, cancelamento de venda, entrada de mercadoria e exclusão de produto: funcionam como antes.
10. Conferir Financeiro, Lucro e Dashboard antes e depois: os números não mudam.
