import { z } from 'zod'
import { dataValida } from '@/dominio/datas'
import { LIMITE_CENTAVOS, lerDinheiro } from '@/dominio/dinheiro'
import type { Cor, Icone } from '@/lib/aparencia'

const id = z.string().min(1).max(128)
const centavos = z.int().min(-LIMITE_CENTAVOS).max(LIMITE_CENTAVOS)
const data = z.string().refine(dataValida, 'Escolha uma data')
const mes = z.string().regex(/^20\d{2}-(0[1-9]|1[0-2])$/)
const partes = z.record(z.string(), centavos)
const carimbos = { criadoEm: z.number(), atualizadoEm: z.number() }

export const CARTOES = [
  { valor: 'c6', nome: 'C6' },
  { valor: 'santander', nome: 'Santander' },
  { valor: 'outro', nome: 'Outro cartão' },
] as const
export type Cartao = (typeof CARTOES)[number]['valor']
export const nomeDoCartao = (cartao: Cartao) => CARTOES.find((c) => c.valor === cartao)?.nome ?? ''

// Os mesmos limites das funções de `casas/casa` em firestore.rules.
export const esquemaPessoa = z.object({
  id: z.string(),
  pessoaId: id,
  nome: z.string().min(1).max(60),
  email: z.string(),
  lanca: z.boolean(),
  administra: z.boolean(),
  ativa: z.boolean(),
  ...carimbos,
})
export type Pessoa = z.infer<typeof esquemaPessoa>

export const esquemaFatura = z
  .object({
    id: z.string(),
    cartao: z.enum(['c6', 'santander', 'outro']),
    mes,
    vencimento: data,
    totalInformadoCentavos: centavos.nullable(),
    quemPagaId: id,
    situacao: z.enum(['aberta', 'fechada']),
    partes: partes.nullable(),
    recebidos: partes,
    ...carimbos,
  })
  .refine((f) => f.situacao === 'aberta' || f.partes !== null, 'concluída sem as partes')
export type Fatura = z.infer<typeof esquemaFatura>

const camposDoItem = z.object({
  data,
  descricao: z.string().min(1).max(140),
  valorCentavos: centavos.refine((v) => v !== 0),
  parcelaNumero: z.int().min(1).max(99).nullable(),
  parcelaTotal: z.int().max(99).nullable(),
  finalCartao: z.string().max(4).nullable(),
})
/** O que saiu do arquivo passa por aqui antes de ir para o banco. */
export const esquemaItensDoArquivo = z.array(camposDoItem).max(400)
export type CamposDoItem = z.infer<typeof camposDoItem>

export const esquemaItem = camposDoItem.extend({
  id: z.string(),
  divisao: z.array(id).min(1).nullable(),
  sugerida: z.boolean(),
  ordem: z.int().min(0),
  ...carimbos,
})
export type Item = z.infer<typeof esquemaItem>

export const esquemaMovimento = z.object({
  id: z.string(),
  valorCentavos: centavos,
  data,
  descricao: z.string().min(1).max(140),
  pessoaId: id,
  ...carimbos,
})
export type Movimento = z.infer<typeof esquemaMovimento>

/** Fixas, porque cada pessoa tem as suas no painel. O id é o mesmo das que já vêm prontas lá. */
export const CATEGORIAS_DA_CASA: readonly { id: string; nome: string; icone: Icone; cor: Cor }[] = [
  { id: 'contas-da-casa', nome: 'Água, luz e internet', icone: 'recibo', cor: 'ocre' },
  { id: 'mercado', nome: 'Mercado', icone: 'carrinho', cor: 'verde' },
  { id: 'moradia', nome: 'Moradia', icone: 'casa', cor: 'azul' },
  { id: 'saude', nome: 'Saúde', icone: 'coracao', cor: 'rosa' },
  { id: 'transporte', nome: 'Transporte', icone: 'onibus', cor: 'petroleo' },
  { id: 'lazer', nome: 'Lazer', icone: 'lazer', cor: 'roxo' },
  { id: 'outros-gastos', nome: 'Outros gastos', icone: 'etiqueta', cor: 'cinza' },
]

