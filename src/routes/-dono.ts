import { comoDividas } from '@/dominio/devedores'
import { useDevedores, usePassarCompra } from '@/funcionalidades/devedores/api'
import type { DonoDaCompra } from '@/funcionalidades/lancamentos/componentes/FolhaLancamento'

/** Liga o lançamento a quem mais usa o cartão: a compra de outra pessoa vira valor a receber. */
export function useDono(uid: string): DonoDaCompra {
  const devedores = useDevedores(uid)
  const passar = usePassarCompra(uid)
  return {
    pessoas: (devedores.data ?? []).map(({ id, nome }) => ({ id, nome })),
    aoPassar: ({ compras, contaId, nova, pessoa }) =>
      passar.mutateAsync({
        lancamentos: nova ? [] : compras.map((c) => c.id),
        dividas: comoDividas(compras, contaId),
        pessoa,
      }),
  }
}
