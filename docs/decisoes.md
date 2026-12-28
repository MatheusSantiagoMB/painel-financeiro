# Decisões

Formato: data, decisão, motivo. A mais nova em cima.

## 2026-12-26 (várias casas)

- **Cada família tem a própria casa, fechada para as outras.** Pedido do dono. Substitui "uma casa só, com caminho fixo". A dele continua em `casas/casa`, sem migração.
- **Convite só para o app,** separado do convite para a casa. Só o dono do app cria; quem recebe pode começar a própria casa e convidar a família.
- **Uma casa por pessoa.** Quem administra uma casa pode incluir quem ainda não tem nenhuma, sem pedido de aceite; quem já está em outra é recusado.
- **Tirar da casa não tira o painel individual.** Uma briga de família não pode trancar as finanças de alguém. Bloquear de vez é só com o dono do app, em Configurações > Quem usa o app.
- **Quem convida para a própria casa também dá acesso ao app,** e gasta a mesma cota gratuita. O dono vê todos na lista e pode bloquear.

## 2026-12-26 (painel de cada um)

- **Quem é convidado abre no próprio painel, e não na casa.** Pedido do dono: a mãe também vai controlar o dinheiro dela, e cada pessoa precisa da sua visão. As regras do banco já separavam os dados; só a tela escondia o painel. A casa continua a um toque, sem exigir conta.

## 2026-12-28 (visual e PWA)

- **Visual para quem tem mais de 60 anos**, a pedido do dono: texto Grande como padrão para todos, e não uma "versão simples" à parte. Duas interfaces dobrariam as telas e os testes.
- **Aumentar pelo tamanho da raiz (`rem`), e não pelo zoom.** Tudo cresce junto e soma com o tamanho escolhido no aparelho.
- **"Anotar" no lugar de "Lançar"** nos botões. Lançamento segue como nome no código.
- **Versão nova é avisada, nunca aplicada sozinha.** Recarregar por conta própria apagaria o que a pessoa estivesse digitando.
- **Atalhos do ícone abrem `#/?anotar=saida` ou `entrada`**, o mesmo caminho dos botões do Início.

## 2026-12-26 (PWA)

- **Service worker próprio, sem biblioteca** (`public/sw.js`), a pedido do dono. Guarda só os arquivos do site; dado do banco nunca fica no aparelho por aqui. A página vem sempre da rede primeiro, para ninguém ficar preso em versão velha. Substitui a decisão de 2026-12-25.

## 2026-12-26 (reformulação)

- **Cinco telas em vez de onze.** O dono achou o app confuso. O dia a dia ficou no menu; gráficos, patrimônio, teto e outras metas foram para Configurações, sem apagar nada.
- **O Início conta o mês pelo vencimento da fatura,** e não pela data da compra. A pergunta é quanto do salário deste mês já tem dono.
- **Despesa da casa sem fatura.** Coleção nova, em que qualquer pessoa da casa lança. As faturas divididas continuam para quem cuida delas.
- **Todos da casa podem ler todas as despesas.** Cada um abre no que é seu; esconder o resto exigiria outra estrutura e tiraria a conferência entre as pessoas.
- **A parte da casa entra sozinha, sem configurar nada.** O destino padrão pode ser trocado em Da casa > Pessoas.
- **Depósito na reserva pergunta se sai do dinheiro do mês.** Registrar o que já estava guardado não pode reduzir o disponível.

## 2026-12-25 (fase 4B, Casa)

