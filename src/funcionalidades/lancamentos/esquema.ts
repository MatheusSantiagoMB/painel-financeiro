import { z } from 'zod'
import { LIMITE_DE_PARCELAS } from '@/dominio/cartao'
import { dataValida, somarMeses } from '@/dominio/datas'
import { LIMITE_CENTAVOS, lerDinheiro } from '@/dominio/dinheiro'
import type { DadosLancamento } from '@/dominio/lancamentos'

const idOuNulo = z.string().min(1).max(128).nullable()
const mes = z.string().regex(/^20\d{2}-(0[1-9]|1[0-2])$/)

// Os mesmos limites de lancamentoValido() em firestore.rules.
export const esquemaLancamento = z
  .object({
    id: z.string(),
    tipo: z.enum(['entrada', 'saida', 'transferencia']),
    valorCentavos: z.int().min(-LIMITE_CENTAVOS).max(LIMITE_CENTAVOS),
    data: z.string().refine(dataValida),
    mes,
    descricao: z.string().min(1).max(140),
    contaId: z.string().min(1).max(128),
    categoriaId: idOuNulo,
    faturaMes: mes.nullable(),
    parcelamentoId: idOuNulo,
    parcelaNumero: z.int().min(1).max(48).nullable(),
    parcelaTotal: z.int().max(48).nullable(),
    recorrenciaId: idOuNulo,
    transferenciaId: idOuNulo,
    origem: z.enum(['manual', 'importacao', 'recorrencia', 'casa']),
    ocultoNasAnalises: z.boolean(),
    criadoEm: z.number(),
    atualizadoEm: z.number(),
  })
  .refine((l) => l.data.startsWith(l.mes), 'mês diferente da data')
  .refine((l) => {
    if (l.tipo === 'transferencia') return l.valorCentavos !== 0 && l.transferenciaId !== null
    return (
      l.transferenciaId === null &&
      (l.tipo === 'entrada' ? l.valorCentavos > 0 : l.valorCentavos < 0)
    )
  }, 'sinal diferente do tipo')
export type Lancamento = z.infer<typeof esquemaLancamento>

export const esquemaFiltros = z.object({
  mes: mes.optional().catch(undefined),
  conta: z.string().optional().catch(undefined),
  categoria: z.string().optional().catch(undefined),
  tipo: z.enum(['entrada', 'saida', 'transferencia']).optional().catch(undefined),
  busca: z.string().optional().catch(undefined),
})
export type FiltrosDaUrl = z.infer<typeof esquemaFiltros>

export interface CamposFormulario {
  tipo: 'entrada' | 'saida' | 'transferencia'
  valor: string
  descricao: string
  data: string
  contaId: string
  contaDestinoId: string
  categoriaId: string
  oculto: boolean
  /** Em quantas vezes. Só vale para gasto novo no cartão. */
  vezes: string
}

export interface Formulario {
  dados: DadosLancamento
  vezes: number
}

/**
 * Descrição em branco usa o nome da categoria, para lançar rápido. A parcela pode estar mais
 * longe que um ano.
 */
export function criarFormulario(
  hoje: string,
  nomeDaCategoria: (id: string) => string | undefined,
  { ehParcela = false } = {},
) {
  const limite = somarMeses(hoje, ehParcela ? 12 * 5 : 12)
  return z
    .object({
      tipo: z.enum(['entrada', 'saida', 'transferencia']),
      valor: z.string(),
      descricao: z.string().trim().max(140, 'Use até 140 letras'),
      data: z.string().refine((d) => dataValida(d) && d >= '2000-01-01' && d <= limite, {
        message: 'Use uma data de 2000 até um ano à frente',
      }),
      contaId: z.string().min(1, 'Escolha a conta'),
      contaDestinoId: z.string(),
      categoriaId: z.string(),
      oculto: z.boolean(),
      vezes: z
        .string()
        .trim()
        .regex(/^\d{1,2}$/, 'Escreva só o número')
        .transform(Number)
        .refine((n) => n >= 1 && n <= LIMITE_DE_PARCELAS, `Use de 1 a ${LIMITE_DE_PARCELAS}`),
    })
    .transform((campos, contexto): Formulario => {
      const erro = (campo: keyof CamposFormulario, message: string) =>
        contexto.addIssue({ code: 'custom', path: [campo], message })
      const { tipo, data, contaId, contaDestinoId, categoriaId, descricao } = campos

      const valorCentavos = lerDinheiro(campos.valor)
      if (valorCentavos === null) erro('valor', 'Escreva como 25,90')
      else if (valorCentavos === 0) erro('valor', 'O valor precisa ser maior que zero')

      if (tipo === 'transferencia') {
        if (!contaDestinoId) erro('contaDestinoId', 'Escolha a conta que recebe')
        else if (contaDestinoId === contaId) erro('contaDestinoId', 'Escolha uma conta diferente')
        return {
          vezes: 1,
          dados: {
            tipo,
            data,
            contaId,
            contaDestinoId,
            valorCentavos: valorCentavos ?? 0,
            descricao: descricao || 'Transferência',
          },
        }
      }
      const categoria = nomeDaCategoria(categoriaId)
      if (!categoria) erro('categoriaId', 'Escolha a categoria')
      return {
        vezes: tipo === 'saida' ? campos.vezes : 1,
        dados: {
          tipo,
          data,
          contaId,
          categoriaId,
          valorCentavos: valorCentavos ?? 0,
          descricao: descricao || (categoria ?? ''),
          ocultoNasAnalises: campos.oculto,
        },
      }
    })
}
