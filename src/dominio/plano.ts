// Regras de docs/dominio.md, seções "Teto de gastos variáveis", "Gastos e entradas fixos" e "Metas".
import { dataNoMes, mesDaData, somarDias, somarMesesAoMes, ultimoDiaDoMes } from './datas'
import {
  type CategoriaBasica,
  calcularTotais,
  type LancamentoBasico,
  type TipoCategoria,
} from './lancamentos'

export interface LancamentoDoTeto extends LancamentoBasico {
  origem: string
  parcelamentoId: string | null
}

/**
 * O que gasta o teto: tudo que não é fixo, nem parte da fatura da casa, nem parcela, nem de uma
 * categoria que a pessoa deixou de fora. Categoria nova conta, para nada escapar em silêncio.
 */
export function gastosVariaveis(
  lancamentos: readonly LancamentoDoTeto[],
  categorias: readonly CategoriaBasica[],
  categoriasFora: readonly string[],
): number {
  const variaveis = lancamentos.filter(
    (l) =>
      l.origem !== 'recorrencia' &&
      l.origem !== 'casa' &&
      l.parcelamentoId === null &&
      !categoriasFora.includes(l.categoriaId ?? ''),
  )
  return calcularTotais(variaveis, categorias).gastosCentavos
}

export interface SituacaoDoTeto {
  /** Negativo quando passou do teto. */
  restaCentavos: number
  /** Quanto cabe por semana até o fim do mês, já descontado o que passou nas anteriores. */
  porSemanaCentavos: number
  /** Inteiro, de 0 para cima. Passa de 100 quando estoura. */
  percentual: number
  aviso: 'perto' | 'acabou' | 'passou' | null
}

export function situacaoDoTeto(
  limiteCentavos: number,
  gastoCentavos: number,
  hoje: string,
): SituacaoDoTeto {
  const restaCentavos = limiteCentavos - gastoCentavos
  const dias = ultimoDiaDoMes(mesDaData(hoje)) - Number(hoje.slice(8)) + 1
  const porSemana = dias <= 7 ? restaCentavos : Math.floor((restaCentavos * 7) / dias)
  let aviso: SituacaoDoTeto['aviso'] = null
  if (restaCentavos < 0) aviso = 'passou'
  else if (restaCentavos === 0) aviso = 'acabou'
  else if (gastoCentavos * 100 >= limiteCentavos * 80) aviso = 'perto'
  return {
    restaCentavos,
    porSemanaCentavos: Math.max(0, porSemana),
    percentual: Math.max(0, Math.floor((gastoCentavos * 100) / limiteCentavos)),
    aviso,
  }
}

/** Quanto do mês já passou, contando hoje: inteiro de 0 a 100. */
export const mesPassado = (hoje: string) =>
  Math.round((Number(hoje.slice(8)) * 100) / ultimoDiaDoMes(mesDaData(hoje)))

export interface FixoBasico {
  tipo: TipoCategoria
  /** Sem sinal. O tipo diz se entra ou sai. */
  valorCentavos: number
  dia: number
  ativa: boolean
  /** Último mês já tratado. O próximo lançamento é do mês seguinte. */
  geradoAte: string
  /** Último mês em que acontece, ou nulo se não tem fim. */
  fim: string | null
}

export const terminou = (fixo: FixoBasico) => fixo.fim !== null && fixo.fim <= fixo.geradoAte

/** As datas que já chegaram e ainda não viraram lançamento, da mais antiga para a mais nova. */
export function datasDevidas(fixo: FixoBasico, hoje: string): string[] {
  if (!fixo.ativa) return []
  const datas: string[] = []
  const ultimo = mesDaData(hoje)
  let mes = somarMesesAoMes(fixo.geradoAte, 1)
  while (mes <= ultimo && (fixo.fim === null || mes <= fixo.fim)) {
    const data = dataNoMes(mes, fixo.dia)
    if (data <= hoje) datas.push(data)
    mes = somarMesesAoMes(mes, 1)
  }
  return datas
}

function maisNovo(a: string, b: string): string {
  if (a < b) return b
  return a
}

/** O último mês que não será mais lançado, para recomeçar sem lançar o que já passou. */
function geradoAteParaRecomecar(geradoAte: string, dia: number, hoje: string): string {
  const mes = mesDaData(hoje)
  const passou = dataNoMes(mes, dia) < hoje
  const pulado = passou ? mes : somarMesesAoMes(mes, -1)
  return maisNovo(pulado, geradoAte)
}

export type Programacao = Pick<FixoBasico, 'geradoAte' | 'fim'>

/** Fixo novo: começa neste mês ou no próximo. `vezes` nulo repete sem fim. */
export function programarNovo(
  hoje: string,
  comecaNoProximo: boolean,
  vezes: number | null,
): Programacao {
  const geradoAte = somarMesesAoMes(mesDaData(hoje), comecaNoProximo ? 0 : -1)
  return { geradoAte, fim: vezes === null ? null : somarMesesAoMes(geradoAte, vezes) }
}

