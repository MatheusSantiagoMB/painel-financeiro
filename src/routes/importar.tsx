import { useQuery } from '@tanstack/react-query'
import { createFileRoute, Link, useNavigate } from '@tanstack/react-router'
import { FileUp } from 'lucide-react'
import { type ChangeEvent, useRef, useState } from 'react'
import { toast } from 'sonner'
import { z } from 'zod'
import { Campo } from '@/componentes/Campo'
import { Dinheiro } from '@/componentes/Dinheiro'
import { ErroAoSalvar, EstadoCarregando, EstadoErro } from '@/componentes/Estados'
import { Button } from '@/componentes/ui/button'
import { NativeSelect, NativeSelectOption } from '@/componentes/ui/native-select'
import {
  diasDoCartao,
  faturaDaCompra,
  faturaQuePaga,
  minhaParteDoPagamento,
  resumirFatura,
} from '@/dominio/cartao'
import { formatarMes, mesDaData, somarMesesAoMes } from '@/dominio/datas'
import { parcelasNoMes, resumoDoDevedor } from '@/dominio/devedores'
import { somarCentavos } from '@/dominio/dinheiro'
import {
  anotadaDesde,
  chavesDasLinhas,
  type DeQuem,
  type Destino,
  ehPagamentoDaFatura,
  type LinhaEscolhida,
  type LinhaLida,
  situacaoDaLinha,
  sugerirCategoria,
  sugerirDeQuem,
} from '@/dominio/importacao'
import { proximosFixos } from '@/dominio/plano'
import { semAcento } from '@/dominio/texto'
import { useUsuario } from '@/funcionalidades/acesso/contexto'
import { useCategorias, useContas } from '@/funcionalidades/cadastros/api'
import type { Conta } from '@/funcionalidades/cadastros/esquema'
import { useDevedores } from '@/funcionalidades/devedores/api'
import { type ArquivoAberto, abrirArquivo } from '@/funcionalidades/importacao/abrir'
import { useImportar } from '@/funcionalidades/importacao/api'
import { type Escolha, LinhaDaPrevia } from '@/funcionalidades/importacao/LinhaDaPrevia'
import { useFatura, useFaturas, useLancamentosDosMeses } from '@/funcionalidades/lancamentos/api'
import { useFixos } from '@/funcionalidades/plano/api'
import { dataDeHoje } from '@/lib/agora'
import { idDaChave } from '@/lib/arquivos'

export const Route = createFileRoute('/importar')({
  validateSearch: z.object({ conta: z.string().optional().catch(undefined) }),
  component: Importar,
})

