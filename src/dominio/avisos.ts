// Regras de docs/dominio.md, seção "Avisos".
import type { ResumoDaFatura } from './cartao'
import { somarDias } from './datas'
import type { ResumoDoDevedor } from './devedores'

export type Aviso =
  | { tipo: 'atrasado'; nome: string; centavos: number }
  | { tipo: 'cobrar'; nome: string; centavos: number }
  | { tipo: 'fatura'; nome: string; centavos: number; vence: string; vencida: boolean }
  | { tipo: 'limite'; nome: string; centavos: number; percentual: number }
  | { tipo: 'vence'; quantos: number; centavos: number }

interface Situacao {
  hoje: string
  mesAtual: string
  cartoes: readonly CartaoDoAviso[]
  devedores: readonly { nome: string; resumo: ResumoDoDevedor }[]
  /** Gastos fixos dos próximos três dias. */
  vencendo: readonly { valorCentavos: number }[]
}

export interface CartaoDoAviso {
  nome: string
  fatura: ResumoDaFatura
  /** Nulo quando a pessoa não informou o limite. */
  limiteCentavos: number | null
  usadoCentavos: number
}

const PERTO_DO_LIMITE = 80

/** No máximo três, do mais urgente ao menos. O teto tem lugar próprio na tela e avisa lá. */
export function montarAvisos({ hoje, mesAtual, cartoes, devedores, vencendo }: Situacao): Aviso[] {
  const avisos: Aviso[] = []
  for (const { nome, fatura } of cartoes) {
    const { faltaCentavos: centavos, vence, situacao } = fatura
    if (centavos === 0 || situacao === 'aberta' || vence > somarDias(hoje, 5)) continue
    avisos.push({ tipo: 'fatura', nome, centavos, vence, vencida: situacao === 'vencida' })
  }
  for (const { nome, resumo } of devedores) {
    if (resumo.atrasadoCentavos > 0) {
      avisos.push({ tipo: 'atrasado', nome, centavos: resumo.atrasadoCentavos })
    }
  }
  for (const { nome, resumo } of devedores) {
    if (resumo.proximo?.mes === mesAtual) {
      avisos.push({ tipo: 'cobrar', nome, centavos: resumo.proximo.faltaCentavos })
    }
  }
  for (const { nome, limiteCentavos, usadoCentavos } of cartoes) {
    if (!limiteCentavos) continue
    const percentual = Math.floor((usadoCentavos * 100) / limiteCentavos)
    if (percentual >= PERTO_DO_LIMITE) {
      const centavos = limiteCentavos - usadoCentavos
      avisos.push({ tipo: 'limite', nome, centavos, percentual })
    }
  }
  if (vencendo.length > 0) {
    avisos.push({
      tipo: 'vence',
      quantos: vencendo.length,
      centavos: vencendo.reduce((soma, f) => soma + f.valorCentavos, 0),
    })
  }
  return avisos.slice(0, 3)
}
