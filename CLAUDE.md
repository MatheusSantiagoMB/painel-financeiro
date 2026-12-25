# Painel financeiro pessoal

App web de finanças pessoais, em português do Brasil e em reais. Uso pessoal, plano gratuito, sem servidor próprio.

- Onde estamos: `docs/progresso.md`. Leia no começo de toda sessão.
- Plano: `docs/fases.md` · Regras de dinheiro: `docs/dominio.md` · Dados e estrutura: `docs/arquitetura.md` · Visual: `docs/design.md` · Decisões: `docs/decisoes.md`

## Stack

React 19, TypeScript 7 (strict), Vite 8, Tailwind CSS 4, shadcn/ui, TanStack Router, Query e Table, React Hook Form, Zod 4, Recharts, date-fns, Sonner, Lucide. Firebase (Auth com Google e Firestore). Biome, Vitest, Testing Library, Playwright. GitHub Actions e GitHub Pages. Node 24, npm.

## Comandos

| Comando                   | Para quê                                                          |
| ------------------------- | ----------------------------------------------------------------- |
| `npm run dev`             | app local                                                         |
| `npm run emuladores`      | Auth e Firestore locais (exige Java 25+)                          |
| `npm run usuario:local`   | cria o usuário de teste no emulador                               |
| `npm run verificar`       | lint, testes e build. **Rode antes de todo commit**               |
| `npm run test:regras`     | testes de segurança do banco. **Rode ao mudar `firestore.rules`** |
| `npm run test:e2e`        | fluxo no navegador                                                |
| `npm run publicar:regras` | envia regras e índices ao Firebase                                |

Push na `main` publica o site.

## Regras que não se quebram

**Dinheiro**

1. Valor é sempre **inteiro em centavos** (`valorCentavos`). Nunca `parseFloat`, nunca decimal, nem em conta intermediária.
2. Data de lançamento é texto `AAAA-MM-DD`; mês é `AAAA-MM`. Nunca `new Date('2026-12-25')`: vira o dia anterior no Brasil.
3. Pagar fatura e transferir entre contas **não é gasto**.
4. Regra de cálculo mora em `src/dominio/`, como função pura com teste. Componente não faz conta.

**Segurança**
5. O site e o repositório são públicos. Quem protege os dados é o `firestore.rules`.
6. Coleção ou campo novo = regra nova + teste novo, no mesmo commit.
7. Nunca comitar conta de serviço, token, senha, extrato bancário ou dado financeiro real. A configuração web do Firebase (`VITE_FIREBASE_*`) é pública.
8. Dados de exemplo são fictícios.

**Código**
9. Dado externo (Firestore, formulário, arquivo, URL) passa por um esquema Zod antes de ser usado. Tipos vêm do esquema com `z.infer`.
10. Tela não importa `firebase/*`. Só `src/lib/firebase.ts` e os arquivos `api.ts` de cada funcionalidade.
11. Dado do servidor fica no TanStack Query; filtro e mês ficam na URL; o resto é `useState`. Não adicionar biblioteca de estado.
12. Sem `any`, sem `@ts-ignore`, sem desligar regra de lint para passar.
13. Nada que exija o plano Blaze (Functions, Storage). Se parecer necessário, pare e pergunte.

## Convenções

- Interface, commits e nomes do domínio em português, sem acento em código (`lancamento`, `fatura`). Termo técnico fica em inglês.
- Commits: `feat:`, `fix:`, `chore:`, `docs:`, `test:` e uma frase curta.
- Dependência nova só se resolver algo que a stack não resolve. Registre em `docs/decisoes.md`.
- Consulte a documentação da versão instalada (Context7 ou site oficial) antes de usar uma API de que não tem certeza.
- `src/routeTree.gen.ts` é gerado, mas **vai para o git**: sem ele, o build em máquina limpa falha.

## Pronto significa

`npm run verificar` passa, a tela foi aberta e usada no navegador em 375 px e 1280 px, os estados carregando, vazio e erro existem, e `docs/progresso.md` foi atualizado. Não diga que funciona sem ter conferido.
