import { useMutation, useQueryClient } from '@tanstack/react-query'
import { type DocumentoNovo, type LinhaEscolhida, montarImportacao } from '@/dominio/importacao'
import { criar, gravar } from '@/lib/firebase'

/** Uma transação aceita 500 gravações. */
const POR_VEZ = 400

/**
 * Grava em partes, sem separar as parcelas de uma compra. Se cair no meio, repetir continua de
 * onde parou: o que já entrou nunca é mudado.
 */
export function useImportar(uid: string, contaId: string, faturaMes: string | null) {
  const cliente = useQueryClient()
  return useMutation({
    mutationFn: async (linhas: LinhaEscolhida[]) => {
      const partes: DocumentoNovo[][] = [[]]
      for (const linha of linhas) {
        const documentos = montarImportacao(linha, contaId, faturaMes)
        if ((partes.at(-1)?.length ?? 0) + documentos.length > POR_VEZ) partes.push([])
        partes.at(-1)?.push(...documentos)
      }
      for (const parte of partes) {
        await gravar((t) =>
          criar(
            t,
            uid,
            parte.map(({ colecao, id, campos }) => ({
              nome: colecao,
              id,
              campos,
              seExistir: 'manter' as const,
            })),
          ),
        )
      }
      return linhas.length
    },
    onSettled: () => {
      for (const chave of ['lancamentos', 'saldos', 'devedores']) {
        cliente.invalidateQueries({ queryKey: [chave, uid] })
      }
    },
  })
}
