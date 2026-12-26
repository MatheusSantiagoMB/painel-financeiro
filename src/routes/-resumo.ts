// O que o Início e as despesas fixas precisam saber do mês.
import { diasDoCartao, type ResumoDaFatura, resumirFatura } from '@/dominio/cartao'
import { mesDaData, somarMesesAoMes } from '@/dominio/datas'
import { separarFatura } from '@/dominio/devedores'
import { somarCentavos } from '@/dominio/dinheiro'
import {
  acharReserva,
  guardadoDoSalario,
  mesDoInicio,
  ondeMaisGasto,
  resumirMes,
} from '@/dominio/resumoDoMes'
import { useCategorias, useContas } from '@/funcionalidades/cadastros/api'
import type { Conta } from '@/funcionalidades/cadastros/esquema'
import { useDevedores } from '@/funcionalidades/devedores/api'
import type { Divida } from '@/funcionalidades/devedores/esquema'
import { useFaturas, useLancamentosDoMes } from '@/funcionalidades/lancamentos/api'
import { useFixos, useMetas, useMovimentos } from '@/funcionalidades/plano/api'

/** Um cartão no mês: quanto o banco cobra e quanto disso é meu. */
export interface CartaoNoMes extends ReturnType<typeof separarFatura<Divida>> {
  conta: Conta
  fatura: ResumoDaFatura
}

/** Sem mês escolhido, abre no atual ou, se nenhuma fatura vence nele, no seguinte. */
export function useResumoDoMes(uid: string, escolhido: string | undefined, hoje: string) {
  const contas = useContas(uid).data ?? []
  const categorias = useCategorias(uid).data ?? []
  const cartoes = contas.flatMap((conta) => {
    // O arquivado também: as parcelas que faltam ainda vão ser cobradas.
    const dias = diasDoCartao(conta)
    return dias ? [{ conta, dias }] : []
  })
  const atual = mesDaData(hoje)
  const proximo = somarMesesAoMes(atual, 1)
  const meses = [...new Set([atual, proximo, escolhido ?? atual])]
  const pares = cartoes.flatMap(({ conta }) =>
    meses.map((faturaMes) => ({ contaId: conta.id, faturaMes })),
  )
  const faturas = useFaturas(uid, pares)
  const devedores = useDevedores(uid)

  const lidas = devedores.data !== undefined && faturas.every((f) => f.data !== undefined)
  const daFatura = (contaId: string, mes: string) =>
    faturas[pares.findIndex((p) => p.contaId === contaId && p.faturaMes === mes)]?.data ?? []
  const cartoesEm = (mes: string): CartaoNoMes[] =>
    cartoes.map(({ conta, dias }) => {
      const fatura = resumirFatura(daFatura(conta.id, mes), mes, dias, hoje)
      return {
        conta,
        fatura,
        ...separarFatura(fatura.totalCentavos, devedores.data ?? [], conta.id, mes),
      }
    })
  const totalEm = (mes: string) => somarCentavos(cartoesEm(mes).map((c) => c.totalCentavos))
  const mes =
    escolhido ??
    (lidas
      ? mesDoInicio(atual, { nestaCentavos: totalEm(atual), naProximaCentavos: totalEm(proximo) })
      : undefined)

  const doMes = useLancamentosDoMes(uid, mes ?? atual)
  const fixos = useFixos(uid)
  const metas = useMetas(uid)
  const reserva = acharReserva(metas.data ?? [])
  const movimentos = useMovimentos(uid, reserva?.id)
  const semReserva = metas.data !== undefined && !reserva

  const pronto =
    mes && lidas && doMes.data && fixos.data && metas.data && (movimentos.data || semReserva)
  const entrada = pronto && {
    mes,
    mesAtual: atual,
    contas,
    categorias,
    fixos: fixos.data,
    doMes: doMes.data,
    dasFaturas: cartoes.flatMap(({ conta }) => daFatura(conta.id, mes)),
    guardadoCentavos: guardadoDoSalario(movimentos.data?.movimentos ?? [], mes),
  }
  const dados =
    pronto && entrada
      ? {
          mes,
          cartoes: cartoesEm(mes).filter((c) => !c.conta.arquivada || c.totalCentavos !== 0),
          resumo: resumirMes(entrada),
          gastos: ondeMaisGasto(entrada),
          categorias,
          devedores: devedores.data ?? [],
          fixos: fixos.data,
          reserva: reserva && {
            meta: reserva,
            guardadoCentavos: movimentos.data?.guardadoCentavos ?? 0,
          },
        }
      : undefined
  const consultas = [...faturas, devedores, doMes, fixos, metas, movimentos]
  return { dados, falhas: consultas.filter((c) => c.isError) }
}