- **Convite por e-mail, e não por UID.** Quem criou o painel convida pelo app, sem mudar as regras a cada pessoa. O e-mail fica no banco, fora do repositório, e precisa estar confirmado no login.
- **Quem é convidado também ganha o painel individual.** Sem isso, a parte da fatura não teria onde entrar. Um não lê o do outro.
- **Só quem tem `lanca` mexe nas faturas** (pedido do dono: a mãe). Quem criou a casa pode mudar quem lança.
- **Uma casa só, com caminho fixo.** É o uso real, e deixa as regras curtas.
- **A parte entra no painel quando a pessoa abre o app.** Sem servidor, ninguém pode gravar no painel de outro. O id vem da fatura, então não duplica.
- **C6 em CSV e Santander em PDF.** São os formatos que cada banco oferece. O desenho dos arquivos veio de leitores públicos no GitHub; falta conferir com faturas reais.
- **Dependência nova: `pdfjs-dist`**, para ler PDF no navegador. Só é baixada por quem abre um PDF. Versão `legacy`, por causa de celular antigo.
- **No celular, Categorias foi para dentro de Configurações**, para Casa caber na barra.

## 2026-12-25 (fase 4)

- **Gravar com transação, e não com `setDoc` ou lote.** Sem internet, a gravação comum do Firestore fica numa fila e é enviada depois; a pessoa tentaria de novo e duplicaria o gasto. A transação falha na hora. O id nasce quando o formulário abre, então repetir não duplica.
- **Leituras sempre do servidor** (`getDocsFromServer`). Sem internet, o cache devolveria uma lista vazia, como se não houvesse gastos.
- **Totais do mês contam só até hoje.** O que tem data futura aparece à parte, como "ainda previsto".
- **Descrição é opcional ao lançar** e vira o nome da categoria. Menos um campo no celular.
- **O tipo da categoria não muda depois de criada**, porque transformaria gastos antigos em estornos.
- **Conta e categoria só se arquivam.** Conta arquivada sai do saldo total.

- **Ícone e cor da categoria são guardados pelo nome** (`carrinho`, `verde`), e o tom fica em `src/index.css`.
- **Área compartilhada "Casa" vira a fase 4B.** O resto do app continua individual.

## 2026-12-25

- **Visual mais leve, a pedido do dono.** Fonte Onest no lugar da Atkinson, botões em pílula, menos contorno, barra flutuante e o traço de marca-texto como assinatura.
- **O app abre no Início,** com teto, avisos, quem te deve e metas. Os gráficos continuam na fase 5.
- **"Te deve" separado de tudo.** Compra de outra pessoa no cartão não vira lançamento: é dinheiro que só passa pelo dono.
- **Trazer dados por arquivo JSON,** com o login da pessoa e as mesmas regras do banco. Serve também para restaurar a cópia.
- **Gráficos sem biblioteca.** São barras com o valor ao lado; HTML e CSS bastam. Saiu o Recharts.
- **Parcelas sem coleção própria.** O id da compra nas parcelas já junta todas.
- **Patrimônio com valor informado à mão.** Sem comparar com CDI e IPCA: dependeria de um serviço de fora e não muda nenhuma decisão do dia a dia.
- **Importação só com os formatos em uso:** CSV da fatura do Nubank e OFX. Banco que não exporta segue à mão.
- **Saíram `shadcn`, `jsdom` e a Testing Library.** Os componentes já estão no projeto, e os testes de tela são os do Playwright.
- **Sem notificação com o app fechado.** Exige servidor e plano pago; os avisos aparecem ao abrir.
- **Firestore na versão leve (`firebase/firestore/lite`).** O app só lê e grava direto no servidor; tempo real e cache próprio não são usados. O arquivo inicial caiu de 1,2 MB para cerca de 0,87 MB. Sem conexão, ela devolve o código `unknown`, tratado em `src/lib/erros.ts`.
- **Saíram `date-fns`, `@tanstack/react-table` e `@testing-library/user-event`,** que nada usava.
- **Um teto único para gastos variáveis, em vez de limite por categoria.** Pedido do dono: um valor só para tudo que é escolha. A fase 7 passou na frente da 5 e da 6.
- **Tela Plano no menu do celular, no lugar de Contas.** Contas foi para Configurações: o teto é consultado todo dia, a conta não.
- **Instalável no celular sem service worker.** Bastam o `manifest.webmanifest` e os ícones. O app precisa de internet de qualquer forma, e sem cache próprio ninguém fica preso em versão velha.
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
