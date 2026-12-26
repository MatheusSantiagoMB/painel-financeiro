import { describe, expect, it } from 'vitest'
import { casaDaPessoa } from './acessos'

describe('casaDaPessoa', () => {
  it('sem convite, é a casa do dono do app', () => {
    expect(casaDaPessoa('u1', null)).toBe('casa')
  })
  it('convidada só para o app, é a que ela mesma pode criar', () => {
    expect(casaDaPessoa('u1', { casaId: null })).toBe('u1')
  })
  it('convidada para uma casa, é essa', () => {
    expect(casaDaPessoa('u1', { casaId: 'u2' })).toBe('u2')
  })
})
