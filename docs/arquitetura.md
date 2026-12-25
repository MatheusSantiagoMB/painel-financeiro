# Arquitetura

```
Navegador (React no GitHub Pages) ──► Firebase Auth (Google)
                                  └─► Firestore (regras decidem o acesso)
GitHub: push na main ──► verificar + testar regras ──► build ──► Pages
```

Não existe servidor. O navegador fala direto com o Firestore, e as regras são a única barreira.

## Pastas

```
src/
  routes/            rotas do TanStack Router (finas: montam a tela)
  funcionalidades/   uma pasta por assunto: acesso, cadastros (contas e categorias), lancamentos...
    lancamentos/
      api.ts         leitura e escrita no Firestore + hooks do TanStack Query
      esquema.ts     esquemas Zod e tipos
      componentes/
  dominio/           funções puras: dinheiro, datas, fatura, parcelas, avisos
  componentes/ui/    shadcn/ui
  componentes/       peças do app: Dinheiro, CampoDinheiro, SeletorMes, EstadoVazio...
  lib/               firebase, queryClient, utilidades
  test/              preparação dos testes
tests/regras/        testes do firestore.rules
tests/e2e/           Playwright
```

`dominio/` não importa React nem Firebase. A rota busca os dados de cada funcionalidade e os entrega por parâmetro. Uma funcionalidade não importa de dentro de outra: o que é comum sobe para `componentes/` ou `dominio/`.

## Dados no Firestore

Tudo fica em `usuarios/{uid}/...`. As três primeiras coleções já têm regras em `firestore.rules`; as outras entram na fase indicada, com regra e teste.

| Coleção                           | Campos principais                                                                                                                                                                  | Fase |
| --------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---- |
| `contas`                          | nome, tipo, moeda, saldoInicialCentavos, limiteCentavos, diaFechamento, diaVencimento, arquivada                                                                                   | 4    |
| `categorias`                      | nome, tipo, icone, cor, arquivada                                                                                                                                                  | 4    |
| `lancamentos`                     | tipo, valorCentavos, data, mes, descricao, contaId, categoriaId, faturaMes, parcelamentoId, parcelaNumero, parcelaTotal, recorrenciaId, transferenciaId, origem, ocultoNasAnalises | 4    |
| `parcelamentos`                   | descricao, totalCentavos, parcelas, dataCompra, contaId, categoriaId                                                                                                               | 6    |
| `orcamentos`                      | id `{AAAA-MM}_{categoriaId}`; mes, categoriaId, limiteCentavos                                                                                                                     | 7    |
| `metas` e `metas/{id}/movimentos` | nome, alvoCentavos, prazo; valorCentavos, data                                                                                                                                     | 7    |
| `recorrencias`                    | descricao, valorCentavos, dia, contaId, categoriaId, ativa                                                                                                                         | 7    |
| `investimentos`                   | nome, tipo, aplicadoCentavos, atualCentavos, atualizadoEm                                                                                                                          | 9    |
| `fotosMensais`                    | id `{AAAA-MM}`; patrimonioCentavos                                                                                                                                                 | 9    |

- Todo documento tem `criadoEm` e `atualizadoEm` com `serverTimestamp()`.
- Campo sem valor é `null`, nunca ausente. As regras exigem todos os campos.
- Conta ou categoria com lançamentos é **arquivada**, não apagada.

## Leituras e cota gratuita

O plano Spark inclui 50 mil leituras, 20 mil gravações e 20 mil exclusões por dia no Firestore. Para uma pessoa sobra, desde que:

- listas sejam sempre filtradas por mês, nunca a coleção inteira;
- saldo use agregação (`getAggregateFromServer` com `sum`), não a leitura de cada lançamento;
- o TanStack Query guarde o que já leu (`staleTime` de 5 minutos) e invalide só o que mudou;
- gráficos de 12 meses façam uma consulta por intervalo de datas.

O emulador não exige índices; a produção, sim. Consulta nova: confira em produção e acrescente o índice em `firestore.indexes.json`.

## Padrões

- **Consulta:** chave `['lancamentos', uid, { mes }]`. Sair da conta limpa o cache.
- **Leitura:** `withConverter` com Zod. Documento inválido vira erro visível, não some em silêncio.
- **Gravações:** sempre por `gravar()` de `src/lib/firebase.ts`, que usa transação: tudo ou nada, até 500 documentos, e falha sem internet em vez de ficar na fila. `criar()` não duplica se a mesma gravação for repetida.
- **Conexão:** o app exige internet para gravar. Sem conexão, avise e não simule sucesso.
- **Formulário:** React Hook Form com `zodResolver`. A mesma regra vale no esquema Zod e no `firestore.rules`.
- **Rotas:** `createHashHistory()`; mês e filtros em `validateSearch` com Zod.
- **Firebase no build:** se faltar alguma `VITE_FIREBASE_*`, o app mostra uma tela explicando qual, em vez de quebrar em branco.
