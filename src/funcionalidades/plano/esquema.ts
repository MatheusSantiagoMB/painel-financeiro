import { z } from 'zod'
import { dataValida } from '@/dominio/datas'
import { LIMITE_CENTAVOS, lerDinheiro } from '@/dominio/dinheiro'

const mes = z.string().regex(/^20\d{2}-(0[1-9]|1[0-2])$/)
const id = z.string().min(1).max(128)
const positivo = z.int().min(1).max(LIMITE_CENTAVOS)
const carimbos = { criadoEm: z.number(), atualizadoEm: z.number() }

// Os mesmos limites de orcamentoValido(), recorrenciaValida(), metaValida() e
// movimentoDaMetaValido() em firestore.rules.
export const esquemaTeto = z.object({
  id: z.string(),
  mes,
  limiteCentavos: positivo,
  categoriasFora: z.array(z.string()).max(200),
  ...carimbos,
})
export type Teto = z.infer<typeof esquemaTeto>

export const esquemaFixo = z.object({
  id: z.string(),
  tipo: z.enum(['entrada', 'saida']),
  descricao: z.string().min(1).max(140),
  valorCentavos: positivo,
  dia: z.int().min(1).max(31),
  contaId: id,
  categoriaId: id,
  ativa: z.boolean(),
  geradoAte: mes,
  fim: mes.nullable(),
  ...carimbos,
})
export type Fixo = z.infer<typeof esquemaFixo>

export const esquemaMeta = z.object({
  id: z.string(),
  nome: z.string().min(1).max(60),
  alvoCentavos: positivo,
  prazo: mes.nullable(),
  ...carimbos,
})
export type Meta = z.infer<typeof esquemaMeta>

export const esquemaMovimentoDaMeta = z.object({
  id: z.string(),
  valorCentavos: z
    .int()
    .min(-LIMITE_CENTAVOS)
    .max(LIMITE_CENTAVOS)
    .refine((v) => v !== 0),
  data: z.string().refine(dataValida),
  ...carimbos,
})
export type MovimentoDaMeta = z.infer<typeof esquemaMovimentoDaMeta>

const valorDigitado = z.string().transform((texto, contexto) => {
  const valor = lerDinheiro(texto)
  if (valor) return valor
  contexto.addIssue({
    code: 'custom',
    message: valor === 0 ? 'O valor precisa ser maior que zero' : 'Escreva como 25,90',
  })
  return z.NEVER
})

export const formularioTeto = z.object({ limite: valorDigitado, contam: z.array(z.string()) })
export type DadosTeto = z.output<typeof formularioTeto>

export const formularioFixo = z
  .object({
    tipo: z.enum(['entrada', 'saida']),
    descricao: z.string().trim().min(1, 'Dê um nome').max(140, 'Use até 140 letras'),
    valor: valorDigitado,
    dia: z.string().transform(Number).pipe(z.int().min(1).max(31)),
    contaId: z.string().min(1, 'Escolha a conta'),
    categoriaId: z.string().min(1, 'Escolha a categoria'),
    comeca: z.enum(['este', 'proximo']),
    vezes: z
      .string()
      .trim()
      .regex(/^\d{0,3}$/, 'Escreva só o número')
      .transform((texto) => (texto === '' ? null : Number(texto)))
      .refine((n) => n === null || n <= 120, 'Use até 120'),
  })
  .transform(({ valor, comeca, vezes, ...campos }) => ({
    campos: { ...campos, valorCentavos: valor },
    comecaNoProximo: comeca === 'proximo',
    vezes,
  }))
export type FormularioFixo = z.input<typeof formularioFixo>
export type DadosFixo = z.output<typeof formularioFixo>

export const formularioMeta = z
  .object({
    nome: z.string().trim().min(1, 'Dê um nome').max(60, 'Use até 60 letras'),
    alvo: valorDigitado,
    prazo: z.union([z.literal(''), mes], 'Escreva o mês como 2028-09'),
  })
  .transform(({ nome, alvo, prazo }) => ({ nome, alvoCentavos: alvo, prazo: prazo || null }))
export type DadosMeta = z.output<typeof formularioMeta>

export const formularioMovimentoDaMeta = z.object({
  valor: valorDigitado,
  data: z.string().refine((d) => dataValida(d) && d >= '2000-01-01', 'Escolha a data'),
})
export type DadosMovimentoDaMeta = z.output<typeof formularioMovimentoDaMeta>
