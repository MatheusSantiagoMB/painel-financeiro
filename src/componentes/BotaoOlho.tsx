import { Eye, EyeOff } from 'lucide-react'
import { Button } from '@/componentes/ui/button'
import { alternarValores, useValoresOcultos } from '@/lib/valoresOcultos'

export function BotaoOlho() {
  const ocultos = useValoresOcultos()
  const Desenho = ocultos ? EyeOff : Eye
  return (
    <Button
      variant="ghost"
      size="icon"
      aria-label={ocultos ? 'Mostrar valores' : 'Esconder valores'}
      onClick={alternarValores}
    >
      <Desenho className="size-5" />
    </Button>
  )
}
