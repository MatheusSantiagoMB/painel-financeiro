# Design

Objetivo: abrir o app e entender o mês em cinco segundos. Sóbrio, claro e rápido de usar com uma mão.

## Princípios

1. **Um foco por bloco:** um número, um gráfico ou uma lista. O resto fica menor.
2. **Cor tem função.** A cor da marca é só para ação e item ativo. Verde e vermelho são só para dinheiro, sempre com sinal (`+` e `−`): cor nunca é a única pista.
3. **Espaço antes de linha.** Hierarquia vem de tamanho e respiro, não de caixas dentro de caixas.
4. **Celular primeiro.** Lançar um gasto leva menos de 10 segundos.

## Identidade

A ideia vem do extrato conferido à mão: tinta petróleo no papel e **marca-texto amarelo** no que importa. O amarelo aparece só na ação principal e no traço do teto e das metas; o resto da tela fica quieto.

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

- Todo texto passa de 5:1 de contraste sobre `background`, `card` e `muted`. O amarelo nunca é cor de texto.
- Fonte única: Onest, servida pelo próprio site. Os números têm largura igual com `tabular-nums`.
- Leveza: sem contorno em botão e lista; superfície branca só onde agrupa. Botões em pílula, raio base de 14 px.
- **Assinatura:** o andamento é um traço de marca-texto (`Barra`), com um risco no dia de hoje. Traço além do risco é gasto mais rápido que os dias. As cores dos gráficos entram na fase 5.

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

- Computador: barra lateral. Celular: barra flutuante com Início, Lançamentos, Plano, Casa e o botão **+** no centro. O resto se abre pelo Início.
- Telas: Início, Lançamentos, Plano (teto, fixos e metas), Te deve, Cartões, Patrimônio, Configurações. Uma tela só aparece no menu quando existe.

## Painel, de cima para baixo

1. Seletor de mês
2. Saldo total; entradas, saídas e resultado do mês
3. Avisos (até três)
4. Ritmo de gastos: acumulado do mês contra o anterior
5. Gastos por categoria: barras horizontais ordenadas, com "Outras" depois da sexta. Sem pizza
6. Próximos vencimentos: faturas, recorrências e parcelas
7. Entradas e saídas dos últimos 12 meses
8. Últimos lançamentos

## Gráficos (Recharts)

- Todo gráfico tem título que diz o que mostra, valores em reais no toque e a opção "ver como tabela".
- Eixo de barras começa no zero.
- Uma categoria mantém a mesma cor em todas as telas.

## Textos

Diretos, em português simples. O botão diz o que faz ("Salvar gasto"). O erro diz o que houve e como resolver. Tela vazia explica o próximo passo e tem um botão para ele.
