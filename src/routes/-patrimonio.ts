import { calcularPatrimonio } from '@/dominio/analise'
import { mesDaData } from '@/dominio/datas'
import { useSaldos } from '@/funcionalidades/cadastros/api'
import type { Conta } from '@/funcionalidades/cadastros/esquema'
import { useGuardados, useTirarFoto } from '@/funcionalidades/patrimonio/api'

/** Soma contas, cartões e o que está guardado, e tira a foto do mês. */
export function usePatrimonio(uid: string, contas: Conta[], hoje: string) {
  const saldos = useSaldos(uid, contas, hoje)
  const guardados = useGuardados(uid)
  const patrimonio =
    saldos.data && guardados.data
      ? calcularPatrimonio(
          contas
            .filter((c) => !c.arquivada)
            .map((c) => ({ cartao: c.tipo === 'cartao', saldoCentavos: saldos.data[c.id] ?? 0 })),
          guardados.data,
        )
      : null
  // Durante a releitura o valor é o antigo: gravá-lo faria duas fotos seguidas.
  const atualizado = !saldos.isFetching && !guardados.isFetching
  useTirarFoto(uid, mesDaData(hoje), atualizado && patrimonio ? patrimonio.totalCentavos : null)
  return { patrimonio, saldos, guardados }
}
