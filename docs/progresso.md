# Progresso

**Fase atual:** 4 e 4B publicadas, aguardando o dono testar no site. Próxima: 5 (Painel)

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
| 7. Orçamentos, metas e recorrências | pendente                                                          |              |
| 8. Importação e backup              | pendente                                                          |              |
| 9. Patrimônio e avisos              | pendente                                                          |              |
| 10. Acabamento                      | pendente                                                          |              |

## Dados do projeto

- Nome do app: Painel financeiro
- Repositório: https://github.com/MatheusSantiagoMB/painel-financeiro
- Site: https://matheussantiagomb.github.io/painel-financeiro/
- ID do projeto Firebase: painel-financeiro-49570a

## Pendências e próximos passos

- Instalação no celular publicada. Falta o dono instalar no aparelho dele e conferir o login do Google com o app instalado, principalmente no iPhone.
- Usuário: criar a primeira conta e lançar um gasto no site. É o que prova os índices em produção.
- Usuário: em Casa, começar a casa, convidar a mãe (com "Lança e divide as faturas") e a outra pessoa, e abrir uma fatura real de cada banco.
- A leitura do CSV do C6 e do PDF do Santander foi testada só com arquivos fictícios, feitos a partir de leitores públicos. Se uma fatura real falhar, peça ao dono só o texto das linhas com nomes e valores trocados. Fatura real nunca entra no repositório.
- As regras limitam consultas a documentos por gravação. 300 itens de uma vez passam no emulador; confirmar em produção com a primeira fatura.
- No Windows, rode os testes a partir de `D:\` maiúsculo. Com `d:`, o Vitest carrega os módulos duas vezes e falha.
- O JavaScript inicial tem cerca de 1 MB (316 kB comprimido), quase todo do Firebase. Avaliar na fase 10.
