import { createFileRoute, redirect } from '@tanstack/react-router'

// O painel com gráficos chega na fase 5. Até lá, o app abre na lista do mês.
export const Route = createFileRoute('/')({
  beforeLoad: () => {
    throw redirect({ to: '/lancamentos', replace: true })
  },
})
