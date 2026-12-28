# Design

Objetivo: abrir o app e entender o mês em cinco segundos. Quem usa inclui gente com mais de 60 anos: letra grande, desenho com nome escrito e botão que parece botão.

## Princípios

1. **Um foco por bloco:** um número, um gráfico ou uma lista. O resto fica menor.
2. **Cor tem função.** A cor da marca é só para ação e item ativo. Verde e vermelho são só para dinheiro, sempre com sinal (`+` e `−`): cor nunca é a única pista.
3. **Espaço antes de linha.** Hierarquia vem de tamanho e respiro, não de caixas dentro de caixas.
4. **Celular primeiro.** Lançar um gasto leva menos de 10 segundos.

## Identidade

Tinta petróleo sobre papel claro e amarelo no que importa. O amarelo aparece só na ação principal e nas barras de andamento; o resto da tela fica quieto. O único bloco escuro é o do topo do Início, com o disponível para gastar.

| Token              | Claro     | Escuro    | Uso                                                          |
| ------------------ | --------- | --------- | ------------------------------------------------------------ |
| `background`       | `#f6fafa` | `#0b191e` | fundo                                                        |
| `card`             | `#ffffff` | `#12252c` | menu e blocos                                                |
| `foreground`       | `#12262d` | `#e7eff1` | texto                                                        |
| `muted-foreground` | `#3a4f58` | `#a3b7bd` | texto de apoio                                               |
| `primary`          | `#ffd02e` | `#ffd02e` | marca: ação e traço de andamento, sempre com texto `#12262d` |
| `ring`             | `#1b6477` | `#8fd3e6` | foco do teclado                                              |
| `entrada`          | `#0a7046` | `#62d6a0` | dinheiro que entra                                           |
| `saida`            | `#b3261e` | `#ff9d92` | dinheiro que sai                                             |
| `destructive`      | `#9a3c00` | `#ffb184` | erro e exclusão (laranja, porque vermelho é só dinheiro)     |
| `destaque`         | `#12323d` | `#17343e` | bloco do disponível, no Início                               |
| `terceiro`         | `#6a3fa6` | `#cdb4f5` | o que é de outra pessoa, sempre com o nome dela              |
| `casa`             | `#1f5c9e` | `#93c4f5` | selo "Casa"                                                  |
| `ok-fundo`         | `#dff3e9` | `#16382c` | fundo do selo "Recebido"                                     |

- Todo texto passa de 5:1 de contraste sobre `background`, `card` e `muted`. O amarelo nunca é cor de texto.
- Fonte única: Onest, servida pelo próprio site. Os números têm largura igual com `tabular-nums`.
- Botão sempre se vê: amarelo cheio na ação principal, contorno nas outras. Blocos brancos com contorno fino. Botões em pílula, raio base de 14 px.
- **Figura** (`Figura`): desenho branco em círculo colorido, ao lado do nome de telas, contas e categorias. O nome vai sempre escrito.
- **Anel** (`Anel`): só no topo do Início, com quanto do mês já tem destino.
- **Selo** (`Selo`): marca o que é da casa, de outra pessoa, pendente, recebido ou atrasado. Sempre com texto.
- **Barra** (`Barra`): andamento da reserva, das metas, do teto e do comprometido.

- **Logo:** o anel do Início com um cifrão branco, em `public/favicon.svg`. Os PNG do app instalado são feitos do mesmo desenho; o recortável tem margem para o corte em círculo do Android.

Evite a cara padrão de modelo pronto: degradê roxo, cartões idênticos em grade, emoji como ícone.

## Regras

- Cores, raios e fontes são tokens em `src/index.css` (`@theme`). Nenhuma cor solta em componente.
- Tema claro, escuro e do sistema, desde a fase 1.
- Números com `tabular-nums`, alinhados à direita nas listas.
- Contraste mínimo de 4,5:1 no texto. Alvo de toque de 48 px. Tudo utilizável pelo teclado.
- Tamanho do texto em Configurações: Normal (16 px), Grande (18 px, o padrão) e Muito grande (20 px). Tudo é medido em `rem`, então botões e ícones crescem juntos. Nada menor que `text-xs` (0,875 rem). Confira a tela em 360 px no Muito grande.
- Respeitar `prefers-reduced-motion`.
- Botão de olho esconde todos os valores, e a escolha fica salva no aparelho.
- Excluir pede confirmação ou oferece desfazer.

## Navegação

- Cinco telas: **Início, Despesas, Cartões, A receber e Reserva**. Barra lateral no computador; barra inferior no celular, com o botão "Anotar" acima dela. No Início, os botões são "Gastei" e "Recebi".
- Categoria se escolhe pelo desenho (`EscolhaCategoria`), e não em lista.
- Despesas tem três abas: Pessoais, Da casa e Fixas. Em Fixas, cada bloco abre fechado, só com o total; um toque mostra a lista.
- O resto fica em Configurações, aberta pela engrenagem do Início: contas, categorias, trazer do banco, seus dados, quem usa o app (só para o dono), gráficos, patrimônio, teto e outras metas. Tela nova só entra no menu se for de uso diário.
- Todo mundo abre no próprio painel, com o nome da pessoa no topo do Início. Quem é da casa e ainda não criou conta começa por criar uma, ou segue para a casa; o menu dela tem Meu painel, Casa e Configurações.

## Início, de cima para baixo

1. Mês, quanto ainda dá para gastar, como o mês está (rosto e frase), quanto já tem destino e o salário. Gastei e Recebi logo abaixo
2. Avisos (até três), cada um leva a onde se resolve; no celular, o convite para instalar
3. Faturas: total de cada cartão, a minha parte e a de outras pessoas
4. Minhas despesas: total, barra colorida por tipo, fixas, parceladas, variáveis e da casa
5. A receber e reserva de emergência
6. Onde você mais gasta: as cinco maiores categorias com barra; o resto e os itens abrem com um toque

Cada bloco leva à sua tela. Sem outros gráficos.

## Gráficos

- Feitos com HTML e CSS, sem biblioteca. Toda barra tem o valor escrito ao lado: o gráfico já é a tabela.
- Barra começa no zero, com 0,75 rem de altura ou mais. Cada categoria usa a cor dela; verde e vermelho só para entrou e saiu.
- Cada categoria leva à lista dos seus lançamentos.

## Textos

Diretos, em português simples. O botão diz o que faz ("Salvar gasto"). O erro diz o que houve e como resolver. Tela vazia explica o próximo passo e tem um botão para ele.
