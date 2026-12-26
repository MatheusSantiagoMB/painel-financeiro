// Regras de docs/dominio.md, seção "A pagar".
import type { ResumoDaFatura } from './cartao'
import { mesDaData } from './datas'
import { somarCentavos } from './dinheiro'
import { type FixoBasico, proximosFixos } from './plano'

interface CartaoAPagar {
  /** A que pede atenção agora. */
  fatura: ResumoDaFatura
  /** Da mais antiga à aberta. */
  faturas: readonly ResumoDaFatura[]
}

type FixoAPagar = FixoBasico & { valorCentavos: number; contaId: string }

export interface APagar<C> {
  mes: string
  cartoes: { cartao: C; fatura: ResumoDaFatura; faltaCentavos: number }[]
  fixosCentavos: number
  totalCentavos: number
}

/** Quase três meses: alcança o mês da próxima fatura. */
const DIAS_A_FRENTE = 90

/**
 * O que falta sair da conta até o fim do mês das próximas faturas. O fixo pago no cartão não entra
 * à parte: ele já vem na fatura.
 */
export function contasAPagar<C extends CartaoAPagar>(
  cartoes: readonly C[],
  fixos: readonly FixoAPagar[],
  idsDosCartoes: readonly string[],
  hoje: string,
): APagar<C> {
  const atual = mesDaData(hoje)
  const [proxima = atual] = cartoes.map((c) => c.fatura.mes).sort()
  const mes = [atual, proxima].sort()[1] ?? atual
  const linhas = cartoes.map((cartao) => ({
    cartao,
    fatura:
      cartao.fatura.mes <= mes
        ? cartao.fatura
        : (cartao.faturas.find((f) => f.mes === mes) ?? cartao.fatura),
    faltaCentavos: somarCentavos(
      cartao.faturas.filter((f) => f.mes <= mes).map((f) => f.faltaCentavos),
    ),
  }))
  const daConta = fixos.filter((f) => !idsDosCartoes.includes(f.contaId))
  const fixosCentavos = somarCentavos(
    proximosFixos(daConta, hoje, DIAS_A_FRENTE)
      .filter(({ data }) => mesDaData(data) === mes)
      .map(({ fixo }) => fixo.valorCentavos),
  )
  return {
    mes,
    cartoes: linhas,
    fixosCentavos,
    totalCentavos: somarCentavos([...linhas.map((l) => l.faltaCentavos), fixosCentavos]),
  }
}
