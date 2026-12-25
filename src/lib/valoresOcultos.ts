import { z } from 'zod'
import { criarPreferencia, usePreferencia } from './preferencia'

const preferencia = criarPreferencia('valores', z.enum(['visiveis', 'ocultos']).catch('visiveis'))

export const useValoresOcultos = () => usePreferencia(preferencia) === 'ocultos'

export function alternarValores() {
  preferencia.mudar(preferencia.ler() === 'ocultos' ? 'visiveis' : 'ocultos')
}
