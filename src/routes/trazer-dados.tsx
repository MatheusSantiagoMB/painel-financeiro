import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { FileUp } from 'lucide-react'
import { type ChangeEvent, useRef } from 'react'
import { toast } from 'sonner'
import { ErroAoSalvar } from '@/componentes/Estados'
import { Button } from '@/componentes/ui/button'
import type { Documento } from '@/dominio/arquivo'
import { useUsuario } from '@/funcionalidades/acesso/contexto'
import { useConferirArquivo, useTrazer } from '@/funcionalidades/arquivo/api'
import { type Esquemas, lerArquivo } from '@/funcionalidades/arquivo/esquema'
import { esquemaCategoria, esquemaConta } from '@/funcionalidades/cadastros/esquema'
import {
  esquemaDevedor,
  esquemaDivida,
  esquemaRecebimento,
} from '@/funcionalidades/devedores/esquema'
import { esquemaLancamento } from '@/funcionalidades/lancamentos/esquema'
import {
  esquemaFixo,
  esquemaMeta,
  esquemaMovimentoDaMeta,
  esquemaTeto,
} from '@/funcionalidades/plano/esquema'
import { ehFaltaDeConexao, mensagemDoErro } from '@/lib/erros'

export const Route = createFileRoute('/trazer-dados')({ component: TrazerDados })

const ESQUEMAS: Esquemas = {
  contas: esquemaConta,
  categorias: esquemaCategoria,
  orcamentos: esquemaTeto,
  recorrencias: esquemaFixo,
  metas: esquemaMeta,
  movimentos: esquemaMovimentoDaMeta,
  devedores: esquemaDevedor,
  dividas: esquemaDivida,
  recebimentos: esquemaRecebimento,
  lancamentos: esquemaLancamento,
}

const NOMES: [colecao: string, um: string, varios: string][] = [
  ['contas', 'conta', 'contas'],
  ['categorias', 'categoria', 'categorias'],
  ['orcamentos', 'teto de gastos', 'tetos de gastos'],
  ['recorrencias', 'fixo de todo mês', 'fixos de todo mês'],
  ['metas', 'meta', 'metas'],
  ['devedores', 'pessoa em Te deve', 'pessoas em Te deve'],
  ['dividas', 'compra em Te deve', 'compras em Te deve'],
  ['recebimentos', 'pagamento recebido', 'pagamentos recebidos'],
  ['lancamentos', 'lançamento', 'lançamentos'],
]

const contar = (novos: Documento[]) =>
  NOMES.flatMap(([colecao, um, varios]) => {
    const quantos = novos.filter((d) => d.colecao === colecao).length
    return quantos ? [{ colecao, texto: `${quantos} ${quantos === 1 ? um : varios}` }] : []
  })

/** As falhas de lerArquivo() já vêm escritas para a pessoa; as do banco têm código. */
const explicar = (erro: Error) =>
  'code' in erro || erro.name === 'ZodError' ? mensagemDoErro(erro) : erro.message

function TrazerDados() {
  const { uid } = useUsuario()
  const navegar = useNavigate()
  const seletor = useRef<HTMLInputElement>(null)
  const conferir = useConferirArquivo(uid, ESQUEMAS)
  const trazer = useTrazer(uid)
  const juncao = conferir.data

  async function aoEscolher(evento: ChangeEvent<HTMLInputElement>) {
    const arquivo = evento.target.files?.[0]
    // Escolher o mesmo arquivo de novo precisa disparar outra vez.
    evento.target.value = ''
    if (!arquivo) return
    trazer.reset()
    conferir.mutate(async () => lerArquivo(await arquivo.text(), ESQUEMAS))
  }

  async function aoConfirmar(novos: Documento[]) {
    try {
      await trazer.mutateAsync(novos)
      toast.success('Dados trazidos')
      navegar({ to: '/' })
    } catch {
      // O erro aparece ao lado do botão, e repetir não duplica.
    }
  }

  return (
    <div className="flex max-w-prose flex-col gap-8">
      <div className="flex flex-col gap-3">
        <h1 className="text-3xl font-semibold tracking-tight">Trazer dados</h1>
        <p className="text-muted-foreground">
          Escolha um arquivo de dados do painel. Você vê o que vai entrar antes de confirmar, e o
          que já está no app não muda.
        </p>
      </div>

      <div className="flex flex-col items-start gap-3">
        <input
          ref={seletor}
          type="file"
          accept=".json,application/json"
          onChange={aoEscolher}
          className="sr-only"
          tabIndex={-1}
          aria-label="Arquivo de dados"
        />
        <Button
          variant={juncao ? 'outline' : 'default'}
          disabled={conferir.isPending || trazer.isPending}
          onClick={() => seletor.current?.click()}
        >
          <FileUp aria-hidden="true" className="size-5" />
          {conferir.isPending ? 'Conferindo…' : juncao ? 'Trocar arquivo' : 'Escolher arquivo'}
        </Button>
        {conferir.error && (
          <p role="alert" className="text-destructive">
            {ehFaltaDeConexao(conferir.error)
              ? 'Sem conexão para conferir. Nada foi trazido.'
              : explicar(conferir.error)}
          </p>
        )}
      </div>

      {juncao && (
        <section aria-labelledby="titulo-entra" className="flex flex-col items-start gap-4">
          <h2 id="titulo-entra" className="text-lg font-semibold">
            {juncao.novos.length > 0 ? 'Vai entrar' : 'Nada novo'}
          </h2>
          {juncao.novos.length > 0 && (
            <ul className="flex list-disc flex-col gap-1 pl-5">
              {contar(juncao.novos).map(({ colecao, texto }) => (
                <li key={colecao}>{texto}</li>
              ))}
            </ul>
          )}
          {juncao.mantidos > 0 && (
            <p className="text-muted-foreground">
              {juncao.mantidos === 1
                ? '1 registro já está no app e fica como está.'
                : `${juncao.mantidos} registros já estão no app e ficam como estão.`}
            </p>
          )}
          {juncao.soltos > 0 ? (
            <p role="alert" className="text-destructive">
              O arquivo está incompleto: há registros de uma conta, categoria, meta ou pessoa que
              não existe. Nada foi trazido.
            </p>
          ) : (
            juncao.novos.length > 0 && (
              <Button disabled={trazer.isPending} onClick={() => aoConfirmar(juncao.novos)}>
                {trazer.isPending ? 'Trazendo…' : 'Trazer para o app'}
              </Button>
            )
          )}
          <ErroAoSalvar erro={trazer.error} />
        </section>
      )}
    </div>
  )
}
