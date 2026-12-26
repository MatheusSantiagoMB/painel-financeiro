import type { ContaComDias } from '@/dominio/cartao'
import type { CategoriaBasica } from '@/dominio/lancamentos'
import type { Cor, Icone } from '@/lib/aparencia'

/** O que esta funcionalidade precisa saber de contas e categorias. Quem busca é a rota. */
export interface ContaOpcao extends ContaComDias {
  nome: string
  arquivada: boolean
}

export interface CategoriaOpcao extends CategoriaBasica {
  icone: Icone
  cor: Cor
  arquivada: boolean
}

/** Arquivada não aparece para uso novo, mas continua no lançamento que já a usa. */
export function disponiveis<T extends { id: string; arquivada: boolean }>(
  itens: readonly T[],
  emUso: string | null | undefined,
): T[] {
  return itens.filter((item) => !item.arquivada || item.id === emUso)
}
