import { expect, test } from 'vitest'
import { arquivoPrincipal } from './versao'

test('acha o arquivo principal na página publicada', () => {
  const pagina =
    '<script>tema()</script><script type="module" crossorigin src="/painel/assets/index-Ab1.js"></script>'
  expect(arquivoPrincipal(pagina)).toBe('/painel/assets/index-Ab1.js')
})

test('página sem o arquivo não conta como versão nova', () => {
  expect(arquivoPrincipal('<h1>Fora do ar</h1>')).toBeUndefined()
})
