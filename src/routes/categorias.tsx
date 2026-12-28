import { createFileRoute } from '@tanstack/react-router'
import { useState } from 'react'
import { toast } from 'sonner'
import { Folha } from '@/componentes/Folha'
import { IconeCategoria } from '@/componentes/IconeCategoria'
import { Button } from '@/componentes/ui/button'
import type { TipoCategoria } from '@/dominio/lancamentos'
import { useUsuario } from '@/funcionalidades/acesso/contexto'
import { useArquivar, useCategorias, useSalvarCategoria } from '@/funcionalidades/cadastros/api'
import { FormularioCategoria } from '@/funcionalidades/cadastros/componentes/FormularioCategoria'
import type { Categoria } from '@/funcionalidades/cadastros/esquema'
import { mensagemDoErro } from '@/lib/erros'

export const Route = createFileRoute('/categorias')({ component: Categorias })

const GRUPOS: { tipo: TipoCategoria; titulo: string }[] = [
  { tipo: 'saida', titulo: 'Gastos' },
  { tipo: 'entrada', titulo: 'Entradas' },
]

function Categorias() {
  const { uid } = useUsuario()
  const categorias = useCategorias(uid).data ?? []
  const salvar = useSalvarCategoria(uid)
  const arquivar = useArquivar(uid, 'categorias')
  const [aberta, setAberta] = useState<{ categoria?: Categoria } | null>(null)
  const arquivadas = categorias.filter((c) => c.arquivada)

  async function mudarArquivo(categoria: Categoria) {
    try {
      await arquivar.mutateAsync({ id: categoria.id, arquivada: !categoria.arquivada })
      toast.success(categoria.arquivada ? 'Categoria reativada' : 'Categoria arquivada')
      setAberta(null)
    } catch (falha) {
      toast.error(mensagemDoErro(falha))
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3 gap-4">
        <h1 className="text-3xl font-semibold tracking-tight">Categorias</h1>
        <Button onClick={() => setAberta({})}>Nova categoria</Button>
      </div>

      <div className="grid gap-x-12 gap-y-6 md:grid-cols-2">
        {GRUPOS.map(({ tipo, titulo }) => (
          <section key={tipo} aria-labelledby={`grupo-${tipo}`}>
            <h2 id={`grupo-${tipo}`} className="mb-1 text-lg font-semibold">
              {titulo}
            </h2>
            <ul>
              {categorias
                .filter((c) => c.tipo === tipo && !c.arquivada)
                .map((categoria) => (
                  <li key={categoria.id}>
                    <button
                      type="button"
                      onClick={() => setAberta({ categoria })}
                      className="-mx-2 flex min-h-14 w-[calc(100%+1rem)] items-center gap-3 rounded-lg px-2 text-left outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring"
                    >
                      <IconeCategoria icone={categoria.icone} cor={categoria.cor} />
                      <span className="min-w-0 truncate">{categoria.nome}</span>
                    </button>
                  </li>
                ))}
            </ul>
          </section>
        ))}
      </div>

      {arquivadas.length > 0 && (
        <section aria-labelledby="arquivadas" className="pt-2">
          <h2 id="arquivadas" className="text-lg font-semibold">
            Arquivadas
          </h2>
          <ul>
            {arquivadas.map((categoria) => (
              <li key={categoria.id} className="flex min-h-14 items-center justify-between gap-4">
                <span className="min-w-0 truncate">{categoria.nome}</span>
                <Button
                  variant="outline"
                  aria-label={`Reativar ${categoria.nome}`}
                  disabled={arquivar.isPending}
                  onClick={() => mudarArquivo(categoria)}
                >
                  Reativar
                </Button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {aberta && (
        <Folha
          titulo={aberta.categoria ? 'Editar categoria' : 'Nova categoria'}
          aoFechar={() => setAberta(null)}
          ocupada={salvar.isPending || arquivar.isPending}
        >
          <FormularioCategoria
            categoria={aberta.categoria}
            tipoInicial="saida"
            aoSalvar={async (id, dados) => {
              await salvar.mutateAsync({ id, nova: !aberta.categoria, dados })
              toast.success('Categoria salva')
              setAberta(null)
            }}
          />
          {aberta.categoria && (
            <Button
              variant="outline"
              disabled={arquivar.isPending}
              onClick={() => aberta.categoria && mudarArquivo(aberta.categoria)}
            >
              Arquivar categoria
            </Button>
          )}
        </Folha>
      )}
    </div>
  )
}
