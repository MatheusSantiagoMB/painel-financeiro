import { z } from 'zod'

export const esquemaUsuario = z.object({
  uid: z.string().min(1),
  nome: z.string().nullable(),
  email: z.string().nullable(),
})
export type Usuario = z.infer<typeof esquemaUsuario>
