# Painel financeiro

App web pessoal para registrar gastos e entradas, acompanhar cartões, orçamentos e metas, e ver para onde vai o dinheiro. Em português do Brasil e em reais.

O site e o código são públicos; os dados não. Eles ficam em um banco Firestore que só aceita as contas liberadas em [`firestore.rules`](firestore.rules).

O andamento está em [`docs/progresso.md`](docs/progresso.md).

## Rodar no computador

Precisa de Node 24.12 ou mais novo e, para os emuladores do Firebase, de Java 25 ou mais novo.

```bash
npm ci
cp .env.example .env.local   # já vem com os emuladores ligados
npm run emuladores           # em um terminal
npm run usuario:local        # em outro, com os emuladores prontos
npm run dev
```

Abra o endereço que aparecer e use **Entrar como usuário local**. Nada disso toca no banco real.

## Conferir

| Comando               | O que faz                                                               |
| --------------------- | ----------------------------------------------------------------------- |
| `npm run verificar`   | lint, testes e build                                                    |
| `npm run test:regras` | segurança do banco, no emulador                                         |
| `npm run test:e2e`    | fluxo no navegador (na primeira vez: `npx playwright install chromium`) |

## Publicar

Um push na `main` testa e publica o site no GitHub Pages. As regras do banco são publicadas à parte, da máquina do dono, com `npm run publicar:regras`.

Para usar a sua própria cópia, crie um projeto no Firebase, defina as quatro variáveis `VITE_FIREBASE_*` do `.env.example` nas _variables_ do repositório e troque o UID liberado em `firestore.rules`.

## Crédito

As ideias de produto foram inspiradas no [Cofrinho](https://github.com/JulianeWahl/cofrinho-finance), de Juliane Wahl (licença MIT). Este projeto não usa a marca, as ilustrações nem o código dele.
