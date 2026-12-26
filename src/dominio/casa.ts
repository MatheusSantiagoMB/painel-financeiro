// Regras de docs/dominio.md, seção "Casa".
import { somarCentavos } from './dinheiro'
import type { DadosLancamento } from './lancamentos'
import { semAcento } from './texto'

export interface ItemDividido {
  valorCentavos: number
  /** Quem divide o item. null enquanto ninguém decidiu. */
  divisao: string[] | null
  ordem: number
}

export type Partes = Record<string, number>

/**
 * Divide o item em partes iguais, cuja soma é sempre o valor dele. A sobra de centavos começa
 * em uma pessoa diferente a cada item, para não cair sempre na mesma.
 */
export function dividirItem({ valorCentavos, divisao, ordem }: ItemDividido): Partes {
  if (!Number.isSafeInteger(valorCentavos)) {
    throw new RangeError(`Valor em centavos precisa ser inteiro: ${valorCentavos}`)
  }
  if (!divisao || divisao.length === 0) return {}
  const quantos = divisao.length
  const base = Math.trunc(valorCentavos / quantos)
  const sobra = Math.abs(valorCentavos % quantos)
  const centavo = Math.sign(valorCentavos)
  return Object.fromEntries(
    divisao.map((pessoa, i) => {
      const vez = (i + ordem) % quantos
      return [pessoa, base + (vez < sobra ? centavo : 0)]
    }),
  )
}

/** Quanto cabe a cada pessoa. Quem não tem nada na fatura aparece com zero. */
export function calcularPartes(
  itens: readonly ItemDividido[],
  pessoas: readonly string[] = [],
): Partes {
  const partes: Partes = Object.fromEntries(pessoas.map((id) => [id, 0]))
  for (const item of itens) {
    for (const [pessoa, valor] of Object.entries(dividirItem(item))) {
      partes[pessoa] = (partes[pessoa] ?? 0) + valor
    }
  }
  return partes
}

export const semDivisao = <T extends ItemDividido>(itens: readonly T[]) =>
  itens.filter((i) => i.divisao === null)

export const totalDosItens = (itens: readonly ItemDividido[]) =>
  somarCentavos(itens.map((i) => i.valorCentavos))

/** Quanto falta (positivo) ou sobra (negativo) para o total impresso. null se bate ou não há. */
export function diferencaDoTotal(somaCentavos: number, informadoCentavos: number | null) {
  if (informadoCentavos === null || somaCentavos === informadoCentavos) return null
  return { centavos: informadoCentavos - somaCentavos }
}

export const ehDeTodos = (divisao: readonly string[] | null, todos: readonly string[]) =>
  divisao !== null && divisao.length === todos.length && todos.every((id) => divisao.includes(id))

/**
 * O que acontece ao tocar em um nome: o primeiro toque deixa o item só com a pessoa; os
 * seguintes incluem ou tiram gente. Tirar a última deixa o item sem divisão.
 */
export function alternarPessoa(
  divisao: readonly string[] | null,
  pessoa: string,
  todos: readonly string[],
): string[] | null {
  if (divisao === null || (todos.length > 1 && ehDeTodos(divisao, todos))) return [pessoa]
  const nova = divisao.includes(pessoa)
    ? divisao.filter((id) => id !== pessoa)
    : [...divisao, pessoa]
  return nova.length > 0 ? nova : null
}

interface ItemComparavel {
  descricao: string
  valorCentavos: number
  parcelaNumero: number | null
  parcelaTotal: number | null
}

const nomeDaCompra = (item: ItemComparavel) => semAcento(item.descricao).replace(/\s+/g, ' ')

const parcelaDe = (item: ItemComparavel, numero: number) =>
  `${nomeDaCompra(item)}|${item.parcelaTotal}|${numero}`

const mesmaDivisao = (a: readonly string[], b: readonly string[]) =>
  a.length === b.length && a.every((id) => b.includes(id))

/**
 * Sugere a divisão usada antes na mesma compra. A parcela segue a parcela anterior. Uma loja
 * que já foi dividida de jeitos diferentes não recebe sugestão: só a pessoa sabe.
 */
