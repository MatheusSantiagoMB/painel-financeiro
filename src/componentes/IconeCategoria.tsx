import { cn } from 'cn'
import {
  BriefcaseBusiness,
  Bus,
  Clapperboard,
  Coins,
  Gift,
  GraduationCap,
  HeartPulse,
  House,
  type LucideIcon,
  PawPrint,
  Plane,
  ReceiptText,
  Shirt,
  ShoppingCart,
  Smartphone,
  Tag,
  Utensils,
} from 'lucide-react'
import type { Cor, Icone } from '@/lib/aparencia'

const DESENHOS: Record<Icone, LucideIcon> = {
  carrinho: ShoppingCart,
  casa: House,
  onibus: Bus,
  coracao: HeartPulse,
  lazer: Clapperboard,
  prato: Utensils,
  livro: GraduationCap,
  roupa: Shirt,
  recibo: ReceiptText,
  maleta: BriefcaseBusiness,
  presente: Gift,
  pata: PawPrint,
  aviao: Plane,
  celular: Smartphone,
  moedas: Coins,
  etiqueta: Tag,
}

// Escritas por inteiro, porque o Tailwind só gera classes que encontra no código.
const TONS: Record<Cor, string> = {
  azul: 'text-cat-azul',
  laranja: 'text-cat-laranja',
  verde: 'text-cat-verde',
  rosa: 'text-cat-rosa',
  petroleo: 'text-cat-petroleo',
  roxo: 'text-cat-roxo',
  ocre: 'text-cat-ocre',
  cinza: 'text-cat-cinza',
}

export function IconeCategoria({ icone, cor }: { icone: Icone; cor: Cor }) {
  const Desenho = DESENHOS[icone]
  return (
    <span
      aria-hidden="true"
      className={cn('grid size-10 shrink-0 place-items-center rounded-full bg-muted', TONS[cor])}
    >
      <Desenho className="size-5" />
    </span>
  )
}
