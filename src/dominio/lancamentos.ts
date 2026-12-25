// Regras de docs/dominio.md, seções "Lançamentos" e "Saldo".
import { mesDaData } from './datas'
import { semAcento } from './texto'

export type TipoCategoria = 'entrada' | 'saida'
export type TipoLancamento = TipoCategoria | 'transferencia'

export interface CategoriaBasica {
  id: string
  nome: string
  tipo: TipoCategoria
}

export interface LancamentoBasico {
  id: string
  tipo: TipoLancamento
  valorCentavos: number
  data: string
  descricao: string
  contaId: string
  categoriaId: string | null
  transferenciaId: string | null
  ocultoNasAnalises: boolean
}

export interface Totais {
  entradasCentavos: number
  /** Quanto foi gasto, já sem os estornos. Positivo na situação normal. */
  gastosCentavos: number
  resultadoCentavos: number
}

/**
 * A única função que decide o que é gasto e o que é entrada.
 * Transferência e lançamento oculto não contam; estorno diminui o gasto.
 */
export function calcularTotais(
  lancamentos: readonly LancamentoBasico[],
  categorias: readonly CategoriaBasica[],
): Totais {
  const categoriasDeSaida = idsDeSaida(categorias)
  let entradasCentavos = 0
  let gastosCentavos = 0
  for (const lancamento of lancamentos) {
    if (lancamento.tipo === 'transferencia' || lancamento.ocultoNasAnalises) continue
    if (lancamento.tipo === 'saida' || ehEstorno(lancamento, categoriasDeSaida)) {
      gastosCentavos -= lancamento.valorCentavos
    } else {
      entradasCentavos += lancamento.valorCentavos
    }
  }
  return { entradasCentavos, gastosCentavos, resultadoCentavos: entradasCentavos - gastosCentavos }
}

const idsDeSaida = (categorias: readonly CategoriaBasica[]) =>
  new Set(categorias.filter((c) => c.tipo === 'saida').map((c) => c.id))

function ehEstorno(lancamento: LancamentoBasico, categoriasDeSaida: ReadonlySet<string>) {
  return (
    lancamento.tipo === 'entrada' &&
    lancamento.categoriaId !== null &&
    categoriasDeSaida.has(lancamento.categoriaId)
  )
}

/** O que tem data depois de hoje é previsto: aparece, mas não entra no saldo nem no realizado. */
export function separarPrevistos<T extends { data: string }>(
  lancamentos: readonly T[],
  hoje: string,
) {
  return {
    realizados: lancamentos.filter((l) => l.data <= hoje),
    previstos: lancamentos.filter((l) => l.data > hoje),
  }
}

export interface Filtros {
  conta?: string | undefined
  categoria?: string | undefined
  tipo?: TipoLancamento | undefined
  busca?: string | undefined
}

/**
 * O estorno aparece junto dos gastos, para o total filtrado ser igual ao do mês.
 * A busca olha a descrição e o nome da categoria, sem ligar para acento e maiúscula.
 */
export function filtrarLancamentos<T extends LancamentoBasico>(
  lancamentos: readonly T[],
  filtros: Filtros,
  categorias: readonly CategoriaBasica[],
): T[] {
  const deSaida = idsDeSaida(categorias)
  const nomes = new Map(categorias.map((c) => [c.id, c.nome]))
  const busca = semAcento(filtros.busca ?? '')
  return lancamentos.filter((l) => {
    if (filtros.conta && l.contaId !== filtros.conta) return false
    if (filtros.categoria && l.categoriaId !== filtros.categoria) return false
    if (filtros.tipo && filtros.tipo !== (ehEstorno(l, deSaida) ? 'saida' : l.tipo)) return false
    const nomeDaCategoria = nomes.get(l.categoriaId ?? '') ?? ''
    return !busca || semAcento(`${l.descricao} ${nomeDaCategoria}`).includes(busca)
  })
}

/** Com as duas pontas da transferência à vista, a lista mostra só a de origem. */
export function juntarTransferencias<T extends LancamentoBasico>(lancamentos: readonly T[]): T[] {
  const comOrigem = new Set(
    lancamentos
      .filter((l) => l.transferenciaId && l.valorCentavos < 0)
      .map((l) => l.transferenciaId),
  )
  return lancamentos.filter(
    (l) => !(l.transferenciaId && l.valorCentavos > 0 && comOrigem.has(l.transferenciaId)),
  )
}

/** O lançamento e, se for transferência, a outra ponta. Os dois são sempre tratados juntos. */
export function grupoDoLancamento<T extends LancamentoBasico>(
  lancamento: T,
  todos: readonly T[],
): T[] {
  if (!lancamento.transferenciaId) return [lancamento]
  return todos.filter((l) => l.transferenciaId === lancamento.transferenciaId)
}

/** O que a pessoa preenche. O valor vem sem sinal; o tipo decide o sinal. */
export type DadosLancamento =
  | {
      tipo: TipoCategoria
      valorCentavos: number
      data: string
      descricao: string
      contaId: string
      categoriaId: string
      ocultoNasAnalises: boolean
    }
  | {
      tipo: 'transferencia'
      valorCentavos: number
      data: string
      descricao: string
      contaId: string
      contaDestinoId: string
    }

export interface CamposLancamento extends Omit<LancamentoBasico, 'id'> {
  mes: string
}

/** Campos que só outras fases preenchem. As regras do banco exigem todos. */
export const CAMPOS_DE_OUTRAS_FASES = {
  faturaMes: null,
  parcelamentoId: null,
  parcelaNumero: null,
  parcelaTotal: null,
  recorrenciaId: null,
}

/** Transforma o formulário no que vai para o banco: um documento, ou dois na transferência. */
export function montarLancamentos(
  id: string,
  dados: DadosLancamento,
): { id: string; campos: CamposLancamento }[] {
  if (!Number.isSafeInteger(dados.valorCentavos) || dados.valorCentavos <= 0) {
    throw new RangeError(
      `Valor precisa ser um inteiro positivo em centavos: ${dados.valorCentavos}`,
    )
  }
  const comuns = { data: dados.data, mes: mesDaData(dados.data), descricao: dados.descricao }
  if (dados.tipo === 'transferencia') {
    if (dados.contaId === dados.contaDestinoId) {
      throw new RangeError('A transferência precisa de duas contas diferentes')
    }
    const ponta = {
      ...comuns,
      tipo: dados.tipo,
      categoriaId: null,
      transferenciaId: id,
      ocultoNasAnalises: false,
    }
    return [
      {
        id: `${id}_origem`,
        campos: { ...ponta, contaId: dados.contaId, valorCentavos: -dados.valorCentavos },
      },
      {
        id: `${id}_destino`,
        campos: { ...ponta, contaId: dados.contaDestinoId, valorCentavos: dados.valorCentavos },
      },
    ]
  }
  return [
    {
      id,
      campos: {
        ...comuns,
        tipo: dados.tipo,
        valorCentavos: dados.tipo === 'saida' ? -dados.valorCentavos : dados.valorCentavos,
        contaId: dados.contaId,
        categoriaId: dados.categoriaId,
        transferenciaId: null,
        ocultoNasAnalises: dados.ocultoNasAnalises,
      },
    },
  ]
}
