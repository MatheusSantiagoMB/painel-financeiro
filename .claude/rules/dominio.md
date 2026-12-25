---
paths:
  - "src/dominio/**"
  - "src/funcionalidades/**"
---

# Dinheiro e datas

- Leia a seção correspondente de `docs/dominio.md` antes de mudar um cálculo. Se a regra mudar, atualize o documento no mesmo commit.
- Centavos inteiros do começo ao fim. Formatar só na tela, com `Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })`.
- Porcentagem: calcule com inteiros e arredonde no fim. Trate divisão por zero (mês anterior sem gastos não é "subiu infinito").
- Datas são texto. Funções que dependem de "hoje" recebem a data por parâmetro, para o teste não depender do relógio.
- Totais de gasto e entrada passam por uma única função que já trata transferência, estorno e lançamento oculto. Não refaça o filtro na tela.
- Teste os cantos: virada de ano, fevereiro, dia 31, zero, um centavo.
