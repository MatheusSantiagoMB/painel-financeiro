import { QueryClient } from '@tanstack/react-query'

export const queryClient = new QueryClient({
  defaultOptions: {
    // staleTime poupa a cota gratuita do Firestore: cinco minutos sem reler o que já veio.
    // networkMode: sem internet, falhar com aviso em vez de esperar calado e enviar depois.
    queries: {
      staleTime: 5 * 60 * 1000,
      refetchOnWindowFocus: false,
      retry: 1,
      networkMode: 'always',
    },
    mutations: { networkMode: 'always' },
  },
})
