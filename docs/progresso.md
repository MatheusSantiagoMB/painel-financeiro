# Progresso

**Fase atual:** 4 publicada, aguardando o dono testar no site. Próxima: 4B (Casa)

| Fase                                | Situação                                      | Conferido em |
| ----------------------------------- | --------------------------------------------- | ------------ |
| 0. Preparação                       | concluída                                     | 2026-12-25   |
| 1. Base do projeto                  | concluída                                     | 2026-12-25   |
| 2. GitHub e publicação              | concluída                                     | 2026-12-25   |
| 3. Firebase e login                 | concluída                                     | 2026-12-25   |
| 4. Contas, categorias e lançamentos | publicada; falta conferir com o login do dono |              |
| 4B. Casa (gastos compartilhados)    | pendente                                      |              |
| 5. Painel                           | pendente                                      |              |
| 6. Cartões, faturas e parcelas      | pendente                                      |              |
| 7. Orçamentos, metas e recorrências | pendente                                      |              |
| 8. Importação e backup              | pendente                                      |              |
| 9. Patrimônio e avisos              | pendente                                      |              |
| 10. Acabamento                      | pendente                                      |              |

## Dados do projeto

- Nome do app: Painel financeiro
- Repositório: https://github.com/MatheusSantiagoMB/painel-financeiro
- Site: https://matheussantiagomb.github.io/painel-financeiro/
- ID do projeto Firebase: painel-financeiro-49570a

## Pendências e próximos passos

- Usuário: criar a primeira conta e lançar um gasto no site. É o que prova os índices em produção.
- Antes da 4B, perguntar o que está listado nessa fase em `docs/fases.md`.
- No Windows, rode os testes a partir de `D:\` maiúsculo. Com `d:`, o Vitest carrega os módulos duas vezes e falha.
- O JavaScript inicial tem cerca de 1 MB (316 kB comprimido), quase todo do Firebase. Avaliar na fase 10.
