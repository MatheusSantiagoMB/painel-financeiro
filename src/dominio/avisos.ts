// Regras de docs/dominio.md, seção "Avisos".
import type { ResumoDoDevedor } from './devedores'

export type Aviso =
  | { tipo: 'atrasado'; nome: string; centavos: number }
  | { tipo: 'cobrar'; nome: string; centavos: number }
  | { tipo: 'vence'; quantos: number; centavos: number }

interface Situacao {
  mesAtual: string
  devedores: readonly { nome: string; resumo: ResumoDoDevedor }[]
  /** Gastos fixos dos próximos três dias. */
  vencendo: readonly { valorCentavos: number }[]
}

/** No máximo três, do mais urgente ao menos. O teto tem lugar próprio na tela e avisa lá. */
export function montarAvisos({ mesAtual, devedores, vencendo }: Situacao): Aviso[] {
  const avisos: Aviso[] = []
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
  if (vencendo.length > 0) {
    avisos.push({
      tipo: 'vence',
      quantos: vencendo.length,
      centavos: vencendo.reduce((soma, f) => soma + f.valorCentavos, 0),
    })
  }
  return avisos.slice(0, 3)
}
