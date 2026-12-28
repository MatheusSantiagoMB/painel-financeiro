# Progresso

**Fase atual:** reformulação de 2026-12-26 (cinco telas). Falta o dono usar com o login e as faturas dele

| Fase                                | Situação                                                          | Conferido em |
| ----------------------------------- | ----------------------------------------------------------------- | ------------ |
| 0. Preparação                       | concluída                                                         | 2026-12-25   |
| 1. Base do projeto                  | concluída                                                         | 2026-12-25   |
| 2. GitHub e publicação              | concluída                                                         | 2026-12-25   |
| 3. Firebase e login                 | concluída                                                         | 2026-12-25   |
| 4. Contas, categorias e lançamentos | publicada; falta conferir com o login do dono                     |              |
| 4B. Casa (gastos compartilhados)    | publicada; falta conferir com as três pessoas e com faturas reais |              |
| 5. Painel                           | concluída                                                         | 2026-12-25   |
| 6. Cartões, faturas e parcelas      | publicada; falta conferir com o login do dono                     |              |
| 7. Teto, metas, fixos e A receber   | publicada; falta conferir com o login do dono                     |              |
| 8. Importação e backup              | publicada; falta conferir com o login do dono                     |              |
| 9. Patrimônio e avisos              | publicada; falta conferir com o login do dono                     |              |
| 10. Acabamento                      | concluída: acessibilidade 100 e desempenho 90 no Lighthouse       | 2026-12-25   |
| 11. Reformulação                    | testada no emulador; falta conferir com o login do dono           |              |

## Dados do projeto

- Nome do app: Painel financeiro
- Repositório: https://github.com/MatheusSantiagoMB/painel-financeiro
- Site: https://matheussantiagomb.github.io/painel-financeiro/
- ID do projeto Firebase: painel-financeiro-49570a

## Mudanças depois da reformulação

- 2026-12-28: Visual novo, mais fácil de ler: texto maior com três tamanhos, ícones coloridos com nome, anel do mês, "Gastei" e "Recebi" no Início e categoria escolhida pelo desenho. PWA: convite para instalar no Início, atalhos no ícone, aviso de sem conexão e de versão nova. Logo nova: o anel do Início com um cifrão.
- 2026-12-26: Parceladas, em Despesas > Fixas e no Início, com quantas faltam e até quando. Previsão por mês, só com as do dono; as de outra pessoa ficam em A receber. Listas fechadas, só com o total.
- 2026-12-26: Início mostra onde você mais gasta no mês, por categoria.
- 2026-12-26: Cartões separa a fatura em fixas, parceladas, variáveis e de outra pessoa, cada bloco com o total. A compra de outra pessoa mostra a parcela como no banco ("5 de 12").
- 2026-12-26: Várias casas: convite só para o app em Configurações > Quem usa o app, e cada família com a própria área da casa. Regras e site publicados em 2026-12-26.
- 2026-12-26: Cada pessoa convidada abre no próprio painel individual, com o nome dela no topo. Antes, caía na casa e não via que tinha um.
- 2026-12-26: PWA completo. O app instalado abre sem internet e avisa que precisa de conexão para mostrar os dados.

## Pendências e próximos passos

- Fatura de outros bancos em cartão individual: só o CSV do Nubank é lido. Parcela que muda alguns centavos de um mês para o outro fica com o valor da primeira.
- Usuário: trazer o arquivo de dados preparado para ele (fica fora do repositório) e acertar o saldo inicial das contas.
- Instalação no celular publicada. Falta o dono instalar no aparelho dele e conferir o login do Google com o app instalado, principalmente no iPhone.
- Usuário: criar a primeira conta e lançar um gasto no site. É o que prova os índices em produção.
- Usuário: em Despesas > Da casa, começar a casa, convidar a mãe (com "Lança e divide as faturas") e a outra pessoa, e abrir uma fatura real de cada banco.
- A leitura do CSV do C6 e do PDF do Santander foi testada só com arquivos fictícios, feitos a partir de leitores públicos. Se uma fatura real falhar, peça ao dono só o texto das linhas com nomes e valores trocados. Fatura real nunca entra no repositório.
- As regras limitam consultas a documentos por gravação. 300 itens de uma vez passam no emulador; confirmar em produção com a primeira fatura.
- No Windows, rode os testes a partir de `D:\` maiúsculo. Com `d:`, o Vitest carrega os módulos duas vezes e falha.
- O JavaScript inicial tem cerca de 0,89 MB (282 kB comprimido): React, Zod e o login do Firebase. As telas e o leitor de PDF carregam sob demanda.
