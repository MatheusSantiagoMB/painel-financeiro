import { useIsMutating, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  deleteField,
  doc,
  getAggregate,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  sum,
  where,
} from 'firebase/firestore/lite'
import {
  calcularPartes,
  despesaDoLancamento,
  idDaDespesaNoPainel,
  idDoLancamentoDaCasa,
  lancamentoDaCasa,
  partesDaDespesa,
  semDivisao,
  sugerirDivisoes,
} from '@/dominio/casa'
import { mesDaData, somarMesesAoMes } from '@/dominio/datas'
import { CAMPOS_DE_OUTRAS_FASES, montarLancamentos } from '@/dominio/lancamentos'
import { apagar, CASA, colecao, criar, editar, gravar, novoId } from '@/lib/firebase'
import { idsDosItens } from './arquivo'
import {
  type CamposDoItem,
  type DadosDespesa,
  type DadosDestino,
  type DadosFatura,
  type DadosItem,
  type DadosMovimento,
  type DadosPessoa,
  type Despesa,
  type Destino,
  esquemaDespesa,
  esquemaDestino,
  esquemaFatura,
  esquemaItem,
  esquemaItensDoArquivo,
  esquemaLancado,
  esquemaMovimento,
  esquemaPessoa,
  type Fatura,
  type Item,
  type Lancado,
  type Movimento,
  nomeDoCartao,
  type Pessoa,
} from './esquema'

// ---------- Pessoas ----------

export function usePessoas() {
  return useQuery({
    queryKey: ['casa', 'pessoas'],
    queryFn: async (): Promise<Pessoa[]> => {
      const resposta = await getDocs(colecao(CASA, 'pessoas', esquemaPessoa))
      // Ordem fixa: quem criou a casa primeiro, depois na ordem dos convites.
      return resposta.docs
        .map((d) => d.data())
        .sort((a, b) => a.criadoEm - b.criadoEm || a.pessoaId.localeCompare(b.pessoaId))
    },
  })
}

/** A pessoa da casa que está usando o app, ou undefined se ela não faz parte. */
export const acharEu = (pessoas: readonly Pessoa[] | undefined, email: string | null) =>
  pessoas?.find((p) => p.ativa && p.email === email?.toLowerCase())

export function useSalvarPessoa() {
  const cliente = useQueryClient()
  return useMutation({
    mutationFn: (alvo: {
      pessoaId: string
      anterior: Pessoa | undefined
      administra: boolean
      dados: DadosPessoa
    }) =>
      gravar(async (t) => {
        const { pessoaId, anterior, administra, dados } = alvo
        if (anterior?.email === dados.email) {
          editar(t, CASA, { nome: 'pessoas', id: anterior.id, campos: dados })
          return
        }
        // O id é o e-mail. Trocar o e-mail muda o documento, mas a pessoa continua a mesma.
        await criar(t, CASA, [
          {
            nome: 'pessoas',
            id: dados.email,
            campos: { ...dados, pessoaId, administra, ativa: anterior?.ativa ?? true },
          },
        ])
        if (anterior) apagar(t, CASA, 'pessoas', anterior.id)
      }),
    onSettled: () => cliente.invalidateQueries({ queryKey: ['casa', 'pessoas'] }),
  })
}

export function useMudarAcesso() {
  const cliente = useQueryClient()
  return useMutation({
    mutationFn: ({ id, ativa }: { id: string; ativa: boolean }) =>
      gravar(async (t) => editar(t, CASA, { nome: 'pessoas', id, campos: { ativa } })),
    onSettled: () => cliente.invalidateQueries({ queryKey: ['casa', 'pessoas'] }),
  })
}

// ---------- Faturas ----------

/** As últimas 36: um ano com três cartões. */
export function useFaturas(ligada = true) {
  return useQuery({
    queryKey: ['casa', 'faturas'],
    enabled: ligada,
    queryFn: async (): Promise<Fatura[]> => {
      const resposta = await getDocs(
        query(colecao(CASA, 'faturas', esquemaFatura), orderBy('mes', 'desc'), limit(36)),
      )
      return resposta.docs
        .map((d) => d.data())
        .sort((a, b) => b.vencimento.localeCompare(a.vencimento))
    },
  })
}

export const chaveDosItens = (faturaId: string) => ['casa', 'itens', faturaId]