// Os mesmos limites de despesaDaCasaValida() em firestore.rules.
export const esquemaDespesa = z.object({
  id: z.string(),
  nome: z.string().min(1).max(140),
  valorCentavos: centavos.positive(),
  data,
  categoria: z.string().min(1).max(40),
  /** Quem paga. Com mais de uma pessoa, em partes iguais. */
  divisao: z.array(id).min(1).max(20),
  lancadoPorId: id,
  ...carimbos,
})
export type Despesa = z.infer<typeof esquemaDespesa>

export const esquemaDestino = z.object({
  id: z.string(),
  contaId: id,
  categoriaId: id,
  ...carimbos,
})
export type Destino = z.infer<typeof esquemaDestino>

/** O que a casa precisa conferir no lançamento que ela mesma criou no painel da pessoa. */
export const esquemaLancado = z.object({ id: z.string(), valorCentavos: centavos, data })
export type Lancado = z.infer<typeof esquemaLancado>

export const formularioPessoa = z.object({
  nome: z.string().trim().min(1, 'Escreva o nome').max(60, 'Use até 60 letras'),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .max(200)
    .regex(/^[^@\s/]+@[^@\s/]+\.[^@\s/]+$/, 'Escreva o e-mail completo'),
  lanca: z.boolean(),
})
export type DadosPessoa = z.output<typeof formularioPessoa>

const valorPositivo = z.string().transform((texto, contexto) => {
  const valor = lerDinheiro(texto)
  if (valor === null || valor === 0) {
    contexto.addIssue({
      code: 'custom',
      message: valor === 0 ? 'O valor precisa ser maior que zero' : 'Escreva como 25,90',
    })
    return z.NEVER
  }
  return valor
})

export const formularioDespesa = z
  .object({
    nome: z.string().trim().min(1, 'Diga o que é').max(140, 'Use até 140 letras'),
    valor: valorPositivo,
    data: data.refine((d) => d >= '2000-01-01', 'Use uma data a partir de 2000'),
    categoria: z.string().min(1, 'Escolha a categoria'),
  })
  .transform(({ valor, ...resto }) => ({ ...resto, valorCentavos: valor }))
export type DadosDespesa = z.output<typeof formularioDespesa>

export const formularioItem = z
  .object({
    descricao: z
      .string()
      .trim()
      .min(1, 'Escreva a loja ou o motivo')
      .max(140, 'Use até 140 letras'),
    valor: valorPositivo,
    data,
    parcela: z.string().trim(),
    credito: z.boolean(),
  })
  .transform(({ parcela, credito, valor, ...resto }, contexto) => {
    const partesDaParcela = /^(\d{1,2})\s*\/\s*(\d{1,2})$/.exec(parcela)
    const numero = Number(partesDaParcela?.[1])
    const total = Number(partesDaParcela?.[2])
    if (parcela !== '' && !(numero >= 1 && total >= 2 && numero <= total)) {
      contexto.addIssue({ code: 'custom', path: ['parcela'], message: 'Escreva como 2/10' })
      return z.NEVER
    }
    return {
      ...resto,
      valorCentavos: credito ? -valor : valor,
      parcelaNumero: parcela === '' ? null : numero,
      parcelaTotal: parcela === '' ? null : total,
    }
  })
export type DadosItem = z.output<typeof formularioItem>

export const formularioFatura = z.object({
  cartao: z.enum(['c6', 'santander', 'outro']),
  vencimento: data.refine((d) => d >= '2000-01-01', 'Use uma data a partir de 2000'),
  total: z.string().transform((texto, contexto) => {
    if (texto.trim() === '') return null
    const valor = lerDinheiro(texto)
    if (valor === null) {
      contexto.addIssue({ code: 'custom', message: 'Escreva como 1.234,56' })
      return z.NEVER
    }
    return valor
  }),
  quemPagaId: z.string().min(1, 'Escolha a pessoa'),
})
export type DadosFatura = z.output<typeof formularioFatura>

export const formularioMovimento = z.object({
  valor: valorPositivo,
  data,
  descricao: z.string().trim().max(140, 'Use até 140 letras'),
  pessoaId: z.string().min(1, 'Escolha a pessoa'),
})
export type DadosMovimento = z.output<typeof formularioMovimento>

export const formularioDestino = z.object({
  contaId: z.string().min(1, 'Escolha a conta'),
  categoriaId: z.string().min(1, 'Escolha a categoria'),
})
export type DadosDestino = z.output<typeof formularioDestino>
