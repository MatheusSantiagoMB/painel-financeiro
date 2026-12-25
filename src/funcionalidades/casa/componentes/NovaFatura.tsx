import { zodResolver } from '@hookform/resolvers/zod'
import { FileUp } from 'lucide-react'
import { type ChangeEvent, useId, useRef, useState } from 'react'
import { useForm } from 'react-hook-form'
import { Campo } from '@/componentes/Campo'
import { Dinheiro } from '@/componentes/Dinheiro'
import { ErroAoSalvar } from '@/componentes/Estados'
import { Button } from '@/componentes/ui/button'
import { Input } from '@/componentes/ui/input'
import { dataValida, formatarMes, mesDaData } from '@/dominio/datas'
import { centavosParaCampo, somarCentavos } from '@/dominio/dinheiro'
import { idDaFatura, useCriarFatura } from '../api'
import { abrirFatura, ErroDeArquivo, type FaturaAberta, PedeSenha } from '../arquivo'
import {
  type DadosFatura,
  type Fatura,
  formularioFatura,
  nomeDoCartao,
  type Pessoa,
} from '../esquema'
import { CamposDaFatura, type CamposFatura } from './FormularioFatura'

interface Props {
  pessoas: Pessoa[]
  faturas: Fatura[]
  aoCriar: (id: string) => void
}

