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
- Limite disponível = limite menos tudo que ainda não foi pago, incluindo parcelas futuras.
- Mudar o dia de fechamento recalcula só faturas abertas e futuras, depois de confirmar com o usuário.

## Parcelas

- De 2 a 48. Todas são criadas de uma vez, uma por mês, com a data da compra somada mês a mês.
- A sobra de centavos vai para as primeiras: R$ 100,00 em 3x = 33,34 + 33,33 + 33,33. A soma é sempre igual ao total.
- Compra em 31/01, segunda parcela em 28/02 e terceira em 31/03 (sempre a partir da data original).
- Ao apagar ou editar: "só esta", "esta e as próximas" ou "todas".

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

## Te deve

- Compras de outra pessoa no cartão do dono. **Nunca entram** em gastos, entradas, saldo nem teto.
- Cada compra guarda o valor da parcela, a primeira fatura e quantas parcelas. O mês é o do vencimento da fatura.
- O que a pessoa paga quita primeiro o mês mais antigo, mesmo em partes. Mês anterior ao atual com algo a pagar é atraso.

## Trazer dados de um arquivo

- O arquivo inteiro é conferido antes. Um registro errado, ou de uma conta que não existe, recusa tudo.
- O que já está no app nunca muda. É igual o que tem o mesmo id ou, entre contas, categorias, fixos, metas e pessoas, o mesmo nome.
- Trazer o mesmo arquivo de novo não duplica. O que foi apagado no app volta.
- Valor guardado e compra só entram junto com a meta ou a pessoa nova: somar de novo dobraria o valor.

## Avisos do Início

- No máximo três, nesta ordem: quem está em atraso, quem deve no mês atual e gastos fixos que vencem em até 3 dias.
- O teto avisa no próprio lugar, em 80%, 100% e quando passa.
- Só aparecem com o app aberto. Aviso com o app fechado exige servidor (plano Blaze).

## Metas

- Nome, valor alvo, prazo opcional (mês) e movimentos (guardar ou retirar).
- Por mês = quanto falta ÷ meses até o prazo, arredondado para cima. No mês do prazo, é tudo que falta.
- Meta é uma separação mental do dinheiro: não altera saldo nem conta como gasto.

## Importação (OFX e CSV)

- Lida no navegador; o arquivo não é enviado a lugar nenhum. OFX brasileiro costuma vir em Windows-1252: respeite a codificação do cabeçalho.
- O usuário escolhe a conta, vê a prévia e confirma.
- **Sem duplicar:** o id do documento é `imp_` + SHA-256 de `contaId` + identificador do banco (FITID). Sem FITID: data + valor + descrição original inteira + número de ordem entre linhas idênticas do mesmo arquivo.
- Linha já importada aparece como "já existe" e nunca sobrescreve edições do usuário.
- Mesmo valor e data a até 3 dias de um lançamento manual: "parece repetido", desmarcada por padrão.
- Limite: arquivo de 5 MB.

## Casa (fatura dividida e caixinha)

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

## Avisos do painel

Uma ideia por aviso, com número e tom neutro, sem julgar. No máximo três, por prioridade. Ignorar diferenças menores que R$ 20.

- Categoria subiu 20% ou mais em relação ao mês anterior
- Categoria nova com 15% ou mais dos gastos do mês
- Ritmo 15% acima ou 10% abaixo do mês anterior
- Fatura vence em até 5 dias
- Limite do cartão ou orçamento acima de 80%
- Parcelamento terminando neste mês

Comparar mês incompleto só com o mesmo intervalo de dias do mês anterior.
