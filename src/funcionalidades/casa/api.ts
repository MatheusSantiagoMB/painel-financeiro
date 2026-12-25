import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  doc,
  getAggregateFromServer,
  getDocFromServer,
  getDocsFromServer,
  limit,
  orderBy,
  query,
  sum,
} from 'firebase/firestore'
import { useRef } from 'react'
import {
  calcularPartes,
  idDoLancamentoDaCasa,
  lancamentoDaCasa,
  semDivisao,
  sugerirDivisoes,
} from '@/dominio/casa'
import { mesDaData, somarMesesAoMes } from '@/dominio/datas'
import { CAMPOS_DE_OUTRAS_FASES, montarLancamentos } from '@/dominio/lancamentos'
import { apagar, CASA, colecao, criar, editar, gravar, novoId } from '@/lib/firebase'
import { idsDosItens } from './arquivo'
import {
  type CamposDoItem,
  type DadosDestino,
  type DadosFatura,
  type DadosItem,
  type DadosMovimento,
  type DadosPessoa,
  type Destino,
  esquemaDestino,
  esquemaFatura,
  esquemaItem,
  esquemaItensDoArquivo,
  esquemaLancado,
  esquemaMovimento,
  esquemaPessoa,
  type Fatura,
  type Item,
  type Movimento,
  nomeDoCartao,
  type Pessoa,
} from './esquema'

// ---------- Pessoas ----------

export function usePessoas() {
  return useQuery({
    queryKey: ['casa', 'pessoas'],
    queryFn: async (): Promise<Pessoa[]> => {
      const resposta = await getDocsFromServer(colecao(CASA, 'pessoas', esquemaPessoa))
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
      const resposta = await getDocsFromServer(
        query(colecao(CASA, 'faturas', esquemaFatura), orderBy('mes', 'desc'), limit(36)),
      )
      return resposta.docs
        .map((d) => d.data())
        .sort((a, b) => b.vencimento.localeCompare(a.vencimento))
    },
  })
}

const chaveDosItens = (faturaId: string) => ['casa', 'itens', faturaId]

