import { z } from 'zod'
import { criarPreferencia, usePreferencia } from './preferencia'

const esquemaTexto = z.enum(['normal', 'grande', 'enorme']).catch('grande')
export type TamanhoDoTexto = z.infer<typeof esquemaTexto>

const preferencia = criarPreferencia<TamanhoDoTexto>('texto', esquemaTexto)

/** Os tamanhos estão em src/index.css. Tudo é medido em rem, então botões e ícones crescem juntos. */
export function iniciarTexto() {
  document.documentElement.dataset.texto = preferencia.ler()
}

export function mudarTexto(tamanho: TamanhoDoTexto) {
  preferencia.mudar(tamanho)
  iniciarTexto()
}

export const useTexto = () => usePreferencia(preferencia)
