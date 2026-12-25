# Decisões

Formato: data, decisão, motivo. A mais nova em cima.

## 2026-12-25

- **Marca amarela "marca-texto" e fonte Atkinson Hyperlegible Next.** Verde e vermelho já são do dinheiro; a fonte distingue bem os números. Tokens em `docs/design.md`. Dependência: `@fontsource-variable/atkinson-hyperlegible-next`, para não carregar fonte de terceiros.
- **Dependências que o shadcn/ui trouxe:** `radix-ui`, `class-variance-authority`, `cn` e `tw-animate-css`. O pacote `shadcn` fica em desenvolvimento, porque só o CSS dele entra no build.
- **Com emuladores, o app ignora a configuração real** e usa o projeto `demo-financeiro`. Assim um teste local nunca grava no banco de verdade.
- **Um único portão de login, na rota raiz.** Tela nova já nasce protegida.
- **`.gitattributes` com fim de linha LF.** Sem ele, o Git do Windows troca os finais de linha e o Biome falha em clone limpo.

## Decisões iniciais

- **Biome no lugar de ESLint e Prettier.** Uma ferramenta só para lint e formatação. Além disso, o `typescript-eslint` atual aceita TypeScript só até antes da 6.1, e o projeto usa o 7.
- **Rotas com `#` (hash history).** O GitHub Pages não sabe responder a `/lancamentos` direto; com `/#/lancamentos`, atualizar a página sempre funciona.
- **Login com popup, nunca redirect.** O redirect depende de cookies de terceiros entre `github.io` e `firebaseapp.com`, que os navegadores bloqueiam.
- **Só login do Google.** Não guardamos nem tratamos senha.
- **Lista de UIDs liberados nas regras.** O site é público: sem isso, qualquer pessoa com conta Google gravaria no banco e gastaria a cota gratuita.
- **Sem Cloud Functions e sem Storage.** Exigem o plano pago. Os cálculos rodam no navegador.
- **Regras publicadas da máquina do dono, e não pelo GitHub.** Evita guardar credencial de administrador no repositório.
- **Dinheiro em centavos inteiros.** Decimal em JavaScript erra (`0.1 + 0.2`).
- **Só reais no começo.** Toda conta já tem o campo `moeda`, para crescer depois.
- **npm.** Já vem com o Node.
