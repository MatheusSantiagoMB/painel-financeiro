import { SlidersHorizontal } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/componentes/ui/button'
import { Input } from '@/componentes/ui/input'
import {
  NativeSelect,
  NativeSelectOptGroup,
  NativeSelectOption,
} from '@/componentes/ui/native-select'
import { esquemaFiltros, type FiltrosDaUrl } from '../esquema'
import type { CategoriaOpcao, ContaOpcao } from '../opcoes'

interface Props {
  filtros: FiltrosDaUrl
  contas: ContaOpcao[]
  categorias: CategoriaOpcao[]
  aoMudar: (mudanca: Partial<FiltrosDaUrl>) => void
}

export function BarraDeFiltros({ filtros, contas, categorias, aoMudar }: Props) {
  // A URL muda um instante depois da tecla; o texto digitado mora aqui para o cursor não pular.
  const [busca, setBusca] = useState(filtros.busca ?? '')
  const quantos = [filtros.conta, filtros.categoria, filtros.tipo].filter(Boolean).length
  const [abertos, setAbertos] = useState(quantos > 0)

  return (
    <search className="flex flex-col gap-3">
      <div className="flex gap-2">
        <Input
          type="search"
          aria-label="Buscar por descrição ou categoria"
          placeholder="Buscar"
          value={busca}
          onChange={(evento) => {
            setBusca(evento.target.value)
            aoMudar({ busca: evento.target.value || undefined })
          }}
        />
        <Button
          variant="outline"
          aria-expanded={abertos}
          aria-controls="filtros"
          onClick={() => setAbertos(!abertos)}
        >
          <SlidersHorizontal aria-hidden="true" />
          Filtros{quantos > 0 && ` (${quantos})`}
        </Button>
      </div>
      <div id="filtros" hidden={!abertos} className="grid gap-2 sm:grid-cols-3">
        <NativeSelect
          aria-label="Filtrar por tipo"
          value={filtros.tipo ?? ''}
          onChange={(evento) =>
            aoMudar({ tipo: esquemaFiltros.shape.tipo.parse(evento.target.value) })
          }
        >
          <NativeSelectOption value="">Todos os tipos</NativeSelectOption>
          <NativeSelectOption value="saida">Gastos</NativeSelectOption>
          <NativeSelectOption value="entrada">Entradas</NativeSelectOption>
          <NativeSelectOption value="transferencia">Transferências</NativeSelectOption>
        </NativeSelect>
        <NativeSelect
          aria-label="Filtrar por categoria"
          value={filtros.categoria ?? ''}
          onChange={(evento) => aoMudar({ categoria: evento.target.value || undefined })}
        >
          <NativeSelectOption value="">Todas as categorias</NativeSelectOption>
          {(['saida', 'entrada'] as const).map((tipo) => (
            <NativeSelectOptGroup key={tipo} label={tipo === 'saida' ? 'Gastos' : 'Entradas'}>
              {categorias
                .filter((c) => c.tipo === tipo)
                .map((c) => (
                  <NativeSelectOption key={c.id} value={c.id}>
                    {c.nome}
                  </NativeSelectOption>
                ))}
            </NativeSelectOptGroup>
          ))}
        </NativeSelect>
        <NativeSelect
          aria-label="Filtrar por conta"
          value={filtros.conta ?? ''}
          onChange={(evento) => aoMudar({ conta: evento.target.value || undefined })}
        >
          <NativeSelectOption value="">Todas as contas</NativeSelectOption>
          {contas.map((c) => (
            <NativeSelectOption key={c.id} value={c.id}>
              {c.nome}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      </div>
    </search>
  )
}
