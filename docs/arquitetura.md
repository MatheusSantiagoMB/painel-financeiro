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
tests/regras/        testes do firestore.rules
tests/e2e/           Playwright
```

`dominio/` não importa React nem Firebase. O que duas rotas compõem juntas fica em `routes/-nome.ts`, que o roteador ignora. A rota busca os dados de cada funcionalidade e os entrega por parâmetro. Uma funcionalidade não importa de dentro de outra: o que é comum sobe para `componentes/` ou `dominio/`.

## Dados no Firestore

O painel individual fica em `usuarios/{uid}/...`; a área compartilhada, em `casas/{casaId}/...`; os convites, em `acessos/{e-mail}` (veja abaixo). As três primeiras coleções já têm regras em `firestore.rules`; as outras entram na fase indicada, com regra e teste.

| Coleção                                | Campos principais                                                                                                                                                                  | Fase |
| -------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---- |
| `contas`                               | nome, tipo, moeda, saldoInicialCentavos, limiteCentavos, diaFechamento, diaVencimento, arquivada                                                                                   | 4    |
| `categorias`                           | nome, tipo, icone, cor, arquivada                                                                                                                                                  | 4    |
| `lancamentos`                          | tipo, valorCentavos, data, mes, descricao, contaId, categoriaId, faturaMes, parcelamentoId, parcelaNumero, parcelaTotal, recorrenciaId, transferenciaId, origem, ocultoNasAnalises | 4    |
| `preferencias` (só o documento `casa`) | contaId, categoriaId: por onde a parte da pessoa nas faturas entra no painel                                                                                                       | 4B   |
| `orcamentos`                           | id `{AAAA-MM}`, o mês em que o teto começa a valer; mes, limiteCentavos, categoriasFora                                                                                            | 7    |
| `metas` e `metas/{id}/movimentos`      | nome, alvoCentavos, prazo (mês); valorCentavos, data, doSalario (opcional: sai do dinheiro do mês)                                                                                 | 7    |
| `devedores`                            | nome de quem usa o cartão do dono e paga depois                                                                                                                                    | 7    |
| `dividas`                              | devedorId, contaId (o cartão, opcional), descricao, valorCentavos (de cada parcela), primeiroMes, vezes, parcelaNumero, parcelaTotal                                               | 7    |
| `recebimentos`                         | devedorId, valorCentavos, data                                                                                                                                                     | 7    |
| `recorrencias`                         | tipo, descricao, valorCentavos (sem sinal), dia, contaId, categoriaId, ativa, geradoAte, fim                                                                                       | 7    |
| `guardados`                            | nome, valorCentavos, meu (falso: é de outra pessoa)                                                                                                                                | 9    |
| `fotosMensais`                         | id `{AAAA-MM}`; patrimonioCentavos                                                                                                                                                 | 9    |

### Convites (`acessos`)

O id é o e-mail em minúsculas. Campos: nome, email, casaId (nulo: só o painel individual), ativo.

- O dono do app (`liberados()`) convida qualquer pessoa, vê a lista e bloqueia. Quem administra uma casa convida para ela. Ninguém apaga um convite.
- O dono não tem convite. Quem entrou na casa dele antes desta coleção também não, e continua entrando pela casa.
- Código: `src/lib/acessos.ts`. A casa atual vem de `useCasaAtual()`.

### Área da casa

Cada família tem a sua, em `casas/{casaId}`, e uma pessoa participa de uma casa por vez. A do dono do app é `casas/casa`. As outras têm como id o UID de quem as criou: assim ninguém assume a casa de outra pessoa. Nem o dono do app lê a casa dos outros pelo app.

| Coleção              | Campos principais                                                                                                                                 |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pessoas`            | id = e-mail em minúsculas; pessoaId, nome, email, lanca, administra, ativa                                                                        |
| `faturas`            | id `{cartao}_{AAAA-MM}`; cartao, mes, vencimento, totalInformadoCentavos, quemPagaId, situacao, partes, recebidos                                 |
| `faturas/{id}/itens` | data, descricao, valorCentavos (compra positiva), parcelaNumero, parcelaTotal, finalCartao, divisao (lista de pessoaId, ou nulo), sugerida, ordem |
| `despesas`           | nome, valorCentavos (positivo), data, categoria, divisao (lista de pessoaId), lancadoPorId                                                        |
| `caixinha`           | valorCentavos (guardar positivo, retirar negativo), data, descricao, pessoaId                                                                     |

- O convite é o documento em `pessoas`. As regras comparam o e-mail confirmado do login com o id dele. Convida quem administra a casa: em `casas/casa`, quem está em `liberados()`; nas outras, quem a criou. Quem é convidado ganha também um `acessos/{e-mail}` e o próprio painel individual. Quem é tirado da casa continua com o painel.
- `lanca` libera criar e dividir faturas. Os outros só leem as faturas; na caixinha e nas despesas, cada um registra o que é seu e corrige só isso.
- `partes` é gravado ao concluir a fatura. Depois disso, os itens ficam travados até reabrir, e a fatura não pode mais ser excluída.
- Ao abrir o app, cada pessoa grava a própria parte em `usuarios/{uid}/lancamentos/casa_{faturaId}`. O app olha as faturas do mês atual, das futuras e dos dois meses anteriores. As despesas entram do mesmo jeito, com o id `casa_d_{despesaId}`. Fora de `casas/casa`, o id leva a casa (`casa_{casaId}~{faturaId}`, `casa_d_{casaId}~{despesaId}`). As despesas só saem do painel depois de o app confirmar no banco que foram apagadas.

### Regras gerais

- Todo documento tem `criadoEm` e `atualizadoEm` com `serverTimestamp()`.
- Campo sem valor é `null`, nunca ausente. As regras exigem todos os campos.
- Conta ou categoria com lançamentos é **arquivada**, não apagada.

## Leituras e cota gratuita

O plano Spark inclui 50 mil leituras, 20 mil gravações e 20 mil exclusões por dia no Firestore. Para uma pessoa sobra, desde que:

- listas sejam sempre filtradas por mês, nunca a coleção inteira;
- saldo use agregação (`getAggregateFromServer` com `sum`), não a leitura de cada lançamento;
- o TanStack Query guarde o que já leu (`staleTime` de 5 minutos) e invalide só o que mudou;
- gráficos usem as mesmas consultas por mês das listas, que já estão guardadas.

O emulador não exige índices; a produção, sim. Consulta nova: confira em produção e acrescente o índice em `firestore.indexes.json`.

## Padrões

- **Consulta:** chave `['lancamentos', uid, { mes }]`. Sair da conta limpa o cache.
- **Leitura:** `withConverter` com Zod. Documento inválido vira erro visível, não some em silêncio.
- **Gravações:** sempre por `gravar()` de `src/lib/firebase.ts`, que usa transação: tudo ou nada, até 500 documentos, e falha sem internet em vez de ficar na fila. `criar()` não duplica se a mesma gravação for repetida.
- **Conexão:** o app exige internet para gravar. Sem conexão, avise e não simule sucesso.
- **Formulário:** React Hook Form com `zodResolver`. A mesma regra vale no esquema Zod e no `firestore.rules`.
- **Rotas:** `createHashHistory()`; mês e filtros em `validateSearch` com Zod.
- **Firebase no build:** se faltar alguma `VITE_FIREBASE_*`, o app mostra uma tela explicando qual, em vez de quebrar em branco.
