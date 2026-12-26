import { Link } from '@tanstack/react-router'
import { Settings } from 'lucide-react'
import { Button } from '@/componentes/ui/button'

/** Só no celular: a barra de baixo não tem lugar para Configurações. */
export function BotaoConfiguracoes() {
  return (
    <Button asChild variant="ghost" size="icon" className="md:hidden">
      <Link to="/configuracoes" aria-label="Configurações">
        <Settings className="size-5" />
      </Link>
    </Button>
  )
}
