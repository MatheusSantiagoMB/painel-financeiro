# Decisões

Formato: data, decisão, motivo. A mais nova em cima.

## 2026-12-25 (fase 4)

- **Gravar com transação, e não com `setDoc` ou lote.** Sem internet, a gravação comum do Firestore fica numa fila e é enviada depois; a pessoa tentaria de novo e duplicaria o gasto. A transação falha na hora. O id nasce quando o formulário abre, então repetir não duplica.
- **Leituras sempre do servidor** (`getDocsFromServer`). Sem internet, o cache devolveria uma lista vazia, como se não houvesse gastos.
- **Totais do mês contam só até hoje.** O que tem data futura aparece à parte, como "ainda previsto".
- **Descrição é opcional ao lançar** e vira o nome da categoria. Menos um campo no celular.
- **O tipo da categoria não muda depois de criada**, porque transformaria gastos antigos em estornos.
- **Conta e categoria só se arquivam.** Conta arquivada sai do saldo total.
- **Até a fase 5 o app abre em Lançamentos.** A tela Painel volta ao menu quando tiver números.
- **Ícone e cor da categoria são guardados pelo nome** (`carrinho`, `verde`), e o tom fica em `src/index.css`.
- **Área compartilhada "Casa" vira a fase 4B.** O resto do app continua individual.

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
