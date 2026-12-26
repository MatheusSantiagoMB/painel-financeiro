import { describe, expect, it } from 'vitest'
import { tituloDoPainel } from './esquema'

describe('tituloDoPainel', () => {
  it('usa só o primeiro nome', () => {
    expect(tituloDoPainel({ nome: ' Maria  da Silva ' })).toBe('Painel de Maria')
  })
  it('funciona com a conta sem nome', () => {
    expect(tituloDoPainel({ nome: null })).toBe('Seu painel')
    expect(tituloDoPainel({ nome: ' ' })).toBe('Seu painel')
  })
})