export function sugerirDivisoes(
  novos: readonly ItemComparavel[],
  anteriores: readonly (ItemComparavel & { divisao: string[] | null })[],
  ativas: readonly string[],
): (string[] | null)[] {
  const porNome = new Map<string, string[][]>()
  const porParcela = new Map<string, { valorCentavos: number; divisao: string[] }[]>()
  for (const item of anteriores) {
    const { divisao, valorCentavos } = item
    if (!divisao || divisao.some((id) => !ativas.includes(id))) continue
    const nome = nomeDaCompra(item)
    porNome.set(nome, [...(porNome.get(nome) ?? []), divisao])
    if (item.parcelaNumero !== null) {
      const chave = parcelaDe(item, item.parcelaNumero)
      porParcela.set(chave, [...(porParcela.get(chave) ?? []), { valorCentavos, divisao }])
    }
  }
  const unica = (divisoes: string[][]) => {
    const [primeira] = divisoes
    return primeira && divisoes.every((d) => mesmaDivisao(d, primeira)) ? primeira : null
  }
  return novos.map((item) => {
    if (item.parcelaNumero !== null && item.parcelaNumero > 1) {
      // Os centavos podem mudar de uma parcela para outra.
      const daAnterior = (porParcela.get(parcelaDe(item, item.parcelaNumero - 1)) ?? []).filter(
        (p) => Math.abs(p.valorCentavos - item.valorCentavos) <= 5,
      )
      const divisao = unica(daAnterior.map((p) => p.divisao))
      if (divisao) return divisao
    }
    return unica(porNome.get(nomeDaCompra(item)) ?? [])
  })
}

/** Quanto a pessoa ainda deve a quem pagou a fatura. Negativo se pagou a mais. */
export function quantoFalta(
  pessoa: string,
  fatura: { partes: Partes | null; recebidos: Partes; quemPagaId: string },
): number {
  if (!fatura.partes || pessoa === fatura.quemPagaId) return 0
  return (fatura.partes[pessoa] ?? 0) - (fatura.recebidos[pessoa] ?? 0)
}

/**
 * Fora da primeira casa, o id leva a casa junto: duas casas têm fatura do mesmo cartão e mês, e
 * quem muda de casa não pode perder o que já entrou no painel.
 */
const naCasa = (casaId: string, id: string) => (casaId === 'casa' ? id : `${casaId}~${id}`)

export const idDoLancamentoDaCasa = (faturaId: string, casaId: string) =>
  `casa_${naCasa(casaId, faturaId)}`

/** O id de uma fatura começa pelo cartão, então nunca se confunde com este. */
const PREFIXO_DA_DESPESA = 'casa_d_'
export const idDaDespesaNoPainel = (despesaId: string, casaId: string) =>
  `${PREFIXO_DA_DESPESA}${naCasa(casaId, despesaId)}`

/** A despesa desta casa que gerou o lançamento. Nulo se ele veio de outro lugar ou outra casa. */
export function despesaDoLancamento(lancamentoId: string, casaId: string): string | null {
  if (!lancamentoId.startsWith(PREFIXO_DA_DESPESA)) return null
  const resto = lancamentoId.slice(PREFIXO_DA_DESPESA.length)
  const corte = resto.indexOf('~')
  const daCasa = corte < 0 ? 'casa' : resto.slice(0, corte)
  return daCasa === casaId ? resto.slice(corte + 1) : null
}

/** Quanto cabe a cada responsável por uma despesa. A sobra de centavos varia com o dia. */
export const partesDaDespesa = (despesa: {
  valorCentavos: number
  divisao: string[]
  data: string
}) => dividirItem({ ...despesa, ordem: Number(despesa.data.slice(8)) })

/** Onde a parte da pessoa entra: o que ela escolheu ou a primeira conta. Nulo se não há conta. */
export function destinoDaCasa(
  escolhido: { contaId: string; categoriaId: string } | null,
  contas: readonly { id: string; tipo: string; arquivada: boolean }[],
  categorias: readonly { id: string; tipo: string; arquivada: boolean }[],
): { contaId: string; categoriaId: string } | null {
  if (escolhido) return { contaId: escolhido.contaId, categoriaId: escolhido.categoriaId }
  const conta = contas.find((c) => !c.arquivada && c.tipo !== 'cartao')
  const gastos = categorias.filter((c) => !c.arquivada && c.tipo === 'saida')
  const categoria = gastos.find((c) => c.id === 'moradia') ?? gastos[0]
  return conta && categoria ? { contaId: conta.id, categoriaId: categoria.id } : null
}

/** A parte da pessoa como gasto no painel dela. null se não há nada a lançar. */
export function lancamentoDaCasa(
  parteCentavos: number,
  despesa: { descricao: string; data: string },
  destino: { contaId: string; categoriaId: string },
): DadosLancamento | null {
  if (parteCentavos === 0) return null
  return {
    // Fatura só com créditos: é um estorno, que reduz o gasto da categoria.
    tipo: parteCentavos > 0 ? 'saida' : 'entrada',
    valorCentavos: Math.abs(parteCentavos),
    data: despesa.data,
    descricao: despesa.descricao,
    contaId: destino.contaId,
    categoriaId: destino.categoriaId,
    ocultoNasAnalises: false,
  }
}