function Importar() {
  const { uid } = useUsuario()
  const { conta: daUrl } = Route.useSearch()
  const navegar = Route.useNavigate()
  const contas = (useContas(uid).data ?? []).filter((c) => !c.arquivada)
  const conta = contas.find((c) => c.id === daUrl) ?? contas[0]
  const seletor = useRef<HTMLInputElement>(null)
  const [arquivo, setArquivo] = useState<ArquivoAberto | null>(null)
  const [erro, setErro] = useState<string | null>(null)

  async function aoEscolher(evento: ChangeEvent<HTMLInputElement>) {
    const escolhido = evento.target.files?.[0]
    evento.target.value = ''
    if (!escolhido) return
    setErro(null)
    setArquivo(null)
    try {
      setArquivo(await abrirArquivo(escolhido))
    } catch (falha) {
      setErro(falha instanceof Error ? falha.message : 'Não consegui abrir o arquivo.')
    }
  }

  const contaErrada = arquivo?.soCartao && conta?.tipo !== 'cartao'

  return (
    <div className="flex max-w-2xl flex-col gap-6">
      <div className="flex flex-col gap-3">
        <h1 className="text-3xl font-semibold tracking-tight">Trazer do banco</h1>
        <p className="max-w-prose text-muted-foreground">
          A fatura do Nubank em CSV ou o extrato de qualquer banco em OFX. O arquivo é lido aqui no
          aparelho e não é enviado a ninguém.
        </p>
      </div>
      <Campo rotulo="Conta ou cartão">
        {(controle) => (
          <NativeSelect
            {...controle}
            value={conta?.id ?? ''}
            onChange={(evento) =>
              navegar({ search: { conta: evento.target.value }, replace: true })
            }
          >
            {contas.map((c) => (
              <NativeSelectOption key={c.id} value={c.id}>
                {c.nome}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        )}
      </Campo>
      <div className="flex flex-col items-start gap-3">
        <input
          ref={seletor}
          type="file"
          accept=".csv,.ofx,text/csv,application/x-ofx"
          onChange={aoEscolher}
          className="sr-only"
          tabIndex={-1}
          aria-label="Arquivo do banco"
        />
        <Button variant={arquivo ? 'outline' : 'default'} onClick={() => seletor.current?.click()}>
          <FileUp aria-hidden="true" className="size-5" />
          {arquivo ? 'Trocar arquivo' : 'Escolher arquivo'}
        </Button>
        {erro && (
          <p role="alert" className="text-destructive">
            {erro}
          </p>
        )}
        {contaErrada && (
          <p role="alert" className="text-destructive">
            Este arquivo é de uma fatura. Escolha um cartão acima ou{' '}
            <Link to="/contas" className="underline">
              cadastre um
            </Link>
            .
          </p>
        )}
      </div>
      {arquivo && conta && !contaErrada && (
        <Previa key={`${conta.id}-${arquivo.nome}`} uid={uid} conta={conta} arquivo={arquivo} />
      )}
    </div>
  )
}

interface PropsDaPrevia {
  uid: string
  conta: Conta
  arquivo: ArquivoAberto
}

const separar = (texto: string): [string, string] => {
  const [tipo = '', ...id] = texto.split(':')
  return [tipo, id.join(':')]
}

function Previa({ uid, conta, arquivo }: PropsDaPrevia) {
  const navegar = useNavigate()
  const hoje = dataDeHoje()
  const cartao = diasDoCartao(conta)
  const aberta = cartao && faturaDaCompra(hoje, cartao)
  const [mesEscolhido, setMes] = useState(
    arquivo.vencimento ? mesDaData(arquivo.vencimento) : (aberta ?? ''),
  )
  const faturaMes = cartao ? mesEscolhido : null
  const linhas = cartao ? arquivo.linhas.filter((l) => !ehPagamentoDaFatura(l)) : arquivo.linhas
  const pagamentos = arquivo.pagamentos + arquivo.linhas.length - linhas.length
  const chaves = chavesDasLinhas(linhas, conta.id, faturaMes)
  const ids = useQuery({
    queryKey: ['ids-do-arquivo', chaves],
    queryFn: () => Promise.all(chaves.map(idDaChave)),
    staleTime: Number.POSITIVE_INFINITY,
  })

  // O mês antes também: um fixo de fim de mês pode ser cobrado no começo do outro.
  const doArquivo = [...new Set(linhas.map((l) => mesDaData(l.data)))].sort()
  const meses = [somarMesesAoMes(doArquivo[0] ?? mesDaData(hoje), -1), ...doArquivo]
  const lidos = useLancamentosDosMeses(uid, meses)
  const daFatura = useFatura(uid, conta.id, faturaMes ?? meses[0] ?? '')
  const devedores = useDevedores(uid)
  const fixos = useFixos(uid)
  const categorias = (useCategorias(uid).data ?? []).filter((c) => !c.arquivada)
  const contas = (useContas(uid).data ?? []).filter((c) => !c.arquivada && c.id !== conta.id)
  const importar = useImportar(uid, conta.id, faturaMes)
  const pessoas = devedores.data ?? []
  const dividas = pessoas.flatMap((p) => p.dividas)
  // As faturas divididas que este extrato pode ter pago.
  const divididas = cartao
    ? []
    : contas.flatMap((c) => {
        const dias = diasDoCartao(c)
        if (!dias || !dividas.some((d) => d.contaId === c.id)) return []
        const pagas = new Set(linhas.map((l) => faturaQuePaga(l.data, dias)))
        return [...pagas].map((mes) => ({ contaId: c.id, faturaMes: mes, dias }))
      })
  const faturas = useFaturas(uid, divididas)
  const [mudancas, setMudancas] = useState<Record<string, Partial<Escolha>>>({})

  const consultas = [...lidos, daFatura, devedores, fixos, ids, ...faturas]
  const falha = consultas.find((c) => c.isError)
  if (falha) {
    return (
      <EstadoErro
        erro={falha.error}
        aoTentar={() => {
          for (const c of consultas) if (c.isError) c.refetch()
        }}
      />
    )
  }
  if (consultas.some((c) => c.data === undefined)) return <EstadoCarregando oQue="a prévia" />

  const historico = [...lidos.flatMap((l) => l.data ?? []), ...(daFatura.data ?? [])]
  const noApp = {
    lancamentos: [
      ...historico,
      // O fixo que ainda vai ser lançado: se o banco cobrou antes, os dois entrariam.
      ...proximosFixos(fixos.data ?? [], hoje, 10).map(({ fixo, data }) => ({
        ...fixo,
        data,
        valorCentavos: -fixo.valorCentavos,
        origem: 'recorrencia',
      })),
    ],
    dividas,
    recebimentos: pessoas.flatMap((p) => p.recebimentos),
  }
  const cartoes = contas.filter((c) => c.tipo === 'cartao')
  const existe = (id: string) => categorias.some((c) => c.id === id)

  /** Quem paga costuma ter o nome no Pix, ou manda o valor exato do mês. */
  const quemPagou = (linha: LinhaLida) =>
    pessoas.find((p) => {
      const { proximo } = resumoDoDevedor(p.dividas, p.recebimentos, mesDaData(hoje))
      const valorDoMes = proximo?.faltaCentavos === linha.valorCentavos
      return valorDoMes || semAcento(linha.descricao).split(/\s+/).includes(semAcento(p.nome))
    })

  function destinoSugerido(linha: LinhaLida): string {
    if (!cartao && linha.valorCentavos < 0 && /fatura/.test(semAcento(linha.descricao))) {
      // Com mais de um cartão, a pessoa diz qual: como gasto, contaria duas vezes.
      if (cartoes.length > 0) return cartoes.length === 1 ? `conta:${cartoes[0]?.id}` : ''
    }
    const pagador = !cartao && linha.valorCentavos > 0 && quemPagou(linha)
    if (pagador) return `pessoa:${pagador.id}`
    const sugerida = sugerirCategoria(linha, historico, categorias)
    if (sugerida) return sugerida
    // No cartão, o que volta é estorno: sem a categoria, viraria renda.
    if (cartao && linha.valorCentavos > 0) return ''
    const reserva = linha.valorCentavos < 0 ? 'outros-gastos' : 'outras-entradas'
    return existe(reserva) ? reserva : ''
  }

  function sugestao(linha: LinhaLida): Escolha {
    const { deQuem, devedorId } = sugerirDeQuem(linha, historico, dividas, faturaMes)
    return {
      incluir: true,
      deQuem: devedorId ? `${deQuem}:${devedorId}` : deQuem,
      destino: destinoSugerido(linha),
    }
  }

  // O que falta em cada fatura dividida, que vai diminuindo se houver mais de um pagamento.
  const restos = divididas.map(({ contaId, faturaMes: mes, dias }, i) => ({
    contaId,
    mes,
    minha: resumirFatura(faturas[i]?.data ?? [], mes, dias, hoje).faltaCentavos,
    deOutros: parcelasNoMes(
      dividas.filter((d) => d.contaId === contaId),
      mes,
    ),
  }))

  /** A outra ponta da transferência, com a fatura que ela paga e a parte do dono. */
  function transferencia(linha: LinhaLida, destino: string) {
    const [prefixo, contaId] = separar(destino)
    const outra = prefixo === 'conta' ? contas.find((c) => c.id === contaId) : undefined
    if (!outra) return undefined
    const dias = diasDoCartao(outra)
    const mes = dias ? faturaQuePaga(linha.data, dias) : null
    const resto =
      linha.valorCentavos < 0
        ? restos.find((r) => r.contaId === contaId && r.mes === mes)
        : undefined
    const pago = -linha.valorCentavos
    const parte = resto ? minhaParteDoPagamento(pago, resto.minha, resto.deOutros) : pago
    return { contaId, faturaMes: mes, valorCentavos: 0 - parte, resto }
  }

  const itens = linhas.map((linha, i) => {
    const id = ids.data?.[i] ?? ''
    const { incluir, ...escolhida } = { ...sugestao(linha), ...mudancas[id] }
    const paraConta = transferencia(linha, escolhida.destino)
    const parteCentavos = paraConta?.valorCentavos
    const situacao = situacaoDaLinha(
      { id, linha, ...(parteCentavos !== undefined && { parteCentavos }) },
      noApp,
      conta.id,
      faturaMes,
    )
    const escolha = {
      ...escolhida,
      incluir: mudancas[id]?.incluir ?? (incluir && situacao === 'nova' && parteCentavos !== 0),
    }
    if (paraConta?.resto && escolha.incluir && situacao !== 'existe') {
      const minha = Math.min(paraConta.resto.minha, -paraConta.valorCentavos)
      paraConta.resto.deOutros -= paraConta.valorCentavos - linha.valorCentavos
      paraConta.resto.minha -= minha
    }
    return { id, linha, situacao, escolha, paraConta }
  })
  const incluidos = itens.filter((i) => i.escolha.incluir && i.situacao !== 'existe')
  const semCategoria = incluidos.filter(
    (i) => i.escolha.destino === '' && !i.escolha.deQuem.startsWith('outra:'),
  )
  const repetidos = itens.filter((i) => i.situacao === 'existe')
  const existentes = repetidos.length
  // O mesmo arquivo em outro mês faria as parcelas entrarem de novo, com outra primeira fatura.
  const mesesDeAntes = repetidos.flatMap(({ id, linha }) => {
    if (!faturaMes || linha.parcelaTotal) return []
    const mes =
      historico.find((l) => l.id === id)?.faturaMes ?? dividas.find((d) => d.id === id)?.primeiroMes
    return mes ? [mes] : []
  })
  const emOutroMes = mesesDeAntes.filter((mes) => mes !== faturaMes)
  const mesErrado = emOutroMes.length * 2 > mesesDeAntes.length ? emOutroMes[0] : undefined

  async function aoTrazer() {
    const escolhidas = incluidos.map(({ id, linha, escolha, paraConta }): LinhaEscolhida => {
      const [deQuem, devedorId] = separar(escolha.deQuem)
      const [prefixo, pagadorId] = separar(escolha.destino)
      const destino = (): Destino => {
        if (paraConta) return { tipo: 'transferencia', ...paraConta }
        return prefixo === 'pessoa'
          ? { tipo: 'recebimento', devedorId: pagadorId }
          : { tipo: 'categoria', categoriaId: escolha.destino }
      }
      return {
        id,
        linha,
        deQuem: deQuem as DeQuem,
        devedorId: devedorId || null,
        destino: destino(),
        anotadaDesde: linha.parcelaTotal ? anotadaDesde(id, dividas, faturaMes) : null,
      }
    })
    try {
      await importar.mutateAsync(escolhidas)
      toast.success(
        escolhidas.length === 1
          ? '1 lançamento entrou'
          : `${escolhidas.length} lançamentos entraram`,
      )
      if (faturaMes) navegar({ to: '/cartoes', search: { cartao: conta.id, mes: faturaMes } })
      else navegar({ to: '/lancamentos', search: { mes: doArquivo.at(-1) } })
    } catch {
      // O erro aparece ao lado do botão, e repetir não duplica.
    }
  }

  const escolhasDeMes = [
    ...new Set([
      mesEscolhido,
      ...[-2, -1, 0, 1].map((n) => (aberta ? somarMesesAoMes(aberta, n) : mesEscolhido)),
    ]),
  ].sort()

  return (
    <div className="flex flex-col gap-5">
      {cartao && (
        <Campo rotulo="Fatura que vence em">
          {(controle) => (
            <NativeSelect
              {...controle}
              value={mesEscolhido}
              onChange={(evento) => setMes(evento.target.value)}
            >
              {escolhasDeMes.map((mes) => (
                <NativeSelectOption key={mes} value={mes}>
                  {formatarMes(mes)}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          )}
        </Campo>
      )}
      <p>
        {linhas.length} no arquivo, somando{' '}
        <Dinheiro
          centavos={somarCentavos(linhas.map((l) => l.valorCentavos))}
          className="font-semibold"
        />
        .{existentes > 0 && ` ${existentes} já ${existentes === 1 ? 'está' : 'estão'} no app.`}
        {pagamentos > 0 && ' O pagamento da fatura anterior ficou de fora.'}
      </p>
      {cartao && pessoas.length === 0 && (
        <p className="text-muted-foreground">
          Alguém usa este cartão e te paga depois? Adicione a pessoa em{' '}
          <Link to="/receber" className="underline">
            A receber
          </Link>{' '}
          antes, para separar as compras dela aqui.
        </p>
      )}
      {mesErrado && (
        <p role="alert" className="text-destructive">
          Este arquivo já entrou na fatura de {formatarMes(mesErrado)}. Escolha esse mês acima. Se
          ele estava errado, exclua antes o que entrou.
        </p>
      )}
      {arquivo.naoLidas.length > 0 && (
        <div role="alert" className="rounded-2xl bg-aviso px-4 py-3">
          <p className="font-semibold">Não entendi estas linhas. Confira e lance à mão:</p>
          <ul className="mt-1 text-sm break-words">
            {arquivo.naoLidas.map((linha) => (
              <li key={linha}>{linha}</li>
            ))}
          </ul>
        </div>
      )}
      <ul>
        {itens.map(({ id, linha, situacao, escolha, paraConta }) => (
          <LinhaDaPrevia
            key={id}
            linha={linha}
            situacao={situacao}
            escolha={escolha}
            categorias={categorias.filter((c) => linha.valorCentavos > 0 || c.tipo === 'saida')}
            outrasContas={cartao ? [] : contas}
            pessoas={cartao ? pessoas : []}
            pagadores={cartao ? [] : pessoas}
            parteCentavos={paraConta?.valorCentavos}
            aoMudar={(mudanca) =>
              setMudancas((atuais) => ({ ...atuais, [id]: { ...atuais[id], ...mudanca } }))
            }
          />
        ))}
      </ul>
      {semCategoria.length > 0 && (
        <p role="alert" className="text-destructive">
          Falta escolher {cartao ? 'a categoria' : 'a categoria ou a conta'} de{' '}
          {semCategoria.length} {semCategoria.length === 1 ? 'item' : 'itens'}.
        </p>
      )}
      <ErroAoSalvar erro={importar.error} />
      <Button
        size="lg"
        className="self-start text-base"
        disabled={
          incluidos.length === 0 ||
          semCategoria.length > 0 ||
          mesErrado !== undefined ||
          importar.isPending
        }
        onClick={aoTrazer}
      >
        {importar.isPending
          ? 'Trazendo…'
          : incluidos.length === 0
            ? 'Nada novo para trazer'
            : `Trazer ${incluidos.length}`}
      </Button>
    </div>
  )
}
