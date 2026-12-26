import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { FileUp } from 'lucide-react'
import { type ChangeEvent, useRef, useState } from 'react'
import { toast } from 'sonner'
import type { z } from 'zod'
import { Campo } from '@/componentes/Campo'
import { ErroAoSalvar } from '@/componentes/Estados'
import { Folha } from '@/componentes/Folha'
import { Button } from '@/componentes/ui/button'
import { Input } from '@/componentes/ui/input'
import { csvDosLancamentos, type Documento } from '@/dominio/arquivo'
import { useUsuario } from '@/funcionalidades/acesso/contexto'
import {
  useApagarTudo,
  useConferirArquivo,
  useLerTudo,
  useTrazer,
} from '@/funcionalidades/arquivo/api'
import { type Esquemas, FORMATO, lerArquivo } from '@/funcionalidades/arquivo/esquema'
import { esquemaCategoria, esquemaConta } from '@/funcionalidades/cadastros/esquema'
import {
  esquemaDevedor,
  esquemaDivida,
  esquemaRecebimento,
} from '@/funcionalidades/devedores/esquema'
import { esquemaLancamento } from '@/funcionalidades/lancamentos/esquema'
import { esquemaFoto, esquemaGuardado } from '@/funcionalidades/patrimonio/esquema'
import {
  esquemaFixo,
  esquemaMeta,
  esquemaMovimentoDaMeta,
  esquemaTeto,
} from '@/funcionalidades/plano/esquema'
import { dataDeHoje } from '@/lib/agora'
import { ehFaltaDeConexao, mensagemDoErro } from '@/lib/erros'

export const Route = createFileRoute('/dados')({ component: Dados })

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
  guardados: esquemaGuardado,
  fotosMensais: esquemaFoto,
  lancamentos: esquemaLancamento,
}

const NOMES: [colecao: string, um: string, varios: string][] = [
  ['contas', 'conta', 'contas'],
  ['categorias', 'categoria', 'categorias'],
  ['orcamentos', 'teto de gastos', 'tetos de gastos'],
  ['recorrencias', 'fixo de todo mês', 'fixos de todo mês'],
  ['metas', 'meta', 'metas'],
  ['devedores', 'pessoa em A receber', 'pessoas em A receber'],
  ['dividas', 'compra de outra pessoa', 'compras de outras pessoas'],
  ['recebimentos', 'pagamento recebido', 'pagamentos recebidos'],
  ['guardados', 'valor guardado', 'valores guardados'],
  ['fotosMensais', 'mês de patrimônio', 'meses de patrimônio'],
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

function Dados() {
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
        <h1 className="text-3xl font-semibold tracking-tight">Seus dados</h1>
        <h2 className="mt-3 text-lg font-semibold">Trazer de um arquivo</h2>
        <p className="text-muted-foreground">
          Serve para uma cópia guardada aqui embaixo. Você vê o que vai entrar antes de confirmar, e
          o que já está no app não muda.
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

      <GuardarCopia uid={uid} />
      <Recomecar uid={uid} />
    </div>
  )
}

function baixar(nome: string, conteudo: string, tipo: string) {
  const endereco = URL.createObjectURL(new Blob([conteudo], { type: tipo }))
  const link = document.createElement('a')
  link.href = endereco
  link.download = nome
  link.click()
  // O navegador precisa de um instante para começar a ler.
  setTimeout(() => URL.revokeObjectURL(endereco), 10_000)
}

function GuardarCopia({ uid }: { uid: string }) {
  const lerTudo = useLerTudo(uid, ESQUEMAS)

  async function aoBaixar(planilha: boolean) {
    const documentos = await lerTudo.mutateAsync().catch(() => null)
    if (!documentos) return
    const nome = `painel-${dataDeHoje()}`
    if (!planilha) {
      baixar(`${nome}.json`, JSON.stringify({ ...FORMATO, documentos }), 'application/json')
      return
    }
    const da = <T,>(colecao: string, esquema: z.ZodType<T>) =>
      documentos
        .filter((d) => d.colecao === colecao)
        .map((d) => esquema.parse({ ...d.campos, id: d.id, criadoEm: 0, atualizadoEm: 0 }))
    const csv = csvDosLancamentos(
      da('lancamentos', esquemaLancamento),
      da('contas', esquemaConta),
      da('categorias', esquemaCategoria),
    )
    // A marca no começo faz o Excel ler os acentos.
    baixar(`${nome}.csv`, `\uFEFF${csv}`, 'text/csv')
  }

  return (
    <section aria-labelledby="titulo-copia" className="flex flex-col items-start gap-3">
      <h2 id="titulo-copia" className="text-lg font-semibold">
        Guardar uma cópia
      </h2>
      <p className="text-muted-foreground">
        A cópia completa volta por aqui se um dia precisar. A planilha é só para olhar. A área Casa
        não entra. O arquivo tem seus dados: guarde em lugar seguro.
      </p>
      <div className="flex flex-wrap gap-3">
        <Button variant="outline" disabled={lerTudo.isPending} onClick={() => aoBaixar(false)}>
          {lerTudo.isPending ? 'Preparando…' : 'Baixar cópia completa'}
        </Button>
        <Button variant="outline" disabled={lerTudo.isPending} onClick={() => aoBaixar(true)}>
          Baixar planilha
        </Button>
      </div>
      {lerTudo.error && (
        <p role="alert" className="text-destructive">
          A cópia não foi feita. {mensagemDoErro(lerTudo.error)}
        </p>
      )}
    </section>
  )
}

const PALAVRA = 'APAGAR'

function Recomecar({ uid }: { uid: string }) {
  const apagarTudo = useApagarTudo(uid, ESQUEMAS)
  const [aberta, setAberta] = useState(false)
  const [texto, setTexto] = useState('')

  async function aoApagar() {
    try {
      await apagarTudo.mutateAsync()
      toast.success('Tudo apagado')
      setAberta(false)
    } catch {
      // O erro aparece na folha.
    }
  }

  return (
    <section aria-labelledby="titulo-recomecar" className="flex flex-col items-start gap-3">
      <h2 id="titulo-recomecar" className="text-lg font-semibold">
        Recomeçar do zero
      </h2>
      <p className="text-muted-foreground">
        Apaga contas, lançamentos, plano, reserva, metas e valores a receber. A área Casa continua.
      </p>
      <Button variant="destructive" onClick={() => setAberta(true)}>
        Apagar meu painel
      </Button>
      {aberta && (
        <Folha
          titulo="Apagar tudo do seu painel?"
          aoFechar={() => setAberta(false)}
          ocupada={apagarTudo.isPending}
        >
          <p>Não dá para desfazer. Se tiver dúvida, baixe a cópia completa antes.</p>
          <Campo rotulo={`Para confirmar, escreva ${PALAVRA}`}>
            {(controle) => (
              <Input
                {...controle}
                value={texto}
                onChange={(evento) => setTexto(evento.target.value)}
                autoComplete="off"
              />
            )}
          </Campo>
          {apagarTudo.error && (
            <p role="alert" className="text-destructive">
              Parou no meio. {mensagemDoErro(apagarTudo.error)}
            </p>
          )}
          <Button
            variant="destructive"
            size="lg"
            disabled={texto.trim().toUpperCase() !== PALAVRA || apagarTudo.isPending}
            onClick={aoApagar}
          >
            {apagarTudo.isPending ? 'Apagando…' : 'Apagar tudo'}
          </Button>
        </Folha>
      )}
    </section>
  )
}