async function lerItens(faturaId: string): Promise<Item[]> {
  const resposta = await getDocs(colecao(CASA, `faturas/${faturaId}/itens`, esquemaItem))
  return resposta.docs
    .map((d) => d.data())
    .sort((a, b) => a.ordem - b.ordem || a.criadoEm - b.criadoEm)
}

export function useItens(faturaId: string) {
  return useQuery({ queryKey: chaveDosItens(faturaId), queryFn: () => lerItens(faturaId) })
}

export const idDaFatura = ({ cartao, vencimento }: Pick<DadosFatura, 'cartao' | 'vencimento'>) =>
  `${cartao}_${mesDaData(vencimento)}`

const FATURAS_PARA_SUGERIR = 6

export function useCriarFatura() {
  const cliente = useQueryClient()
  return useMutation({
    mutationFn: async (nova: {
      dados: DadosFatura
      itens: CamposDoItem[]
      faturas: Fatura[]
      ativas: string[]
    }) => {
      const { total, ...dados } = nova.dados
      const itens = esquemaItensDoArquivo.parse(nova.itens)
      const id = idDaFatura(dados)
      const mes = mesDaData(dados.vencimento)
      const anteriores = nova.faturas
        .filter((f) => f.id !== id && f.mes <= mes)
        .slice(0, itens.length > 0 ? FATURAS_PARA_SUGERIR : 0)
      const antigos = (await Promise.all(anteriores.map((f) => lerItens(f.id)))).flat()
      const divisoes = sugerirDivisoes(itens, antigos, nova.ativas)
      const ids = await idsDosItens(itens)

      const novosItens = itens.map((item, ordem) => ({
        nome: `faturas/${id}/itens` as const,
        id: ids[ordem] ?? novoId(),
        campos: {
          ...item,
          divisao: divisoes[ordem] ?? null,
          sugerida: Boolean(divisoes[ordem]),
          ordem,
        },
        // Abrir de novo o mesmo arquivo não mexe no que já foi dividido.
        seExistir: 'manter' as const,
      }))
      const fatura = {
        ...dados,
        mes,
        totalInformadoCentavos: total,
      }
      const jaExiste = nova.faturas.some((f) => f.id === id)
      await gravar(async (t) => {
        if (jaExiste) {
          await criar(t, CASA, novosItens)
          // Quem paga e o total já informado continuam valendo: o arquivo do C6 não traz nenhum.
          const { vencimento } = dados
          editar(t, CASA, {
            nome: 'faturas',
            id,
            campos: total === null ? { vencimento } : { vencimento, totalInformadoCentavos: total },
          })
        } else {
          await criar(t, CASA, [
            {
              nome: 'faturas',
              id,
              campos: { ...fatura, situacao: 'aberta', partes: null, recebidos: {} },
              seExistir: 'manter',
            },
            ...novosItens,
          ])
        }
      })
      return id
    },
    onSettled: () => cliente.invalidateQueries({ queryKey: ['casa'] }),
  })
}

// ---------- Fila de gravações da divisão ----------

const chaveDaFila = (faturaId: string) => ['casa', 'dividir', faturaId]

/** Há gravação em andamento nesta fatura? Enquanto houver, a tela não pode dizer que salvou. */
export const useSalvandoDivisao = (faturaId: string) =>
  useIsMutating({ mutationKey: chaveDaFila(faturaId) }) > 0

interface Fila {
  /** O que o banco confirmou. É para onde a tela volta se algo falhar. */
  confirmados: Item[] | undefined
  falhou: boolean
  reler: boolean
}
const filas = new Map<string, Fila>()

