---
paths:
  - "src/**/*.tsx"
  - "src/index.css"
---

# Interface

- Siga `docs/design.md`. Use os componentes de `src/componentes/ui` antes de criar um novo.
- Valor em dinheiro aparece sempre pelo componente `Dinheiro` (sinal, cor, `tabular-nums` e esconder valores).
- Toda tela com dados tem os estados carregando, vazio, erro com "Tentar de novo" e pronto.
- Formulário: rótulo visível, erro ao lado do campo, foco no primeiro erro, botão travado enquanto salva. Falha ao salvar mantém o que foi digitado.
- Campo de valor com `inputMode="decimal"`. Campo de texto com 16 px ou mais, para o iPhone não dar zoom.
- Nunca use `dangerouslySetInnerHTML`.
- Gráficos carregam sob demanda (`React.lazy` ou divisão por rota).
- Confira no navegador em 375 px e 1280 px, claro e escuro.
