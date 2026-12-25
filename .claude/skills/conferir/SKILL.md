---
name: conferir
description: Confere de verdade se uma mudança funciona, com testes e navegador, antes de dizer que está pronta. Use ao terminar uma funcionalidade ou correção.
---

# Conferir

1. `npm run verificar`.
2. Se `firestore.rules`, um esquema ou um `api.ts` mudou: `npm run test:regras`. Sem Java 25, faça o push em um branch, abra um pull request e veja o job `regras`.
3. Suba `npm run emuladores` e `npm run dev` em segundo plano, rode `npm run usuario:local` e entre com o usuário local.
4. No navegador (plugin playwright), use a funcionalidade como o usuário usaria:
   - caminho principal;
   - campo vazio, valor inválido e limite;
   - estados vazio e de erro;
   - 375 px e 1280 px, tema claro e escuro;
   - console sem erros.
5. Se há número na tela, confira com a conta feita à mão.
6. `npm run test:e2e`, se existir teste para o fluxo.
7. Desligue o que subiu.

Relate o que foi conferido e o que não foi. Falha encontrada se corrige com um teste que a reproduza.
