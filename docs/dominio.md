# Domínio: as regras do dinheiro

Ideias de produto inspiradas no [Cofrinho](https://github.com/JulianeWahl/cofrinho-finance), de Juliane Wahl (licença MIT). Pode consultar o repositório para entender um comportamento. **Não copie** marca, mascote, ilustrações nem textos. Se adaptar código, mantenha o aviso de licença MIT e o crédito no README.

## Valores

- Inteiro em centavos, com sinal: entrada positiva, saída negativa.
- Limite: R$ 999.999.999,99.
- Na tela, o usuário digita o valor sem sinal e escolhe o tipo.

Casos de teste para ler o que foi digitado:

| Texto                  | Centavos |
| ---------------------- | -------- |
| `25,90`                | 2590     |
| `1.234,56`             | 123456   |
| `R$ 10`                | 1000     |
| `0,5`                  | 50       |
| `10.5`, `1,234`, `abc` | inválido |

## Lançamentos

| Tipo            | Sinal                                                                  | Conta como gasto ou entrada?                     |
| --------------- | ---------------------------------------------------------------------- | ------------------------------------------------ |
| `entrada`       | positivo                                                               | entrada; ou estorno, se a categoria for de saída |
| `saida`         | negativo                                                               | gasto                                            |
| `transferencia` | um negativo na origem, um positivo no destino, mesmo `transferenciaId` | não                                              |

- As duas pontas da transferência são gravadas, editadas e apagadas juntas, na mesma gravação em lote.
- **Estorno** é uma `entrada` com categoria de `saida`: reduz o gasto da categoria e não aumenta as entradas do mês.
- `ocultoNasAnalises` tira o lançamento de gráficos e totais do painel, mas ele continua no saldo da conta.
- Descrição de 1 a 140 caracteres. Data digitada: de 2000 até um ano à frente. Parcelas podem passar disso.

## Saldo

- Conta comum: `saldoInicialCentavos` + soma dos lançamentos com data até hoje.
- Lançamento futuro aparece como previsto e não entra no saldo atual.
- "Hoje" é no fuso `America/Sao_Paulo`.

## Cartão de crédito

- Cartão é uma conta do tipo `cartao`, com dia de fechamento e de vencimento.
- Compra no cartão é gasto na **data da compra**. Pagar a fatura é uma transferência da conta para o cartão. Assim nada conta duas vezes.
- A fatura leva o nome do **mês do vencimento** (`faturaMes`), calculado ao gravar.
- Compra feita **no dia do fechamento** já cai na fatura seguinte.
- Dia que não existe no mês vira o último dia (31 em fevereiro = 28 ou 29).

Casos de teste:

| Compra     | Fecha | Vence | Fatura  |
| ---------- | ----- | ----- | ------- |
| 2026-12-19 | 20    | 28    | 2026-12 |
| 2026-12-20 | 20    | 28    | 2027-01 |
| 2026-12-27 | 28    | 5     | 2027-01 |
| 2026-12-28 | 28    | 5     | 2027-02 |
| 2027-02-27 | 31    | 10    | 2027-03 |
| 2027-02-28 | 31    | 10    | 2027-04 |

- Situação: **aberta** até a véspera do fechamento, **fechada** do fechamento ao vencimento, **vencida** depois se faltar pagar, **paga** quando os pagamentos cobrem o total.
- O pagamento guarda em `faturaMes` a fatura que ele paga e não entra no total de compras dela.
- Limite usado = tudo que ainda não foi pago, com parcelas futuras e as compras de outras pessoas feitas no cartão.
- **Fatura com compras de outra pessoa:** o app mostra o total do banco, as minhas despesas e as de cada pessoa. O pagamento registrado é só a sua parte; a outra entra e sai sem passar pelo saldo. No extrato importado, o que passa do que o dono devia é a parte da outra pessoa, e o Pix dela vira recebimento em A receber.
- As minhas compras da fatura vêm separadas em fixas, parceladas, variáveis e da casa, com o total de cada tipo, pela mesma regra do Resumo do mês.
- O pagamento feito por transferência comum quita a última fatura que fechou.
- Mudar os dias recalcula só faturas abertas e futuras, como a tela avisa, e nenhuma compra volta para uma que já fechou. A troca que daria outro mês a todas as faturas é recusada se o cartão já tem compras.
- Início e avisos olham a aberta e as três que fecharam antes dela.

## Resumo do mês

O Início mostra o mês pelo que **sai do bolso**:

- Compra no cartão pesa no mês em que a **fatura vence**; o resto, no mês da data. Pagar a fatura e transferir não contam.
- Compra de outra pessoa nunca entra. A fatura aparece inteira no cartão, com a parte de cada um.
- **Fixas** = as já lançadas + as que ainda vão vencer no mês. **Parceladas** = compras em parcelas e fixos com fim. **Da casa** = a parte da pessoa. **Variáveis** = o resto.
- Salário = entradas fixas do mês, lançadas ou esperadas, sem contar duas vezes. Em mês que já passou, só as lançadas.
- **Onde você mais gasta** separa por categoria as mesmas despesas do mês, com as previstas: a soma é igual ao total. O mesmo nome vira uma linha só, com quantas vezes.
- Cartão arquivado continua contando enquanto tiver fatura com valor.
- **Disponível = entradas − despesas − o que foi do salário para a reserva.** Comprometido é a soma dos dois últimos.
- Abre no mês atual. Se nenhuma fatura vence nele e a próxima já tem valor, abre no mês seguinte.
- A lista de Despesas pessoais é por data da compra: o total dela pode ser diferente do Início.

## Parcelas

- De 2 a 48. Todas são criadas de uma vez, uma por mês, com a data da compra somada mês a mês.
- A sobra de centavos vai para as primeiras: R$ 100,00 em 3x = 33,34 + 33,33 + 33,33. A soma é sempre igual ao total.
- Compra em 31/01, segunda parcela em 28/02 e terceira em 31/03 (sempre a partir da data original).
- Ao apagar ou editar: "só esta", "esta e as próximas" ou "todas". Editar leva só o campo que mudou.

## Parceladas

- Ficam em Despesas > Fixas, abaixo das fixas: compras do dono em mais de uma vez no cartão e gastos fixos com último mês.
- A parcela falta até o dia em que a fatura dela vence. Cada uma mostra quantas faltam e o mês da última.
- **Parcelas por mês:** quanto falta pagar em cada mês, até a última acabar.
- Só o que é do dono. As parcelas de outra pessoa ficam em A receber, mês a mês. Fixo desativado ou terminado aparece no fim, fora da soma.

## Gastos e entradas fixos (recorrências)

- Guardam tipo, valor, dia, conta, categoria e situação ativa ou pausada. Podem ter um último mês, para parcelas.
- Sem servidor, nada roda sozinho. Ao abrir o app, ele cria os lançamentos que venceram desde a última visita.
- O id do lançamento gerado é `rec_{recorrenciaId}_{AAAA-MM}`. Abrir o app em dois aparelhos não duplica.
- `geradoAte` guarda o último mês lançado e avança na mesma transação. Assim, um lançamento que a pessoa excluiu não volta.
- Editar vale para os próximos meses. O que venceu durante uma pausa não é lançado ao reativar, e o último mês anda junto: a pausa não consome parcelas.
- Um fixo que terminou e é retomado recomeça de agora, sem lançar os meses parados.
- **Sobra depois do teto** = entradas fixas − gastos fixos − teto, em um mês comum.

## Teto de gastos variáveis

- Um valor só por mês, para tudo que é escolha do dia a dia: sair, lanches, corridas, compras.
- **Não gastam o teto:** gastos fixos, a parte da pessoa na fatura da casa, parcelas, transferências, lançamentos ocultos e as categorias que a pessoa deixou de fora. Categoria nova conta.
- Estorno devolve ao teto. Gasto com data futura no mês já conta.
- O teto vale do mês em que foi definido em diante; o mês novo começa com o anterior.
- Por semana = o que resta × 7 ÷ dias que faltam, com hoje, arredondado para baixo. Na última semana é tudo que resta.
- Avisos em 80%, em 100% e quando passa.

## A receber

- Compras de outra pessoa no cartão do dono. **Nunca entram** em gastos, entradas, saldo nem teto.
- Cada compra guarda o valor da parcela, a primeira fatura e quantas parcelas faltam. Na que já estava no meio, guarda também o número da parcela e o total ("5 de 12"). O mês é o do vencimento da fatura.
- O que a pessoa paga quita primeiro o mês mais antigo, mesmo em partes. Mês anterior ao atual com algo a pagar é atraso.
- **De quem é a compra** pode mudar depois. A compra sai de um lado e entra no outro na mesma gravação, com todas as parcelas escolhidas, e o total da fatura não muda. O id novo começa com o antigo: trazer a fatura de novo não duplica.
- **Marcar como recebido** registra tudo que falta até o mês. "Recebi outro valor" aceita uma parte.

## Seus dados: cópia, planilha e recomeço

- A cópia completa (JSON) leva tudo do painel individual; a área Casa não entra. A planilha (CSV com `;`) leva os lançamentos, e texto que viraria fórmula ganha um apóstrofo.
- A cópia não leva a conta e a categoria escolhidas para receber a parte da Casa: é só escolher de novo.
- Recomeçar apaga o painel individual depois de escrever APAGAR.

## Trazer dados de um arquivo

- O arquivo inteiro é conferido antes. Um registro errado, ou de uma conta que não existe, recusa tudo.
- O que já está no app nunca muda. É igual o que tem o mesmo id ou, entre contas, categorias, fixos, metas e pessoas, o mesmo nome.
- Trazer o mesmo arquivo de novo não duplica. O que foi apagado no app volta.
- Valor guardado e compra não entram em meta ou pessoa criada à mão com o mesmo nome: somar de novo dobraria o valor. Na mesma meta ou pessoa (mesmo id), entra o que faltar.

## Avisos do Início

- No máximo três, nesta ordem: fatura que vence em até 5 dias ou já venceu, quem está em atraso, quem deve no mês atual, limite do cartão a partir de 80% e gastos fixos que vencem em até 3 dias.
- O teto avisa no próprio lugar, em 80%, 100% e quando passa.
- Só aparecem com o app aberto. Aviso com o app fechado exige servidor (plano Blaze).

## Metas

- Nome, valor alvo, prazo opcional (mês) e movimentos (guardar ou retirar).
- Por mês = quanto falta ÷ meses até o prazo, arredondado para cima. No mês do prazo, é tudo que falta.
- Meta é uma separação mental do dinheiro: não altera saldo nem conta como gasto.
- **Reserva de emergência** é a meta de id `reserva` ou, nas antigas, a primeira com "reserva" no nome. Tem tela própria.
- O movimento da reserva diz se sai do dinheiro do mês (`doSalario`). Marcado, reduz o disponível; sem marcar, é dinheiro que já existia. Registro antigo, sem o campo, conta como não.

## Importação (OFX e CSV)

- Lida no navegador; o arquivo não é enviado a lugar nenhum. OFX brasileiro costuma vir em Windows-1252: respeite a codificação do cabeçalho.
- Formatos: fatura do Nubank em CSV (`date,title,amount`), só em cartão, e extrato em OFX. O usuário escolhe a conta, vê a prévia e confirma.
- **Sem duplicar:** o id é `imp_` + SHA-256 da conta + identificador do banco (FITID). Sem ele: data + descrição + valor + número de ordem entre linhas idênticas.
- **Parcela** usa conta + descrição + total de parcelas + fatura da primeira, sem valor nem data. A importação já cria as que faltam; a fatura seguinte reconhece a parcela 2 e não repete.
- A fatura é a que o usuário confirma (o nome do arquivo traz o vencimento), e não a calculada pela data.
- **De quem é:** minha, de quem está em A receber, ou metade. A parte da outra pessoa vira compra dela, e não gasto. Na metade, o centavo que sobra é do dono do cartão. Estorno é sempre do dono.
- Linha já importada aparece como "já está no app" e nunca sobrescreve edições.
- Mesmo valor e data a até 3 dias de um lançamento feito de outro jeito, ou 10 dias de um fixo, lançado ou por lançar: "parece repetido", desmarcada. Vale também para a transferência que veio do extrato da outra conta e para a compra anotada à mão em A receber, pelo valor inteiro ou pela metade.
- O mesmo arquivo em outro mês de fatura é recusado: as parcelas entrariam de novo.
- No cartão, pagamento recebido fica de fora e o que volta pede uma categoria: é estorno, não renda.
- A categoria sugerida é a da última vez da loja; sem isso, um palpite pelo nome.
- No extrato, a linha pode ser transferência para outra conta. "Fatura" já vem como pagamento do cartão, se houver um só; com mais de um, a pessoa escolhe.
- Limite: arquivo de 5 MB.

## Casa

### Despesas

- Nome, valor, data, categoria e quem paga: uma pessoa, algumas ou todas, em partes iguais. A soma das partes é sempre o total.
- Qualquer pessoa da casa lança. Corrige ou exclui quem lançou e quem cuida das faturas.
- A parte de cada um entra no painel individual quando a pessoa abre o app, com o selo "Casa". Correção muda o valor lá; exclusão tira de lá. Vale para o mês atual, os futuros e os dois anteriores; mais antiga que isso, fica só na casa, e o formulário avisa.
- Entra pela conta e categoria que a pessoa escolheu. Sem escolha, usa a primeira conta que não é cartão e a mesma categoria da despesa, ou Moradia.
- A tela abre em "Que eu pago". "Todas da casa" mostra o resto.

### Fatura dividida e caixinha

- Cada compra da fatura é de uma pessoa, de algumas ou de todas, sempre em partes iguais. Estorno divide do mesmo jeito, negativo.
- A soma das partes é sempre igual ao total. A sobra de centavos começa em uma pessoa diferente a cada compra: R$ 100,00 por três dá 33,34 + 33,33 + 33,33.
- Uma fatura por cartão e mês, com o nome do **mês do vencimento**. Só conclui com tudo dividido.
- A parte de cada um vira gasto no painel individual, **na data do vencimento**. Se a fatura for corrigida, mudam só o valor e a data. Parte zero apaga o lançamento; parte negativa vira estorno.
- Quem paga a fatura ao banco não deve nada; os outros devem a parte deles a essa pessoa. Se a parte mudar depois do pagamento, aparece só a diferença.
- **Sugestão:** a mesma loja repete a divisão da última vez, olhando as seis faturas anteriores. A parcela segue a parcela anterior. Loja já dividida de jeitos diferentes fica sem sugestão.
- Caixinha: guardar e retirar. Não mexe no painel individual de ninguém.

### Arquivos aceitos

- **C6, CSV:** separador `;`, data `DD/MM/AAAA`, valor com ponto ou vírgula. Colunas usadas: Data de Compra, Final do Cartão, Descrição, Parcela e Valor (em R$).
- **Santander, PDF:** linhas `DD/MM DESCRIÇÃO [NN/NN] VALOR` em duas colunas. O ano é o mais recente que não passa do vencimento, descontados os meses das parcelas já pagas.
- Pagamento da fatura anterior fica fora. Linha não entendida aparece na tela, nunca some em silêncio.
- O id da compra é `imp_` + SHA-256 dos campos dela e do número de ordem entre linhas idênticas: abrir o arquivo de novo não duplica nem apaga a divisão.

## Gráficos

- Os números saem da mesma função da lista (`calcularTotais`): o total do gráfico é sempre o da lista.
- **Para onde foi o dinheiro:** gasto por categoria, já sem estornos, do maior para o menor.
- O mês atual se compara com o mesmo pedaço do mês anterior; um mês fechado, com o anterior inteiro. Diferença menor que R$ 20 ou que 20% não aparece.
- **O que entrou e o que saiu:** seis meses, a partir do primeiro com uso.

## Patrimônio

- Total = saldo das contas + guardado que é meu + saldo dos cartões (negativo, só o que já foi comprado).
- **Guardado** é o que fica fora das contas: caixinha, poupança, investimento. A pessoa informa o valor.
- Dinheiro de outra pessoa aparece à parte e nunca soma.
- Metas não entram: são uma separação mental de um dinheiro que já está em outro lugar.
- Uma foto por mês, tirada quando o app abre. A última do mês é a que fica.
