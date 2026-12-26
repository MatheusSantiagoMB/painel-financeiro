// Faz o app abrir rápido e sem internet. Guarda só os arquivos do próprio site: login e banco
// ficam em outros endereços, e nada deles passa por aqui.
const CACHE = 'app-1'
const INICIO = './'
// Uma versão tem cerca de 50 arquivos. Passando disto, os mais antigos saem.
const MAXIMO = 150
const ESPERA_MS = 4000

/** A página e os arquivos que ela cita, para a próxima abertura já funcionar sem internet. */
async function guardarInicio(cache) {
  const resposta = await fetch(INICIO, { cache: 'no-cache' })
  if (!resposta.ok) throw new Error(`Início respondeu ${resposta.status}`)
  const pagina = await resposta.clone().text()
  const citados = [...pagina.matchAll(/(?:src|href)="([^"]*\/assets\/[^"]+)"/g)].map((m) => m[1])
  await cache.addAll(citados)
  await cache.put(INICIO, resposta)
}

self.addEventListener('install', (evento) => {
  evento.waitUntil(caches.open(CACHE).then(guardarInicio).then(() => self.skipWaiting()))
})

self.addEventListener('activate', (evento) => {
  evento.waitUntil(
    caches
      .keys()
      // O github.io é o mesmo para todos os projetos da conta: só mexe no que é deste app.
      .then((nomes) =>
        Promise.all(
          nomes.filter((n) => n.startsWith('app-') && n !== CACHE).map((n) => caches.delete(n)),
        ),
      )
      .then(() => self.clients.claim()),
  )
})

/** Sempre a versão nova. A guardada só entra sem internet ou com a rede lenta demais. */
async function abrirPagina(evento) {
  const cache = await caches.open(CACHE)
  const guardada = await cache.match(INICIO)
  const daRede = fetch(evento.request).then(async (resposta) => {
    if (resposta.ok) await cache.put(INICIO, resposta.clone())
    return resposta
  })
  if (!guardada) return daRede
  evento.waitUntil(daRede.catch(() => {}))
  const demorou = new Promise((pronto) => setTimeout(() => pronto(guardada), ESPERA_MS))
  return Promise.race([daRede.catch(() => guardada), demorou])
}

/** O nome do arquivo muda quando o conteúdo muda: o guardado nunca fica velho. */
async function abrirArquivo(evento) {
  const cache = await caches.open(CACHE)
  // O conteúdo é o mesmo para qualquer cabeçalho: sem isto, o que a instalação guardou não serve.
  const guardado = await cache.match(evento.request, { ignoreVary: true })
  if (guardado) return guardado
  const resposta = await fetch(evento.request)
  if (resposta.ok) {
    const copia = resposta.clone()
    evento.waitUntil(cache.put(evento.request, copia).then(() => enxugar(cache)))
  }
  return resposta
}

async function enxugar(cache) {
  const arquivos = (await cache.keys()).filter((r) => r.url.includes('/assets/'))
  await Promise.all(arquivos.slice(0, -MAXIMO).map((r) => cache.delete(r)))
}

self.addEventListener('fetch', (evento) => {
  const { request } = evento
  if (request.method !== 'GET' || !request.url.startsWith(self.registration.scope)) return
  if (request.mode === 'navigate') evento.respondWith(abrirPagina(evento))
  else if (request.url.includes('/assets/')) evento.respondWith(abrirArquivo(evento))
})
