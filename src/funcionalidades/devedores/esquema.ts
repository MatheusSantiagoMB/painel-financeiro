import { z } from 'zod'
import { dataValida } from '@/dominio/datas'
import { LIMITE_CENTAVOS } from '@/dominio/dinheiro'
import { valorDigitado } from '@/lib/campos'

const mes = z.string().regex(/^20\d{2}-(0[1-9]|1[0-2])$/)
const positivo = z.int().min(1).max(LIMITE_CENTAVOS)
const comuns = { id: z.string(), criadoEm: z.number(), atualizadoEm: z.number() }

// Os mesmos limites de devedorValido(), dividaValida() e recebimentoValido() em firestore.rules.
export const esquemaDevedor = z.object({ ...comuns, nome: z.string().min(1).max(60) })

export const esquemaDivida = z.object({
  ...comuns,
  devedorId: z.string().min(1).max(128),
  /** O cartão da compra. As anotadas à mão não têm. */
  contaId: z.string().min(1).max(128).nullable().default(null),
  descricao: z.string().min(1).max(140),
  valorCentavos: positivo,
  primeiroMes: mes,
  vezes: z.int().min(1).max(48),
})
export type Divida = z.infer<typeof esquemaDivida>

export const esquemaRecebimento = z.object({
  ...comuns,
  devedorId: z.string().min(1).max(128),
  valorCentavos: positivo,
  data: z.string().refine(dataValida),
})
export type Recebimento = z.infer<typeof esquemaRecebimento>

export interface Devedor {
  id: string
  nome: string
  dividas: Divida[]
  recebimentos: Recebimento[]
}

export const formularioDevedor = z.object({
  nome: z.string().trim().min(1, 'Dê um nome').max(60, 'Use até 60 letras'),
})
export type DadosDevedor = z.output<typeof formularioDevedor>

export const formularioDivida = z
  .object({
    descricao: z.string().trim().min(1, 'Diga o que foi').max(140, 'Use até 140 letras'),
    valor: valorDigitado,
    /** Vazio quando não foi em nenhum cartão. */
    contaId: z.string().transform((id) => id || null),
    primeiroMes: z.string().pipe(mes),
    vezes: z
      .string()
      .trim()
      .regex(/^\d{1,2}$/, 'Escreva só o número')
      .transform(Number)
      .refine((n) => n >= 1 && n <= 48, 'Use de 1 a 48'),
  })
  .transform(({ valor, ...resto }) => ({ ...resto, valorCentavos: valor }))
export type DadosDivida = z.output<typeof formularioDivida>

export const formularioRecebimento = z
  .object({
    valor: valorDigitado,
    data: z.string().refine((d) => dataValida(d) && d >= '2000-01-01', 'Escolha a data'),
  })
  .transform(({ valor, data }) => ({ valorCentavos: valor, data }))
export type DadosRecebimento = z.output<typeof formularioRecebimento>
