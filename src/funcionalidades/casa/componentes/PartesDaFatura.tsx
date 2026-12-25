import { toast } from 'sonner'
import { Dinheiro } from '@/componentes/Dinheiro'
import { Button } from '@/componentes/ui/button'
import { type Partes, quantoFalta } from '@/dominio/casa'
import { mensagemDoErro } from '@/lib/erros'
import { useMarcarRecebido } from '../api'
import type { Fatura, Pessoa } from '../esquema'

interface Props {
  fatura: Fatura
  /** Durante a divisão, a soma até agora; depois de concluída, a parte gravada. */
  partes: Partes
  pessoas: Pessoa[]
  euId: string
  podeMarcar: boolean
}

export function PartesDaFatura({ fatura, partes, pessoas, euId, podeMarcar }: Props) {
  const recebido = useMarcarRecebido(fatura.id)
  const concluida = fatura.situacao === 'fechada'
  const quemPaga = pessoas.find((p) => p.pessoaId === fatura.quemPagaId)
  const linhas = pessoas.filter((p) => partes[p.pessoaId] !== undefined)

  async function marcar(pessoa: Pessoa, recebeu: boolean) {
    const { pessoaId } = pessoa
    try {
      await recebido.mutateAsync({ pessoaId, centavos: recebeu ? (partes[pessoaId] ?? 0) : null })
    } catch (falha) {
      toast.error(`Não foi salvo. ${mensagemDoErro(falha)}`)
    }
  }

  return (
    <section aria-label="Parte de cada um">
      <h2 className="text-lg font-semibold">
        {concluida ? 'Parte de cada um' : 'Parte de cada um até agora'}
      </h2>
      <ul>
        {linhas.map((pessoa) => {
          const id = pessoa.pessoaId
          const falta = quantoFalta(id, fatura)
          const pago = fatura.recebidos[id]
          return (
            <li
              key={id}
              className="flex min-h-14 flex-wrap items-center gap-x-4 gap-y-1 border-b py-2"
            >
              <span className="min-w-0 flex-1">
                <span className="font-semibold">{pessoa.nome}</span>
                {id === euId && <span className="text-muted-foreground"> (você)</span>}
                {concluida && (
                  <span className="block text-sm text-muted-foreground">
                    {id === fatura.quemPagaId ? (
                      'Paga a fatura ao banco'
                    ) : falta === 0 ? (
                      pago === undefined ? (
                        'Nada a pagar'
                      ) : (
                        `Já pagou a ${quemPaga?.nome ?? 'quem pagou a fatura'}`
                      )
                    ) : falta > 0 ? (
                      <>
                        Deve <Dinheiro centavos={falta} /> a {quemPaga?.nome}
                      </>
                    ) : (
                      <>
                        Tem <Dinheiro centavos={-falta} /> a receber de {quemPaga?.nome}
                      </>
                    )}
                  </span>
                )}
              </span>
              <Dinheiro centavos={partes[id] ?? 0} className="text-lg font-semibold" />
              {concluida && podeMarcar && id !== fatura.quemPagaId && (
                <Button
                  variant="outline"
                  disabled={recebido.isPending || (falta === 0 && pago === undefined)}
                  aria-label={
                    falta === 0
                      ? `Desmarcar pagamento de ${pessoa.nome}`
                      : `Marcar ${pessoa.nome} como pago`
                  }
                  onClick={() => marcar(pessoa, falta !== 0)}
                >
                  {falta === 0 ? 'Desmarcar' : 'Já pagou'}
                </Button>
              )}
            </li>
          )
        })}
      </ul>
    </section>
  )
}
