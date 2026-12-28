import { QueryClientProvider } from '@tanstack/react-query'
import { createHashHistory, createRouter, RouterProvider } from '@tanstack/react-router'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import { iniciarInstalacao, iniciarServiceWorker } from './lib/instalar'
import { queryClient } from './lib/queryClient'
import { iniciarTema } from './lib/tema'
import { iniciarTexto } from './lib/texto'
import { routeTree } from './routeTree.gen'

const router = createRouter({ routeTree, history: createHashHistory() })

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router
  }
}

iniciarTema()
iniciarTexto()
iniciarInstalacao()
iniciarServiceWorker()

const raiz = document.getElementById('root')
if (!raiz) throw new Error('index.html está sem o elemento #root')
createRoot(raiz).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  </StrictMode>,
)