/** Toda gravação de itens passa pela mesma fila, na ordem dos toques. */
function useFila(faturaId: string) {
  const cliente = useQueryClient()
  const chave = chaveDosItens(faturaId)
  const mudarItens = (itens: Item[] | undefined, mudancas: MudancaDeDivisao[]) => {
    const novas = new Map(mudancas.map((m) => [m.id, m]))
    return itens?.map((item) => ({ ...item, ...novas.get(item.id) }))
  }
  return {
    opcoes: { mutationKey: chaveDaFila(faturaId), scope: { id: `dividir-${faturaId}` } },
    entrar: async (mudancas: MudancaDeDivisao[] = []) => {
      if (!filas.has(faturaId)) {
        const confirmados = cliente.getQueryData<Item[]>(chave)
        filas.set(faturaId, { confirmados, falhou: false, reler: false })
      }
      await cliente.cancelQueries({ queryKey: chave })
      cliente.setQueryData<Item[]>(chave, (itens) => mudarItens(itens, mudancas))
    },
    confirmar: (mudancas: MudancaDeDivisao[]) => {
      const fila = filas.get(faturaId)
      if (fila) fila.confirmados = mudarItens(fila.confirmados, mudancas)
    },
    falhar: () => {
      const fila = filas.get(faturaId)
      if (fila) fila.falhou = true
    },
    pedirReleitura: () => {
      const fila = filas.get(faturaId)
      if (fila) fila.reler = true
    },
    /** Só a última da fila relê: antes disso, o banco ainda não tem os toques seguintes. */
    sair: () => {
      const fila = filas.get(faturaId)
      if (!fila || cliente.isMutating({ mutationKey: chaveDaFila(faturaId) }) > 1) return
      filas.delete(faturaId)
      if (fila.falhou && fila.confirmados) cliente.setQueryData(chave, fila.confirmados)
      if (fila.falhou || fila.reler) cliente.invalidateQueries({ queryKey: chave })
    },
  }
}

type MudancaDeDivisao = Pick<Item, 'id' | 'divisao' | 'sugerida'>

/** A tela muda no toque e a gravação vai atrás. Se falhar, volta ao que o banco confirmou. */
export function useDividir(faturaId: string, aoFalhar: (erro: unknown) => void) {
  const fila = useFila(faturaId)
  return useMutation({
    ...fila.opcoes,
    mutationFn: (mudancas: MudancaDeDivisao[]) =>
      gravar(async (t) => {
        for (const { id, ...campos } of mudancas) {
          editar(t, CASA, { nome: `faturas/${faturaId}/itens`, id, campos })
        }
      }),
    onMutate: fila.entrar,
    onSuccess: (_nada, mudancas) => fila.confirmar(mudancas),
    onError: (erro) => {
      fila.falhar()
      aoFalhar(erro)
    },
    onSettled: fila.sair,
  })
}

/** Lançar, editar, excluir ou devolver uma compra: a lista é relida quando a fila acabar. */
function useMudarItens<T>(faturaId: string, mutationFn: (alvo: T) => Promise<void>) {
  const fila = useFila(faturaId)
  return useMutation({
    ...fila.opcoes,
    mutationFn,
    onMutate: async () => {
      await fila.entrar()
      fila.pedirReleitura()
    },
    onSettled: fila.sair,
  })
}

export function useSalvarItem(faturaId: string) {
  return useMudarItens(
    faturaId,
    (alvo: {
      id: string
      novo: { ordem: number } | null
      dados: DadosItem
      divisao: string[] | null
    }) =>
      gravar(async (t) => {
        const nome = `faturas/${faturaId}/itens` as const
        const campos = { ...alvo.dados, divisao: alvo.divisao, sugerida: false }
        if (alvo.novo) {
          await criar(t, CASA, [
            { nome, id: alvo.id, campos: { ...campos, finalCartao: null, ordem: alvo.novo.ordem } },
          ])
        } else {
          editar(t, CASA, { nome, id: alvo.id, campos })
        }
      }),
  )
}

export function useExcluirItem(faturaId: string) {
  return useMudarItens(faturaId, (id: string) =>
    gravar(async (t) => apagar(t, CASA, `faturas/${faturaId}/itens`, id)),
  )
}

export function useRestaurarItem(faturaId: string) {
  return useMudarItens(
    faturaId,
    ({ id, criadoEm: _criado, atualizadoEm: _atualizado, ...campos }: Item) =>
      gravar((t) =>
        criar(t, CASA, [{ nome: `faturas/${faturaId}/itens`, id, campos, seExistir: 'manter' }]),
      ),
  )
}

export class FaltaDividir extends Error {}

