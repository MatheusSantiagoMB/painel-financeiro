import { z } from 'zod'
import { lerDinheiro } from '@/dominio/dinheiro'

/** Campo de dinheiro em formulário: texto na tela, centavos na saída. Zero não vale. */
export const valorDigitado = z.string().transform((texto, contexto) => {
  const valor = lerDinheiro(texto)
  if (valor) return valor
  contexto.addIssue({
    code: 'custom',
    message: valor === 0 ? 'O valor precisa ser maior que zero' : 'Escreva como 25,90',
  })
  return z.NEVER
})
