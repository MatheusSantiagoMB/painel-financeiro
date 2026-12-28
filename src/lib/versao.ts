const INTERVALO_MS = 30 * 60 * 1000

/** O arquivo principal muda de nome a cada publicação. */
export const arquivoPrincipal = (pagina: string): string | undefined =>
  /<script[^>]*\ssrc="([^"]*\/assets\/[^"]+)"/.exec(pagina)?.[1]

/**
 * O app instalado pode ficar aberto por dias. Ao voltar para ele, confere se saiu versão nova.
 * Só avisa: recarregar sozinho apagaria o que a pessoa estivesse digitando.
 */
export function vigiarVersao(avisar: () => void): () => void {
  if (!import.meta.env.PROD) return () => {}
  let ultima = 0
  async function conferir() {
    if (document.visibilityState !== 'visible' || Date.now() - ultima < INTERVALO_MS) return
    ultima = Date.now()
    try {
      const resposta = await fetch(import.meta.env.BASE_URL, { cache: 'no-cache' })
      const nova = resposta.ok ? arquivoPrincipal(await resposta.text()) : undefined
      const atual = document.querySelector('script[type="module"][src]')?.getAttribute('src')
      if (nova && atual && nova !== atual) avisar()
    } catch {
      // Sem internet, confere na próxima vez.
    }
  }
  document.addEventListener('visibilitychange', conferir)
  return () => document.removeEventListener('visibilitychange', conferir)
}
