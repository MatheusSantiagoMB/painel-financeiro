import { z } from 'zod'
import { LIMITE_CENTAVOS, lerDinheiro } from '@/dominio/dinheiro'
import { CORES, ICONES } from '@/lib/aparencia'

const nome = z.string().trim().min(1, 'Dê um nome').max(60, 'Use até 60 letras')
const centavos = z.int().min(-LIMITE_CENTAVOS).max(LIMITE_CENTAVOS)
const dia = z.int().min(1).max(31).nullable()
const carimbos = { criadoEm: z.number(), atualizadoEm: z.number() }

// Os mesmos limites de contaValida() e categoriaValida() em firestore.rules.
export const esquemaConta = z.object({
  id: z.string(),
  nome,
  tipo: z.enum(['corrente', 'poupanca', 'dinheiro', 'cartao', 'investimento']),
  moeda: z.literal('BRL'),
  saldoInicialCentavos: centavos,
  limiteCentavos: centavos.min(0).nullable(),
  diaFechamento: dia,
  diaVencimento: dia,
  arquivada: z.boolean(),
  ...carimbos,
})
export type Conta = z.infer<typeof esquemaConta>

export const esquemaCategoria = z.object({
  id: z.string(),
  nome,
  tipo: z.enum(['entrada', 'saida']),
  // Um ícone ou cor que saiu da lista não pode impedir a leitura da categoria.
  icone: z.enum(ICONES).catch('etiqueta'),
  cor: z.enum(CORES).catch('cinza'),
  arquivada: z.boolean(),
  ...carimbos,
})
export type Categoria = z.infer<typeof esquemaCategoria>

/** Dinheiro que existe agora. Cartão é dívida: não soma no saldo. */
export const TIPOS_DE_CONTA = [
  { valor: 'corrente', nome: 'Conta corrente' },
  { valor: 'poupanca', nome: 'Poupança' },
  { valor: 'dinheiro', nome: 'Dinheiro vivo' },
] as const

export const formularioConta = z
  .object({
    nome,
    tipo: z.enum(['corrente', 'poupanca', 'dinheiro', 'cartao']),
    saldo: z.string(),
    negativo: z.boolean(),
    limite: z.string(),
    fechamento: z.string(),
    vencimento: z.string(),
  })
  .transform(({ nome, tipo, saldo, negativo, limite, fechamento, vencimento }, contexto) => {
    const erro = (path: string, message: string) =>
      contexto.addIssue({ code: 'custom', path: [path], message })
    // Campo vazio é zero: quem começa agora não precisa saber o saldo.
    const lerCampo = (campo: string, texto: string) => {
      const valor = texto.trim() === '' ? 0 : lerDinheiro(texto)
      if (valor === null) erro(campo, 'Escreva como 1.234,56')
      return valor ?? 0
    }
    if (tipo === 'cartao') {
      const lerDia = (campo: string, texto: string) => {
        const numero = /^\d{1,2}$/.test(texto.trim()) ? Number(texto) : 0
        if (numero < 1 || numero > 31) erro(campo, 'Um dia de 1 a 31')
        return numero
      }
      return {
        nome,
        tipo,
        limiteCentavos: lerCampo('limite', limite) || null,
        diaFechamento: lerDia('fechamento', fechamento),
        diaVencimento: lerDia('vencimento', vencimento),
      }
    }
    const valor = lerCampo('saldo', saldo)
    return { nome, tipo, saldoInicialCentavos: negativo && valor > 0 ? -valor : valor }
  })
export type DadosConta = z.output<typeof formularioConta>

export const formularioCategoria = z.object({
  nome,
  tipo: z.enum(['entrada', 'saida']),
  icone: z.enum(ICONES),
  cor: z.enum(CORES),
})
export type DadosCategoria = z.output<typeof formularioCategoria>