/** Fecha a conta com os itens que estão no banco, e não com os da tela. */
export function useConcluirFatura(faturaId: string) {
  const cliente = useQueryClient()
  return useMutation({
    mutationFn: async (ativas: string[]) => {
      const mudar = (campos: MudancaDaFatura) =>
        gravar(async (t) => editar(t, CASA, { nome: 'faturas', id: faturaId, campos }))
      const incompleta = (itens: Item[]) => itens.length === 0 || semDivisao(itens).length > 0

      const itens = await lerItens(faturaId)
      if (incompleta(itens)) throw new FaltaDividir()
      const partes = calcularPartes(itens, ativas)
      await mudar({ situacao: 'fechada', partes })

      // Fechada, ninguém mexe mais nos itens. Se outro aparelho mexeu no meio, refaz a conta.
      const finais = await lerItens(faturaId)
      if (incompleta(finais)) {
        await mudar({ situacao: 'aberta' })
        throw new FaltaDividir()
      }
      const corretas = calcularPartes(finais, ativas)
      const ids = new Set([...Object.keys(partes), ...Object.keys(corretas)])
      if ([...ids].some((id) => partes[id] !== corretas[id])) await mudar({ partes: corretas })
    },
    onSettled: () => cliente.invalidateQueries({ queryKey: ['casa'] }),
  })
}

type MudancaDaFatura = Partial<
  Pick<
    Fatura,
    'situacao' | 'partes' | 'recebidos' | 'totalInformadoCentavos' | 'quemPagaId' | 'vencimento'
  >
>

export function useEditarFatura(faturaId: string) {
  const cliente = useQueryClient()
  return useMutation({
    mutationFn: (campos: MudancaDaFatura) =>
      gravar(async (t) => editar(t, CASA, { nome: 'faturas', id: faturaId, campos })),
    onSettled: () => cliente.invalidateQueries({ queryKey: ['casa', 'faturas'] }),
  })
}

/** Muda só o campo da pessoa: marcar em outro aparelho não apaga o que foi marcado neste. */
export function useMarcarRecebido(faturaId: string) {
  const cliente = useQueryClient()
  return useMutation({
    mutationFn: ({ pessoaId, centavos }: { pessoaId: string; centavos: number | null }) =>
      gravar(async (t) =>
        editar(t, CASA, {
          nome: 'faturas',
          id: faturaId,
          campos: { [`recebidos.${pessoaId}`]: centavos ?? deleteField() },
        }),
      ),
    onSettled: () => cliente.invalidateQueries({ queryKey: ['casa', 'faturas'] }),
  })
}

export function useExcluirFatura(faturaId: string) {
  const cliente = useQueryClient()
  return useMutation({
    mutationFn: async () => {
      const itens = await lerItens(faturaId)
      await gravar(async (t) => {
        for (const { id } of itens) apagar(t, CASA, `faturas/${faturaId}/itens`, id)
        apagar(t, CASA, 'faturas', faturaId)
      })
    },
    onSettled: () => cliente.invalidateQueries({ queryKey: ['casa', 'faturas'] }),
  })
}

// ---------- Despesas ----------

/** As de um mês, para a tela, ou todas desde um mês, para levar ao painel. */
function useDespesas(chave: string, de: string, ate: string, ligada: boolean) {
  return useQuery({
    queryKey: ['casa', 'despesas', chave],
    enabled: ligada,
    queryFn: async (): Promise<Despesa[]> => {
      const resposta = await getDocs(
        query(
          colecao(CASA, 'despesas', esquemaDespesa),
          where('data', '>=', `${de}-01`),
          where('data', '<=', `${ate}-31`),
          orderBy('data', 'desc'),
        ),
      )
      return resposta.docs
        .map((d) => d.data())
        .sort((a, b) => b.data.localeCompare(a.data) || b.criadoEm - a.criadoEm)
    },
  })
}

export const useDespesasDoMes = (mes: string) => useDespesas(mes, mes, mes, true)

export function useDespesasRecentes(hoje: string, ligada: boolean) {
  const desde = inicioDaJanela(hoje)
  return useDespesas(`desde-${desde}`, desde, '2099-12', ligada)
}

export function useSalvarDespesa() {
  const cliente = useQueryClient()
  return useMutation({
    mutationFn: (alvo: {
      id: string
      /** Quem lança. Nulo na correção, que não muda o autor. */
      lancadoPorId: string | null
      dados: DadosDespesa
      divisao: string[]
    }) =>
      gravar(async (t) => {
        const { id, lancadoPorId, dados, divisao } = alvo
        const campos = { ...dados, divisao }
        if (lancadoPorId) {
          await criar(t, CASA, [{ nome: 'despesas', id, campos: { ...campos, lancadoPorId } }])
        } else editar(t, CASA, { nome: 'despesas', id, campos })
      }),
    onSettled: () => cliente.invalidateQueries({ queryKey: ['casa', 'despesas'] }),
  })
}

