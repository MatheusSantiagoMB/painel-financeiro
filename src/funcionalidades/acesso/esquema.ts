import { z } from 'zod'

export const esquemaUsuario = z.object({
  uid: z.string().min(1),
  nome: z.string().nullable(),
  email: z.string().nullable(),
})
export type Usuario = z.infer<typeof esquemaUsuario>

export const formularioConvite = z.object({
  nome: z.string().trim().min(1, 'Escreva o nome').max(60, 'Use até 60 letras'),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .max(200, 'E-mail longo demais')
    .regex(/^[^@\s/]+@[^@\s/]+\.[^@\s/]+$/, 'Escreva um e-mail completo'),
})
export type DadosConvite = z.output<typeof formularioConvite>

/** De quem é o painel aberto: em aparelho dividido, evita lançar no lugar de outra pessoa. */
export function tituloDoPainel({ nome }: Pick<Usuario, 'nome'>): string {
  const primeiro = nome?.trim().split(/\s+/)[0]
  return primeiro ? `Painel de ${primeiro}` : 'Seu painel'
}
