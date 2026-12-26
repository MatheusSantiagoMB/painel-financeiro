# Fases

Cada fase termina com: critério de pronto conferido, `docs/progresso.md` atualizado e commit. Uma fase por sessão a partir da 4.

Os arquivos de `modelos/` já foram usados em um protótipo com esta stack. **Copie** em vez de reescrever; ajuste só o necessário. Exceção: `firestore.rules` passou só na checagem de sintaxe. A primeira execução de `npm run test:regras` é a prova dele; se algo falhar, corrija a regra, não afrouxe o teste.

---

## Fase 0. Preparação

1. Confira as ferramentas: `node -v` (24.12+), `git --version`, `gh --version`, `java -version` (25+). Para o que faltar, mostre o comando de instalação do sistema do usuário.
   - Sem Java, siga em frente: os testes de regras rodam no GitHub. Anote a pendência.
2. Confira os plugins com `claude plugin list`. Para os que faltarem:

   ```bash
   claude plugin marketplace add firebase/agent-skills
   claude plugin install firebase@firebase --scope project
   claude plugin install context7@claude-plugins-official --scope project
   claude plugin install playwright@claude-plugins-official --scope project
   claude plugin install frontend-design@claude-plugins-official --scope project
   ```

   | Plugin          | Para quê                                       |
   | --------------- | ---------------------------------------------- |
   | firebase        | guias oficiais do Firebase e acesso ao projeto |
   | context7        | documentação atual das bibliotecas             |
   | playwright      | abrir o app no navegador e conferir as telas   |
   | frontend-design | qualidade visual                               |

   Se instalou algum agora, peça ao usuário para rodar `/reload-plugins`. Plugin que falhar não bloqueia o projeto.
   Não instale o plugin `typescript-lsp`: ele depende do `tsserver`, que o TypeScript 7 não traz mais.
3. Confira os logins: `gh auth status` e `npx -y firebase-tools@latest login:list`.
4. Em **uma mensagem só**, peça ao usuário o que faltar:
   - rodar `gh auth login --web --git-protocol https --scopes workflow` em outro terminal;
   - rodar `npx -y firebase-tools@latest login` em outro terminal;
   - o nome do app, o nome do repositório (sugira um) e o e-mail de suporte que aparece no login do Google (sugira o da conta conectada no Firebase).
   - Avise que o repositório será **público**, porque o GitHub gratuito só publica Pages de repositório público, e que os dados financeiros não ficam nele.

**Pronto quando:** os dois logins respondem e os dados estão em `docs/progresso.md`. O e-mail **não** vai para nenhum arquivo versionado.

---

## Fase 1. Base do projeto

1. `git init -b main`. Crie `.nvmrc` com `24` e um `.gitignore` com `node_modules`, `dist`, `.env*`, `!.env.example`, `firebase.auth.json`, `.firebase`, `*-debug.log`, `test-results`, `playwright-report`, `.claude/settings.local.json`, `*.ofx`, `*.csv` e `*service-account*.json`.
2. Crie o app Vite (`react-ts`) em uma pasta temporária **fora do projeto** e traga os arquivos, sem sobrescrever este kit. Remova o oxlint, os exemplos e `public/icons.svg`.
3. Instale:
   - uso: `firebase @tanstack/react-query @tanstack/react-router react-hook-form @hookform/resolvers zod  sonner lucide-react`
   - desenvolvimento: `tailwindcss @tailwindcss/vite @tanstack/router-plugin @biomejs/biome vitest @playwright/test firebase-tools @firebase/rules-unit-testing`
   - Nunca use `--force` nem `--legacy-peer-deps`. Conflito de versão se resolve escolhendo versões compatíveis.
4. Copie de `modelos/`: `vite.config.ts`, `vitest.regras.config.ts`, `biome.json`, `firebase.json`, `firestore.rules`, `firestore.indexes.json`, `firebase.auth.exemplo.json`, `tests/`, `scripts/`, `.github/` e `env.exemplo` (como `.env.example`).
5. TypeScript:
   - em `tsconfig.app.json`: `strict`, `noUncheckedIndexedAccess` e `paths` com `"@/*": ["./src/*"]` (sem `baseUrl`);
   - em `tsconfig.json`: repita `compilerOptions.paths`, porque a CLI do shadcn procura ali;
   - em `tsconfig.node.json`: inclua `vitest.regras.config.ts` e `tests/regras`.
6. Scripts do `package.json`:

   ```json
   {
     "dev": "vite",
     "build": "tsc -b && vite build",
     "preview": "vite preview",
     "lint": "biome check .",
     "format": "biome check --write .",
     "test": "vitest run",
     "test:regras": "firebase emulators:exec --project demo-financeiro --only firestore \"vitest run --config vitest.regras.config.ts\"",
     "test:e2e": "playwright test",
     "emuladores": "firebase emulators:start --project demo-financeiro --only auth,firestore",
     "usuario:local": "node scripts/criar-usuario-local.mjs",
     "verificar": "npm run lint && npm run test && npm run build",
     "publicar:regras": "firebase deploy --only firestore"
   }
   ```
