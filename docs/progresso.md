# Progresso

**Fase atual:** 4, 4B e 7 publicadas, aguardando o dono testar no site. Próxima sugerida: 6 (cartões), com fatura individual e compras de terceiros

| Fase                                | Situação                                                          | Conferido em |
| ----------------------------------- | ----------------------------------------------------------------- | ------------ |
| 0. Preparação                       | concluída                                                         | 2026-12-25   |
| 1. Base do projeto                  | concluída                                                         | 2026-12-25   |
| 2. GitHub e publicação              | concluída                                                         | 2026-12-25   |
| 3. Firebase e login                 | concluída                                                         | 2026-12-25   |
| 4. Contas, categorias e lançamentos | publicada; falta conferir com o login do dono                     |              |
| 4B. Casa (gastos compartilhados)    | publicada; falta conferir com as três pessoas e com faturas reais |              |
| 5. Painel                           | pendente                                                          |              |
| 6. Cartões, faturas e parcelas      | pendente                                                          |              |
| 7. Teto, metas, fixos e Te deve     | publicada; falta conferir com o login do dono                     |              |
| 8. Importação e backup              | pendente                                                          |              |
| 9. Patrimônio e avisos              | pendente                                                          |              |
| 10. Acabamento                      | pendente                                                          |              |

## Dados do projeto

- Nome do app: Painel financeiro
- Repositório: https://github.com/MatheusSantiagoMB/painel-financeiro
- Site: https://matheussantiagomb.github.io/painel-financeiro/
- ID do projeto Firebase: painel-financeiro-49570a

## Pendências e próximos passos

- Fase 6, pedidos do dono: abrir a própria fatura a partir de arquivo (um dos formatos é CSV com colunas `date,title,amount`). As compras de terceiros já têm lugar em Te deve; falta marcar direto na fatura aberta.
- Fase 8: trazer dados por JSON já existe (Configurações, Dados). Falta exportar no mesmo formato, OFX e CSV.
- Usuário: trazer o arquivo de dados preparado para ele (fica fora do repositório) e acertar o saldo inicial das contas.
- Fase 9: poder marcar um dinheiro guardado como "não é meu", para não somar no patrimônio.
- Instalação no celular publicada. Falta o dono instalar no aparelho dele e conferir o login do Google com o app instalado, principalmente no iPhone.
- Usuário: criar a primeira conta e lançar um gasto no site. É o que prova os índices em produção.
- Usuário: em Casa, começar a casa, convidar a mãe (com "Lança e divide as faturas") e a outra pessoa, e abrir uma fatura real de cada banco.
- A leitura do CSV do C6 e do PDF do Santander foi testada só com arquivos fictícios, feitos a partir de leitores públicos. Se uma fatura real falhar, peça ao dono só o texto das linhas com nomes e valores trocados. Fatura real nunca entra no repositório.
- As regras limitam consultas a documentos por gravação. 300 itens de uma vez passam no emulador; confirmar em produção com a primeira fatura.
- No Windows, rode os testes a partir de `D:\` maiúsculo. Com `d:`, o Vitest carrega os módulos duas vezes e falha.
- O JavaScript inicial tem cerca de 0,87 MB (276 kB comprimido). O maior peso restante é React, Zod e o login do Firebase. Avaliar na fase 10.