export function NovaFatura({ pessoas, faturas, aoCriar }: Props) {
  const [aberta, setAberta] = useState<FaturaAberta | null>(null)
  const [travado, setTravado] = useState<File | null>(null)
  const [senha, setSenha] = useState('')
  const [abrindo, setAbrindo] = useState(false)
  const [erroDoArquivo, setErroDoArquivo] = useState<string | null>(null)
  const [anotou, setAnotou] = useState(false)
  const [erro, setErro] = useState<unknown>(null)
  const criar = useCriarFatura()
  const seletor = useRef<HTMLInputElement>(null)
  const idDoErro = useId()
  const ativas = pessoas.filter((p) => p.ativa)
  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<CamposFatura, unknown, DadosFatura>({
    resolver: zodResolver(formularioFatura),
    defaultValues: {
      cartao: 'c6',
      vencimento: '',
      total: '',
      // Quem pagou a última costuma pagar a próxima; na primeira, é quem lança.
      quemPagaId:
        ativas.find((p) => p.pessoaId === faturas[0]?.quemPagaId)?.pessoaId ??
        ativas.find((p) => p.lanca)?.pessoaId ??
        '',
    },
  })
  const cartao = watch('cartao')
  const vencimento = watch('vencimento')
  const temVencimento = dataValida(vencimento)
  const lida = aberta && temVencimento ? aberta.ler(vencimento) : null
  const existente = temVencimento
    ? faturas.find((f) => f.id === idDaFatura({ cartao, vencimento }))
    : undefined
  const jaConcluida = existente?.situacao === 'fechada'

  async function abrir(arquivo: File, comSenha?: string) {
    setAbrindo(true)
    setErroDoArquivo(null)
    setAberta(null)
    setAnotou(false)
    try {
      const fatura = await abrirFatura(arquivo, comSenha)
      setTravado(null)
      setSenha('')
      setAberta(fatura)
      setValue('cartao', fatura.cartao)
      setValue('vencimento', fatura.vencimento ?? '')
      const total = fatura.vencimento ? fatura.ler(fatura.vencimento).totalCentavos : null
      setValue('total', total !== null && total >= 0 ? centavosParaCampo(total) : '')
    } catch (falha) {
      if (falha instanceof PedeSenha) {
        setTravado(arquivo)
        if (comSenha !== undefined) setErroDoArquivo('A senha não abriu o arquivo.')
      } else {
        setTravado(null)
        setErroDoArquivo(
          falha instanceof ErroDeArquivo
            ? falha.message
            : 'Não consegui abrir o arquivo. Tente de novo.',
        )
      }
    } finally {
      setAbrindo(false)
    }
  }

  function aoEscolher(evento: ChangeEvent<HTMLInputElement>) {
    const arquivo = evento.target.files?.[0]
    // Limpar permite escolher o mesmo arquivo de novo.
    evento.target.value = ''
    if (arquivo) abrir(arquivo)
  }

  async function aoEnviar(dados: DadosFatura) {
    setErro(null)
    try {
      const id = await criar.mutateAsync({
        dados,
        itens: aberta?.ler(dados.vencimento).itens ?? [],
        faturas,
        ativas: ativas.map((p) => p.pessoaId),
      })
      aoCriar(id)
    } catch (falha) {
      setErro(falha)
    }
  }

  return (
    <div className="flex flex-col gap-8">
      <section aria-labelledby="titulo-arquivo" className="flex flex-col items-start gap-3">
        <h2 id="titulo-arquivo" className="text-lg font-semibold">
          Com o arquivo do banco
        </h2>
        <p className="max-w-prose text-muted-foreground">
          Do C6, o CSV: no aplicativo, Cartões, Baixar fatura. Do Santander, o PDF da fatura. O
          arquivo é lido aqui no aparelho e não é enviado a ninguém.
        </p>
        <input
          ref={seletor}
          type="file"
          accept=".csv,.pdf,text/csv,application/pdf"
          onChange={aoEscolher}
          className="sr-only"
          tabIndex={-1}
          aria-label="Arquivo da fatura"
        />
        <Button
          variant={aberta ? 'outline' : 'default'}
          disabled={abrindo || isSubmitting}
          aria-describedby={erroDoArquivo ? idDoErro : undefined}
          onClick={() => seletor.current?.click()}
        >
          <FileUp aria-hidden="true" className="size-5" />
          {abrindo ? 'Abrindo…' : aberta ? 'Trocar arquivo' : 'Escolher arquivo'}
        </Button>
        {travado && (
          <form
            className="flex w-full max-w-sm flex-col gap-3"
            onSubmit={(evento) => {
              evento.preventDefault()
              abrir(travado, senha)
            }}
          >
            <Campo
              rotulo="Senha do PDF"
              ajuda="O banco informa a senha no e-mail da fatura. Ela não é guardada."
            >
              {(controle) => (
                <Input
                  {...controle}
                  type="password"
                  autoComplete="off"
                  value={senha}
                  onChange={(e) => setSenha(e.target.value)}
                />
              )}
            </Campo>
            <Button type="submit" className="self-start" disabled={abrindo || senha === ''}>
              Abrir PDF
            </Button>
          </form>
        )}
        {erroDoArquivo && (
          <p id={idDoErro} role="alert" className="text-destructive">
            {erroDoArquivo}
          </p>
        )}
      </section>

      <form onSubmit={handleSubmit(aoEnviar)} noValidate className="flex flex-col gap-5">
        <h2 className="text-lg font-semibold">
          {aberta ? 'Confira a fatura' : 'Ou lançando à mão'}
        </h2>
        <CamposDaFatura
          register={register}
          errors={errors}
          pessoas={pessoas}
          cartaoFixo={aberta?.cartao}
          existente={existente !== undefined}
        />
        {aberta && !temVencimento && (
          <p className="text-muted-foreground">Escolha o vencimento para ver as compras.</p>
        )}
        {lida && (
          <div aria-live="polite" className="flex flex-col gap-3 border-t pt-5">
            <p className="text-lg">
              {lida.itens.length} {lida.itens.length === 1 ? 'compra' : 'compras'}, somando{' '}
              <Dinheiro
                centavos={somarCentavos(lida.itens.map((i) => i.valorCentavos))}
                className="font-semibold"
              />
            </p>
            {lida.pagamentos.length > 0 && (
              <p className="text-sm text-muted-foreground">
                Fora da divisão, por ser pagamento da fatura anterior:{' '}
                {lida.pagamentos.map((p) => p.descricao).join(', ')}.
              </p>
            )}
            {lida.naoLidas.length > 0 && (
              <div className="text-sm text-destructive">
                <p>
                  Não entendi estas linhas. Se alguma for compra, anote para lançar à mão depois:
                </p>
                <ul className="list-disc pl-5">
                  {lida.naoLidas.map((linha) => (
                    <li key={linha} className="break-words">
                      {linha}
                    </li>
                  ))}
                </ul>
                <label className="mt-2 flex min-h-11 cursor-pointer items-center gap-3 text-foreground">
                  <input
                    type="checkbox"
                    checked={anotou}
                    onChange={(e) => setAnotou(e.target.checked)}
                    className="size-5 accent-ring"
                  />
                  Já conferi estas linhas
                </label>
              </div>
            )}
          </div>
        )}
        {existente && (
          <p className={jaConcluida ? 'text-destructive' : 'text-muted-foreground'}>
            {jaConcluida
              ? `A fatura ${nomeDoCartao(cartao)} de ${formatarMes(mesDaData(vencimento))} já foi concluída. Reabra a fatura antes de incluir compras.`
              : `A fatura ${nomeDoCartao(cartao)} de ${formatarMes(mesDaData(vencimento))} já existe. As compras novas entram nela, sem repetir as que já estão lá.`}
          </p>
        )}
        <ErroAoSalvar erro={erro} />
        <Button
          type="submit"
          size="lg"
          variant={aberta ? 'default' : 'outline'}
          className="self-start text-base"
          disabled={
            isSubmitting ||
            jaConcluida ||
            abrindo ||
            (lida !== null && (lida.itens.length === 0 || (lida.naoLidas.length > 0 && !anotou)))
          }
        >
          {isSubmitting ? 'Salvando…' : existente ? 'Continuar nesta fatura' : 'Criar fatura'}
        </Button>
      </form>
    </div>
  )
}