7. Inicie o shadcn/ui no projeto existente (`npx shadcn@latest init`; veja `--help` e a documentação atual para Vite) e ajuste os caminhos do `components.json` para `src/componentes/ui`. Adicione só os componentes que for usar.
8. Defina a identidade visual (`docs/design.md`) e os tokens dos temas claro e escuro.
9. Crie a estrutura de pastas, o router com `createHashHistory()`, a barra lateral, a barra inferior e uma tela inicial honesta ("em construção"), sem números inventados.
10. Escreva `src/dominio/dinheiro.ts` e `src/dominio/datas.ts` com os testes de `docs/dominio.md`.
11. Rode `npm run dev` uma vez para gerar `src/routeTree.gen.ts` e inclua-o no git.
12. Escreva o `README.md` (o que é, como rodar, como publicar, crédito ao Cofrinho). Quando tudo estiver copiado, apague `modelos/`, `PROMPT.md` e `COMECE-AQUI.md`.

**Pronto quando:** `npm run verificar` passa em um clone limpo (`npm ci` antes) e a tela abre certa em 375 px e 1280 px, nos dois temas.

---

## Fase 2. GitHub e publicação

Publicar cedo mostra os problemas de hospedagem enquanto o app é pequeno.

1. Antes do primeiro commit, confira com `git status` que não há `.env.local`, credencial ou extrato.
2. Primeiro commit, **sem push**: `gh repo create NOME --public --source=. --remote=origin`. Se o nome já existir, pergunte; não reutilize o repositório.
3. Ative o Pages por Actions **antes** do push:

   ```bash
   gh api -X POST "repos/{owner}/{repo}/pages" -f build_type=workflow
   ```

   Se responder que já existe, use `-X PUT`. Se recusar porque o repositório está vazio, faça o push, repita o comando e rode de novo o workflow.
4. `git push -u origin main` e acompanhe com `gh run watch --exit-status`. Se falhar, `gh run view --log-failed`.
5. Preencha descrição e site: `gh repo edit --description "..." --homepage URL`.

**Pronto quando:** o workflow está verde, inclusive o job `regras`, e `https://USUARIO.github.io/REPO/` abre no navegador sem erro no console e sem arquivo 404. Recarregar uma rota interna também funciona.

---

## Fase 3. Firebase e login

1. **Projeto.** Escolha um id único (`nome-xxxx`, minúsculo). Confira que ele **não** está em `projects:list`.

   ```bash
   npx firebase projects:create ID --display-name "NOME"
   npx firebase use ID
   ```

   Se falhar por termos não aceitos, peça ao usuário para criar o projeto em https://console.firebase.google.com (plano Spark, sem Analytics) e informar o id.
2. **App web.**

   ```bash
   npx firebase apps:create WEB "NOME"
   npx firebase apps:sdkconfig WEB APP_ID
   ```

   Grave os quatro valores em `.env.local`, com `VITE_USAR_EMULADORES=true`.
3. **Variáveis no GitHub.** São _variables_, não _secrets_: vão para o navegador de qualquer forma. Repita para as quatro `VITE_FIREBASE_*` do workflow:

   ```bash
   gh variable set VITE_FIREBASE_PROJECT_ID --body "valor"
   ```
4. **Banco**, em São Paulo. A região **não pode ser trocada depois**.

   ```bash
   npx firebase firestore:databases:create "(default)" --location southamerica-east1 --delete-protection ENABLED
   npm run publicar:regras
   ```

   Se pedir faturamento, **não ative o Blaze**: peça ao usuário para criar o banco pelo console (Firestore, modo de produção, `southamerica-east1`) e continue.
5. **Login do Google.** Copie `firebase.auth.exemplo.json` para `firebase.auth.json`, que não vai para o git, preencha e rode:

   ```bash
   npx firebase deploy --only auth --config firebase.auth.json
   ```

   Se falhar, o caminho manual é Console > Authentication > Sign-in method > Google.
6. **Domínio autorizado** (clique do usuário). Mande o link pronto: `https://console.firebase.google.com/project/ID/authentication/settings`, em Domínios autorizados, adicionar `USUARIO.github.io`.
7. **Código do login:**
   - `src/lib/firebase.ts`, com os emuladores quando `VITE_USAR_EMULADORES=true`;
   - login com `signInWithPopup`; rotas protegidas; botão de sair, que limpa o cache;
   - só com os emuladores ligados, um botão "Entrar como usuário local" (`dono@local.test`, `senha-local`);
   - o teste de acesso é ler `usuarios/{uid}/contas` com limite de 1. Se vier `permission-denied`, mostre a tela "Acesso não liberado" com o UID e um botão de copiar.
8. **Trancar o app.** Publique, peça ao usuário para entrar com o Google no site e mandar o UID da tela. Troque `COLE_AQUI_SEU_UID` em `firestore.rules`, rode `npm run test:regras`, `npm run publicar:regras` e faça o commit.
9. Crie um teste Playwright com os emuladores: entrar como usuário local, ver a tela inicial e sair.

**Pronto quando:** o usuário entra no site publicado e vê o app; os testes de regras passam (localmente ou no GitHub); sem login, uma leitura direta pela API do Firestore em produção é recusada.

