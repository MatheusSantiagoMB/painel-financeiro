// Guardados no banco pelo nome. Dá para mudar o desenho ou o tom sem mexer nos dados.
export const CORES = [
  'azul',
  'laranja',
  'verde',
  'rosa',
  'petroleo',
  'roxo',
  'ocre',
  'cinza',
] as const
export type Cor = (typeof CORES)[number]

export const ICONES = [
  'carrinho',
  'casa',
  'onibus',
  'coracao',
  'lazer',
  'prato',
  'livro',
  'roupa',
  'recibo',
  'maleta',
  'presente',
  'pata',
  'aviao',
  'celular',
  'moedas',
  'etiqueta',
] as const
export type Icone = (typeof ICONES)[number]

// Para quem usa leitor de tela, que não vê o desenho nem a cor.
export const NOMES_DAS_CORES: Record<Cor, string> = {
  azul: 'Azul',
  laranja: 'Laranja',
  verde: 'Verde',
  rosa: 'Rosa',
  petroleo: 'Petróleo',
  roxo: 'Roxo',
  ocre: 'Ocre',
  cinza: 'Cinza',
}
export const NOMES_DOS_ICONES: Record<Icone, string> = {
  carrinho: 'Carrinho de compras',
  casa: 'Casa',
  onibus: 'Ônibus',
  coracao: 'Saúde',
  lazer: 'Cinema',
  prato: 'Talheres',
  livro: 'Estudo',
  roupa: 'Roupa',
  recibo: 'Conta a pagar',
  maleta: 'Trabalho',
  presente: 'Presente',
  pata: 'Animal',
  aviao: 'Viagem',
  celular: 'Celular',
  moedas: 'Moedas',
  etiqueta: 'Etiqueta',
}