export function useExcluirDespesa() {
  const cliente = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => gravar(async (t) => apagar(t, CASA, 'despesas', id)),
    onSettled: () => cliente.invalidateQueries({ queryKey: ['casa', 'despesas'] }),
  })
}

// ---------- Caixinha ----------

export function useCaixinha(ligada = true) {
  return useQuery({
    queryKey: ['casa', 'caixinha'],
    enabled: ligada,
    queryFn: async (): Promise<{ saldoCentavos: number; movimentos: Movimento[] }> => {
      const caixinha = colecao(CASA, 'caixinha', esquemaMovimento)
      // O servidor soma tudo; a lista traz só os últimos.
      const [soma, resposta] = await Promise.all([
        getAggregate(caixinha, { saldo: sum('valorCentavos') }),
        getDocs(query(caixinha, orderBy('data', 'desc'), limit(100))),
      ])
      return {
        saldoCentavos: soma.data().saldo,
        movimentos: resposta.docs
          .map((d) => d.data())
          .sort((a, b) => b.data.localeCompare(a.data) || b.criadoEm - a.criadoEm),
      }
    },
  })
}

export function useSalvarMovimento() {
  const cliente = useQueryClient()
  return useMutation({
    mutationFn: ({ id, retirar, dados }: { id: string; retirar: boolean; dados: DadosMovimento }) =>
      gravar((t) =>
        criar(t, CASA, [
          {
            nome: 'caixinha',
            id,
            campos: {
              valorCentavos: retirar ? -dados.valor : dados.valor,
              data: dados.data,
              descricao: dados.descricao || (retirar ? 'Retirada' : 'Guardado'),
              pessoaId: dados.pessoaId,
            },
          },
        ]),
      ),
    onSettled: () => cliente.invalidateQueries({ queryKey: ['casa', 'caixinha'] }),
  })
}

export function useExcluirMovimento() {
  const cliente = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => gravar(async (t) => apagar(t, CASA, 'caixinha', id)),
    onSettled: () => cliente.invalidateQueries({ queryKey: ['casa', 'caixinha'] }),
  })
}

// ---------- A parte de cada um no painel individual ----------

/** Conta e categoria em que a parte da pessoa entra. null enquanto ela não escolheu. */
export function useDestino(uid: string) {
  return useQuery({
    queryKey: ['casa', 'destino', uid],
    queryFn: async (): Promise<Destino | null> => {
      const resposta = await getDoc(doc(colecao(uid, 'preferencias', esquemaDestino), 'casa'))
      return resposta.data() ?? null
    },
  })
}

export function useSalvarDestino(uid: string) {
  const cliente = useQueryClient()
  return useMutation({
    mutationFn: (dados: DadosDestino) =>
      gravar((t) => criar(t, uid, [{ nome: 'preferencias', id: 'casa', campos: dados }])),
    onSettled: () => cliente.invalidateQueries({ queryKey: ['casa', 'destino', uid] }),
  })
}

const MESES_PARA_TRAS = 2
const inicioDaJanela = (hoje: string) => somarMesesAoMes(mesDaData(hoje), -MESES_PARA_TRAS)

/** Contas mais antigas não mexem mais no painel de ninguém. */
export const aindaVaiAoPainel = (mes: string, hoje: string) => mes >= inicioDaJanela(hoje)

interface ParteNoPainel {
  id: string
  parte: number
  descricao: string
  data: string
  /** A categoria da casa, usada se a pessoa também a tem. */
  categoria: string | null
}

const daDespesa = (despesa: Despesa, pessoaId: string): ParteNoPainel => ({
  id: idDaDespesaNoPainel(despesa.id),
  parte: partesDaDespesa(despesa)[pessoaId] ?? 0,
  descricao: despesa.nome,
  data: despesa.data,
  categoria: despesa.categoria,
})

/**
 * Sem servidor, é o app de cada pessoa que lança a parte dela, ao abrir. O id vem da fatura ou da
 * despesa: abrir de novo ou em outro aparelho não duplica, e uma correção muda só o valor e a
 * data, sem mexer na conta, na categoria e na descrição que a pessoa escolheu.
 */
