---
name: proxima-fase
description: Executa a próxima fase pendente do plano do projeto, do começo ao critério de pronto. Use quando o usuário pedir para continuar o projeto ou ir para a próxima fase.
argument-hint: "[número da fase, opcional]"
---

# Próxima fase

Fase pedida: $ARGUMENTS (se vazio, a primeira que não está concluída).

1. Leia `docs/progresso.md` e a fase em `docs/fases.md`. Rode `git status` e `git log -5 --oneline`. Se houver trabalho pela metade, termine antes.
2. Leia as partes de `docs/dominio.md`, `docs/arquitetura.md` e `docs/design.md` que a fase usa.
3. Monte a lista de tarefas. Se houver uma decisão de produto que mude muito o resultado, pergunte agora, tudo de uma vez. O resto, decida e registre em `docs/decisoes.md`.
4. Trabalhe em fatias que funcionam de ponta a ponta: domínio com teste, regras com teste, API, tela. Um commit por fatia, com `npm run verificar` passando.
5. Siga a skill `conferir`.
6. Peça uma revisão ao agente `revisor` e corrija o que for grave.
7. Siga a skill `publicar`.
8. Atualize `docs/progresso.md` e resuma para o usuário: o que dá para fazer agora, o que foi conferido, o que ficou pendente e qual é a próxima fase.

Não comece a fase seguinte na mesma sessão, a menos que o usuário peça.