async function lerItens(faturaId: string): Promise<Item[]> {
  const resposta = await getDocsFromServer(colecao(CASA, `faturas/${faturaId}/itens`, esquemaItem))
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
          editar(t, CASA, { nome: 'faturas', id, campos: fatura })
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

type MudancaDeDivisao = Pick<Item, 'id' | 'divisao' | 'sugerida'>

export const CHAVE_DIVIDIR = ['casa', 'dividir']

/**
 * A tela muda no toque e a gravação vai atrás, uma de cada vez, na ordem dos toques. Se alguma
 * falhar, `aoFalhar` avisa e a lista volta a ser a do banco.
 */
export function useDividir(faturaId: string, aoFalhar: (erro: unknown) => void) {
  const cliente = useQueryClient()
  const falhou = useRef(false)
  return useMutation({
    mutationKey: CHAVE_DIVIDIR,
    scope: { id: `dividir-${faturaId}` },
    mutationFn: (mudancas: MudancaDeDivisao[]) =>
      gravar(async (t) => {
        for (const { id, ...campos } of mudancas) {
          editar(t, CASA, { nome: `faturas/${faturaId}/itens`, id, campos })
        }
      }),
    onMutate: async (mudancas) => {
      await cliente.cancelQueries({ queryKey: chaveDosItens(faturaId) })
      const novas = new Map(mudancas.map((m) => [m.id, m]))
      cliente.setQueryData<Item[]>(chaveDosItens(faturaId), (itens) =>
        itens?.map((item) => ({ ...item, ...novas.get(item.id) })),
      )
    },
    onError: (erro) => {
      falhou.current = true
      aoFalhar(erro)
    },
    onSettled: () => {
      // Com toques ainda na fila, reler agora mostraria a divisão antiga deles.
      if (falhou.current && cliente.isMutating({ mutationKey: CHAVE_DIVIDIR }) === 1) {
        falhou.current = false
        return cliente.invalidateQueries({ queryKey: chaveDosItens(faturaId) })
      }
    },
  })
}

export function useSalvarItem(faturaId: string) {
  const cliente = useQueryClient()
  return useMutation({
    mutationFn: (alvo: {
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
    onSettled: () => cliente.invalidateQueries({ queryKey: chaveDosItens(faturaId) }),
  })
}

export function useExcluirItem(faturaId: string) {
  const cliente = useQueryClient()
  return useMutation({
    mutationFn: (id: string) =>
      gravar(async (t) => apagar(t, CASA, `faturas/${faturaId}/itens`, id)),
    onSettled: () => cliente.invalidateQueries({ queryKey: chaveDosItens(faturaId) }),
  })
}

export class FaltaDividir extends Error {}

/** Fecha a conta com os itens que estão no banco, e não com os da tela. */
export function useConcluirFatura(faturaId: string) {
  const cliente = useQueryClient()
  return useMutation({
    mutationFn: async (ativas: string[]) => {
      const itens = await lerItens(faturaId)
      if (itens.length === 0 || semDivisao(itens).length > 0) throw new FaltaDividir()
      const partes = calcularPartes(itens, ativas)
      await gravar(async (t) =>
        editar(t, CASA, {
          nome: 'faturas',
          id: faturaId,
          campos: { situacao: 'fechada', partes },
        }),
      )
    },
    onSettled: () => cliente.invalidateQueries({ queryKey: ['casa'] }),
  })
}

type MudancaDaFatura = Partial<
  Pick<Fatura, 'situacao' | 'recebidos' | 'totalInformadoCentavos' | 'quemPagaId' | 'vencimento'>
>

export function useEditarFatura(faturaId: string) {
  const cliente = useQueryClient()
  return useMutation({
    mutationFn: (campos: MudancaDaFatura) =>
      gravar(async (t) => editar(t, CASA, { nome: 'faturas', id: faturaId, campos })),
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

// ---------- Caixinha ----------

export function useCaixinha(ligada = true) {
  return useQuery({
    queryKey: ['casa', 'caixinha'],
    enabled: ligada,
    queryFn: async (): Promise<{ saldoCentavos: number; movimentos: Movimento[] }> => {
      const caixinha = colecao(CASA, 'caixinha', esquemaMovimento)
      // O servidor soma tudo; a lista traz só os últimos.
      const [soma, resposta] = await Promise.all([
        getAggregateFromServer(caixinha, { saldo: sum('valorCentavos') }),
        getDocsFromServer(query(caixinha, orderBy('data', 'desc'), limit(100))),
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
      const resposta = await getDocFromServer(
        doc(colecao(uid, 'preferencias', esquemaDestino), 'casa'),
      )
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

/**
 * Sem servidor, é o app de cada pessoa que lança a parte dela, ao abrir. O id vem da fatura:
 * abrir de novo ou em outro aparelho não duplica, e uma correção da fatura muda só o valor e a
 * data, sem mexer na conta, na categoria e na descrição que a pessoa escolheu.
 */
export function useLevarAoPainel(alvo: {
  uid: string
  hoje: string
  pessoaId: string | undefined
  faturas: Fatura[] | undefined
  destino: Destino | null | undefined
}) {
  const cliente = useQueryClient()
  const { uid, pessoaId = '', destino } = alvo
  const desde = somarMesesAoMes(mesDaData(alvo.hoje), -MESES_PARA_TRAS)
  const concluidas = (alvo.faturas ?? []).flatMap((f) =>
    f.situacao === 'fechada' && f.partes && f.mes >= desde
      ? [{ id: f.id, cartao: f.cartao, vencimento: f.vencimento, parte: f.partes[pessoaId] ?? 0 }]
      : [],
  )
  return useQuery({
    queryKey: ['casa', 'no-painel', uid, concluidas, destino?.contaId, destino?.categoriaId],
    enabled: Boolean(pessoaId && destino && concluidas.length > 0),
    staleTime: Number.POSITIVE_INFINITY,
    queryFn: async () => {
      if (!destino) return 0
      const lancamentos = colecao(uid, 'lancamentos', esquemaLancado)
      let mudou = 0
      for (const fatura of concluidas) {
        const id = idDoLancamentoDaCasa(fatura.id)
        const dados = lancamentoDaCasa(
          fatura.parte,
          { nomeDoCartao: nomeDoCartao(fatura.cartao), vencimento: fatura.vencimento },
          destino,
        )
        const campos = dados && montarLancamentos(id, dados)[0]?.campos
        const atual = (await getDocFromServer(doc(lancamentos, id))).data()
        if (campos && !atual) {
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
        } else if (campos && atual) {
          const { valorCentavos, data, mes, tipo } = campos
          if (atual.valorCentavos === valorCentavos && atual.data === data) continue
          await gravar(async (t) =>
            editar(t, uid, { nome: 'lancamentos', id, campos: { valorCentavos, data, mes, tipo } }),
          )
        } else if (atual) {
          await gravar(async (t) => apagar(t, uid, 'lancamentos', id))
        } else continue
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
