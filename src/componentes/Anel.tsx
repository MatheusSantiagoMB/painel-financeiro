interface Props {
  rotulo: string
  percentual: number
}

/** Quanto do todo já foi, em um relance. Passar de 100 fecha o anel, e o número diz quanto. */
export function Anel({ rotulo, percentual }: Props) {
  const cheio = Math.min(100, Math.max(0, percentual))
  return (
    <div
      role="progressbar"
      aria-label={rotulo}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={cheio}
      aria-valuetext={`${percentual}%`}
      className="relative size-22 shrink-0"
    >
      <svg viewBox="0 0 100 100" aria-hidden="true" className="size-full -rotate-90">
        <circle
          cx="50"
          cy="50"
          r="42"
          fill="none"
          strokeWidth="14"
          className="stroke-destaque-trilho"
        />
        <circle
          cx="50"
          cy="50"
          r="42"
          fill="none"
          strokeWidth="14"
          pathLength="100"
          strokeDasharray={`${cheio} 100`}
          className="stroke-primary"
        />
      </svg>
      <span
        aria-hidden="true"
        className="absolute inset-0 grid place-items-center text-xl font-semibold"
      >
        {percentual}%
      </span>
    </div>
  )
}
