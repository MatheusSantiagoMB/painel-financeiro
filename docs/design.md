# Design

Objetivo: abrir o app e entender o mês em cinco segundos. Sóbrio, claro e rápido de usar com uma mão.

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
| `muted-foreground` | `#4a6069` | `#a3b7bd` | texto de apoio                                               |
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
- Leveza: sem contorno em botão e lista; superfície branca só onde agrupa. Botões em pílula, raio base de 14 px.
- **Selo** (`Selo`): marca o que é da casa, de outra pessoa, pendente, recebido ou atrasado. Sempre com texto.
- **Barra** (`Barra`): andamento da reserva, das metas, do teto e do comprometido.

Evite a cara padrão de modelo pronto: degradê roxo, cartões idênticos em grade, emoji como ícone.

## Regras

- Cores, raios e fontes são tokens em `src/index.css` (`@theme`). Nenhuma cor solta em componente.
- Tema claro, escuro e do sistema, desde a fase 1.
- Números com `tabular-nums`, alinhados à direita nas listas.
- Contraste mínimo de 4,5:1 no texto. Alvo de toque de 44 px. Tudo utilizável pelo teclado.
- Respeitar `prefers-reduced-motion`.
- Botão de olho esconde todos os valores, e a escolha fica salva no aparelho.
- Excluir pede confirmação ou oferece desfazer.

## Navegação

- Cinco telas: **Início, Despesas, Cartões, A receber e Reserva**. Barra lateral no computador; barra inferior no celular, com o botão "Lançar" acima dela.
- Despesas tem três abas: Pessoais, Da casa e Fixas. Em Fixas, cada bloco abre fechado, só com o total; um toque mostra a lista.
- O resto fica em Configurações, aberta pela engrenagem do Início: contas, categorias, trazer do banco, seus dados, quem usa o app (só para o dono), gráficos, patrimônio, teto e outras metas. Tela nova só entra no menu se for de uso diário.
- Todo mundo abre no próprio painel, com o nome da pessoa no topo do Início. Quem é da casa e ainda não criou conta começa por criar uma, ou segue para a casa; o menu dela tem Meu painel, Casa e Configurações.

## Início, de cima para baixo

1. Mês, salário, disponível para gastar e quanto já está comprometido
2. Avisos (até três)
3. Faturas: total de cada cartão, a minha parte e a de outras pessoas
4. Minhas despesas: total, fixas, parceladas, variáveis e da casa
5. A receber e reserva de emergência
6. Onde você mais gasta: as cinco maiores categorias com barra; o resto e os itens abrem com um toque

Cada bloco leva à sua tela. Sem outros gráficos.

## Gráficos

- Feitos com HTML e CSS, sem biblioteca. Toda barra tem o valor escrito ao lado: o gráfico já é a tabela.
- Barra começa no zero, 8 px de altura. Uma cor só para comparar categorias; verde e vermelho só para entrou e saiu.
- Cada categoria leva à lista dos seus lançamentos.

## Textos

Diretos, em português simples. O botão diz o que faz ("Salvar gasto"). O erro diz o que houve e como resolver. Tela vazia explica o próximo passo e tem um botão para ele.