/**
 * Edição: só muda o que vem pela frente. Um fixo que já terminou recomeça de agora, sem lançar os
 * meses parados. `vistoAte` é o `geradoAte` que a pessoa via ao digitar quantas vezes faltam.
 */
export function reprogramar(
  atual: FixoBasico,
  mudanca: { dia: number; vezes: number | null; vistoAte: string },
  hoje: string,
): Programacao {
  const { dia, vezes, vistoAte } = mudanca
  if (vezes === 0) return { geradoAte: atual.geradoAte, fim: atual.geradoAte }
  const recomeca = terminou(atual) && vistoAte === atual.geradoAte
  const geradoAte = recomeca ? geradoAteParaRecomecar(atual.geradoAte, dia, hoje) : atual.geradoAte
  if (vezes === null) return { geradoAte, fim: null }
  const fim = somarMesesAoMes(recomeca ? geradoAte : vistoAte, vezes)
  return { geradoAte, fim: maisNovo(fim, geradoAte) }
}

/** Ao reativar, o que venceu na pausa não é lançado, e o fim anda junto: faltam as mesmas vezes. */
export function reativar(fixo: FixoBasico, hoje: string): Programacao {
  const geradoAte = geradoAteParaRecomecar(fixo.geradoAte, fixo.dia, hoje)
  const pulados = mesesEntre(fixo.geradoAte, geradoAte)
  return { geradoAte, fim: fixo.fim === null ? null : somarMesesAoMes(fixo.fim, pulados) }
}

export const idDoFixoNoMes = (fixoId: string, mes: string) => `rec_${fixoId}_${mes}`

/** Quantos meses de `de` até `ate`. Negativo se `ate` vem antes. */
export function mesesEntre(de: string, ate: string): number {
  const total = (mes: string) => Number(mes.slice(0, 4)) * 12 + Number(mes.slice(5))
  return total(ate) - total(de)
}

/** Um mês comum: o que entra, o que sai fixo e o que sobra depois de separar o teto. */
export function resumoDosFixos(
  fixos: readonly FixoBasico[],
  mes: string,
  tetoCentavos: number,
): {
  entradasCentavos: number
  gastosCentavos: number
  sobraCentavos: number
  /** Quanto do que entra já sai fixo. Nulo sem nenhuma entrada. */
  percentual: number | null
} {
  let entradasCentavos = 0
  let gastosCentavos = 0
  for (const fixo of fixos) {
    if (!fixo.ativa || (fixo.fim !== null && fixo.fim < mes)) continue
    if (fixo.tipo === 'entrada') entradasCentavos += fixo.valorCentavos
    else gastosCentavos += fixo.valorCentavos
  }
  return {
    entradasCentavos,
    gastosCentavos,
    sobraCentavos: entradasCentavos - gastosCentavos - tetoCentavos,
    percentual: entradasCentavos > 0 ? Math.floor((gastosCentavos * 100) / entradasCentavos) : null,
  }
}

export interface AndamentoDaMeta {
  faltaCentavos: number
  /** Inteiro, de 0 a 100. Só chega a 100 com a meta completa. */
  percentual: number
  /** Nulo sem prazo, com a meta completa ou com o prazo vencido. */
  porMesCentavos: number | null
  situacao: 'andando' | 'completa' | 'vencida'
}

export function andamentoDaMeta(
  meta: { alvoCentavos: number; prazo: string | null },
  guardadoCentavos: number,
  mesAtual: string,
): AndamentoDaMeta {
  const faltaCentavos = Math.max(0, meta.alvoCentavos - guardadoCentavos)
  const percentual = Math.min(
    100,
    Math.max(0, Math.floor((guardadoCentavos * 100) / meta.alvoCentavos)),
  )
  if (faltaCentavos === 0) {
    return { faltaCentavos, percentual, porMesCentavos: null, situacao: 'completa' }
  }
  if (meta.prazo !== null && meta.prazo < mesAtual) {
    return { faltaCentavos, percentual, porMesCentavos: null, situacao: 'vencida' }
  }
  const meses = meta.prazo === null ? null : Math.max(1, mesesEntre(mesAtual, meta.prazo))
  return {
    faltaCentavos,
    percentual,
    porMesCentavos: meses === null ? null : Math.ceil(faltaCentavos / meses),
    situacao: 'andando',
  }
}

/** Gastos fixos que vencem de amanhã até `dias` à frente, do mais próximo ao mais distante. */
export function proximosFixos<T extends FixoBasico>(
  fixos: readonly T[],
  hoje: string,
  dias: number,
): { fixo: T; data: string }[] {
  const limite = somarDias(hoje, dias)
  return fixos
    .filter((f) => f.ativa && f.tipo === 'saida' && !terminou(f))
    .flatMap((fixo) =>
      [1, 2]
        .map((i) => somarMesesAoMes(fixo.geradoAte, i))
        .filter((mes) => fixo.fim === null || mes <= fixo.fim)
        .map((mes) => ({ fixo, data: dataNoMes(mes, fixo.dia) })),
    )
    .filter(({ data }) => data > hoje && data <= limite)
    .sort((a, b) => a.data.localeCompare(b.data))
}
