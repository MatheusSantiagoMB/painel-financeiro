// O que o Início e a tela de Cartões precisam saber de cada cartão.
import {
  diasDoCartao,
  faturaDaCompra,
  faturaEmFoco,
  type ResumoDaFatura,
  resumirFatura,
} from '@/dominio/cartao'
import { somarMesesAoMes } from '@/dominio/datas'
import { parcelasNoMes } from '@/dominio/devedores'
import { somarCentavos } from '@/dominio/dinheiro'
import { useSaldos } from '@/funcionalidades/cadastros/api'
import type { Conta } from '@/funcionalidades/cadastros/esquema'
import { useDevedores } from '@/funcionalidades/devedores/api'
import { useFaturas } from '@/funcionalidades/lancamentos/api'

/** As três que já fecharam, da mais antiga à mais nova, e a aberta. */
const FATURAS = [-3, -2, -1, 0]

const FIM_DOS_TEMPOS = '2099-12-31'

export interface CartaoEmUso {
  conta: Conta
  /** A fatura que pede atenção agora. */
  fatura: ResumoDaFatura
  /** As últimas que fecharam e a aberta, da mais antiga à mais nova. */
  faturas: ResumoDaFatura[]
  /** Outra pessoa também tem compras nela. */
  dividida: boolean
  limiteCentavos: number | null
  /** Tudo que falta pagar, com as parcelas futuras e as compras de quem usa o cartão. */
  usadoCentavos: number
}

export function useCartoes(uid: string, contas: Conta[], hoje: string) {
  const cartoes = contas.flatMap((conta) => {
    const dias = conta.arquivada ? undefined : diasDoCartao(conta)
    return dias ? [{ conta, dias, aberta: faturaDaCompra(hoje, dias) }] : []
  })
  const faturas = useFaturas(
    uid,
    cartoes.flatMap(({ conta, aberta }) =>
      FATURAS.map((n) => ({ contaId: conta.id, faturaMes: somarMesesAoMes(aberta, n) })),
    ),
  )
  const saldos = useSaldos(
    uid,
    cartoes.map((c) => c.conta),
    FIM_DOS_TEMPOS,
  )
  const devedores = useDevedores(uid)
  const dividas = (devedores.data ?? []).flatMap((d) => d.dividas)

  const consultas = [...faturas, saldos, devedores]
  const prontos = consultas.every((c) => c.data !== undefined)
  const dados: CartaoEmUso[] | undefined = prontos
    ? cartoes.map(({ conta, dias, aberta }, i) => {
        const resumos = FATURAS.map((n, j) =>
          resumirFatura(
            faturas[i * FATURAS.length + j]?.data ?? [],
            somarMesesAoMes(aberta, n),
            dias,
            hoje,
          ),
        )
        const fatura = faturaEmFoco(
          resumos.slice(0, -1),
          resumos.at(-1) ?? resumirFatura([], aberta, dias, hoje),
        )
        const doCartao = dividas.filter((d) => d.contaId === conta.id)
        const deOutros = Array.from({ length: 48 }, (_, n) =>
          parcelasNoMes(doCartao, somarMesesAoMes(fatura.mes, n)),
        )
        return {
          conta,
          fatura,
          faturas: resumos,
          dividida: parcelasNoMes(doCartao, fatura.mes) > 0,
          limiteCentavos: conta.limiteCentavos,
          usadoCentavos: Math.max(0, somarCentavos(deOutros) - (saldos.data?.[conta.id] ?? 0)),
        }
      })
    : undefined
  return { dados, falhas: consultas.filter((c) => c.isError) }
}
