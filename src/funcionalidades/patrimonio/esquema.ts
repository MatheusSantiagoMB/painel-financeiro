import { z } from 'zod'
import { LIMITE_CENTAVOS } from '@/dominio/dinheiro'
import { valorDigitado } from '@/lib/campos'

const carimbos = { criadoEm: z.number(), atualizadoEm: z.number() }

// Os mesmos limites de guardadoValido() e fotoValida() em firestore.rules.
export const esquemaGuardado = z.object({
  id: z.string(),
  nome: z.string().min(1).max(60),
  valorCentavos: z.int().min(0).max(LIMITE_CENTAVOS),
  meu: z.boolean(),
  ...carimbos,
})
export type Guardado = z.infer<typeof esquemaGuardado>

export const esquemaFoto = z.object({
  id: z.string().regex(/^20\d{2}-(0[1-9]|1[0-2])$/),
  patrimonioCentavos: z.int().min(-LIMITE_CENTAVOS).max(LIMITE_CENTAVOS),
  ...carimbos,
})
export type Foto = z.infer<typeof esquemaFoto>

export const formularioGuardado = z
  .object({
    nome: z.string().trim().min(1, 'Dê um nome').max(60, 'Use até 60 letras'),
    valor: valorDigitado,
    deQuem: z.enum(['meu', 'outro']),
  })
  .transform(({ nome, valor, deQuem }) => ({ nome, valorCentavos: valor, meu: deQuem === 'meu' }))
export type DadosGuardado = z.output<typeof formularioGuardado>