export function useLevarAoPainel(alvo: {
  uid: string
  hoje: string
  pessoaId: string | undefined
  faturas: Fatura[] | undefined
  despesas: Despesa[] | undefined
  destino: DadosDestino | null | undefined
  /** As categorias de gasto que a pessoa usa. */
  categorias: string[]
}) {
  const cliente = useQueryClient()
  const { uid, hoje, pessoaId = '', faturas, despesas, destino, categorias } = alvo
  const partes: ParteNoPainel[] = [
    ...(faturas ?? []).flatMap((f) =>
      f.situacao === 'fechada' && f.partes && aindaVaiAoPainel(f.mes, hoje)
        ? [
            {
              id: idDoLancamentoDaCasa(f.id),
              parte: f.partes[pessoaId] ?? 0,
              descricao: `Minha parte: fatura ${nomeDoCartao(f.cartao)}`,
              data: f.vencimento,
              categoria: null,
            },
          ]
        : [],
    ),
    ...(despesas ?? []).map((d) => daDespesa(d, pessoaId)),
  ]
  // Voltar a um valor antigo também é uma mudança a levar.
  const versoes = [...(faturas ?? []), ...(despesas ?? [])].map((d) => d.atualizadoEm)
  return useQuery({
    queryKey: ['casa', 'no-painel', uid, partes, versoes, destino?.contaId, destino?.categoriaId],
    enabled: Boolean(pessoaId && destino && faturas && despesas),
    staleTime: Number.POSITIVE_INFINITY,
    // Lançar e apagar volta à mesma chave: guardar a resposta antiga deixaria a despesa no painel.
    gcTime: 0,
    queryFn: async () => {
      if (!destino) return 0
      const noPainel = await getDocs(
        query(colecao(uid, 'lancamentos', esquemaLancado), where('origem', '==', 'casa')),
      )
      const lancados = new Map(noPainel.docs.map((d) => [d.id, d.data()]))
      let mudou = 0
      for (const parte of [...partes, ...(await semDespesa(lancados, partes, pessoaId, hoje))]) {
        const categoriaId =
          parte.categoria && categorias.includes(parte.categoria)
            ? parte.categoria
            : destino.categoriaId
        if (await levarParte(uid, parte, { ...destino, categoriaId }, lancados.get(parte.id)))
          mudou++
      }
      if (mudou > 0) {
        cliente.invalidateQueries({ queryKey: ['lancamentos', uid] })
        cliente.invalidateQueries({ queryKey: ['saldos', uid] })
      }
      return mudou
    },
  })
}

/**
 * O que está no painel e não veio na lista: a despesa foi apagada, ou mudou para um mês antigo.
 * Só sai do painel depois de confirmar que ela não existe mais.
 */
async function semDespesa(
  lancados: ReadonlyMap<string, Lancado>,
  partes: readonly ParteNoPainel[],
  pessoaId: string,
  hoje: string,
): Promise<ParteNoPainel[]> {
  const naLista = new Set(partes.map((p) => p.id))
  const sobras: ParteNoPainel[] = []
  for (const [id, { data }] of lancados) {
    const despesaId = despesaDoLancamento(id)
    if (!despesaId || naLista.has(id) || !aindaVaiAoPainel(mesDaData(data), hoje)) continue
    const despesa = (await getDoc(doc(colecao(CASA, 'despesas', esquemaDespesa), despesaId))).data()
    sobras.push(
      despesa
        ? daDespesa(despesa, pessoaId)
        : { id, parte: 0, descricao: '', data, categoria: null },
    )
  }
  return sobras
}

/** Cria, corrige ou tira o lançamento. Diz se mudou alguma coisa. */
async function levarParte(
  uid: string,
  { id, parte, descricao, data }: ParteNoPainel,
  destino: DadosDestino,
  atual: Lancado | undefined,
): Promise<boolean> {
  const dados = lancamentoDaCasa(parte, { descricao, data }, destino)
  const campos = dados && montarLancamentos(id, dados)[0]?.campos
  if (!campos) {
    if (!atual) return false
    await gravar(async (t) => apagar(t, uid, 'lancamentos', id))
    return true
  }
  if (!atual) {
    await gravar((t) =>
      criar(t, uid, [
        {
          nome: 'lancamentos',
          id,
          campos: { ...CAMPOS_DE_OUTRAS_FASES, origem: 'casa', ...campos },
          seExistir: 'manter',
        },
      ]),
    )
    return true
  }
  const { valorCentavos, mes, tipo } = campos
  if (atual.valorCentavos === valorCentavos && atual.data === data) return false
  await gravar(async (t) =>
    editar(t, uid, { nome: 'lancamentos', id, campos: { valorCentavos, data, mes, tipo } }),
  )
  return true
}