---

## Fase 4. Contas, categorias e lançamentos

- Primeiro acesso: criar a primeira conta e um conjunto de categorias brasileiras (Mercado, Moradia, Transporte, Saúde, Lazer, Salário...).
- Contas e categorias: criar, editar, arquivar.
- Lançamento rápido pelo botão **+**: valor, categoria, conta e data (hoje). Entrada, saída e transferência.
- Lista por mês: busca sem acento, filtros por conta, categoria e tipo (na URL), totais, editar, excluir com desfazer, ocultar das análises.

**Pronto quando:** dá para registrar um mês de gastos pelo celular; o saldo confere com a conta feita à mão em um teste; o fluxo tem teste Playwright; os índices funcionam em produção.

## Fase 4B. Casa (gastos compartilhados)

Pedido do dono em 2026-12-25. Na casa são três pessoas. Todo mês a mãe pega a fatura impressa do cartão e separa à mão o que é de cada um e o que se divide por três. Só esta área é compartilhada; o resto do app continua individual.

- Dados em `casas/casa`, fora de `usuarios/{uid}`, com lista de membros. Só membro lê e grava. Coleções, regras e testes novos.
- Fatura do mês: itens digitados rápido, cada um marcado como "de uma pessoa" ou "dividido" (entre todos ou só alguns). No fim, quanto cada um deve e o que já pagou.
- A sobra de centavos da divisão segue a regra das parcelas: a soma das partes é sempre igual ao total.
- Lembrar a escolha anterior para compras parecidas e para parcelas, para a mãe não repetir trabalho.
- Caixinha da casa: quem guardou, quem retirou, para quê e quanto há.
- Respostas do dono: cartões C6 e Santander; só a mãe lança e divide; a parte de cada um entra no painel individual; os três têm conta Google.

**Pronto quando:** as três pessoas entram com a própria conta, a soma das partes bate com o total da fatura em um teste e um membro não consegue ler os dados individuais de outro.

## Fase 5. Painel

- Todos os blocos de `docs/design.md` que já têm dado. Bloco sem dado não aparece.
- Seletor de mês, esconder valores e "ver como tabela".

**Pronto quando:** os números do painel batem com a lista em um conjunto de dados fictício com transferência, estorno, lançamento oculto e lançamento futuro.

## Fase 6. Cartões, faturas e parcelas

- Cartões com fatura aberta, fechada e futuras, limite usado e pagamento de fatura.
- Compra parcelada e edição com "só esta", "esta e as próximas" ou "todas".

**Pronto quando:** todos os casos de `docs/dominio.md` têm teste e pagar uma fatura não muda o total de gastos do mês.

## Fase 7. Teto de gastos, metas e fixos

Feita antes das fases 5 e 6, a pedido do dono. Um teto único para os gastos variáveis, em vez de um limite por categoria.

**Pronto quando:** abrir o app duas vezes, ou em dois aparelhos, não duplica recorrência, e os avisos de 80% e 100% aparecem.

## Fase 8. Importação e backup

- OFX e CSV com prévia e sem duplicar.
- Exportar tudo em JSON e lançamentos em CSV (separador `;`, com proteção contra fórmula em célula que começa com `=`, `+`, `-` ou `@`). Restaurar o JSON com confirmação.

**Pronto quando:** importar o mesmo arquivo duas vezes não cria nada novo e um backup restaurado devolve os mesmos totais.

## Fase 9. Patrimônio e avisos

- Investimentos com valor informado à mão, evolução mensal e reserva de emergência.
- Avisos de `docs/dominio.md`.
- Comparação com CDI e IPCA (API pública do Banco Central) só se ela aceitar chamadas do navegador. O app funciona sem ela.

**Pronto quando:** cada aviso tem teste para aparecer e para não aparecer.

## Fase 10. Acabamento

- Instalável no celular (PWA): feito em 2026-12-25, a pedido do dono, sem service worker. Se um dia houver um, ele não guarda respostas do Firestore.
- Revisão de acessibilidade e de desempenho (carregar gráficos sob demanda).
- Revisão de segurança com o agente `revisor`.
- Opcionais, com o usuário: App Check e restrição da chave web ao endereço do site no Google Cloud.

**Pronto quando:** Lighthouse com 95 ou mais em acessibilidade no site publicado e nenhum problema grave na revisão.

## Fase 11. Reformulação

Pedido do dono em 2026-12-26: mais simples, com cinco telas (Início, Despesas, Cartões, A receber e Reserva).

- Início com salário, disponível, faturas, despesas, a receber e reserva.
- Despesas da casa que qualquer pessoa lança e que entram sozinhas no painel de quem paga.
- Fatura separada entre as minhas compras e as de outras pessoas, com troca de dono.
- Reserva de emergência em tela própria.

**Pronto quando:** a despesa lançada por outra pessoa aparece no painel do dono sem duplicar, e compra de outra pessoa nunca entra nos gastos dele.

## Ideias para depois

Outras moedas, lançamento pelo Telegram e conexão automática com bancos (Open Finance). As duas últimas precisam de servidor ou de outro modelo de acesso: discutir custo antes.
