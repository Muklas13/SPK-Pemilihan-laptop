import type { ReactNode } from 'react'
import type { WeightingMethod } from '../../types/api'

export function precise(n: number): string {
  if (!Number.isFinite(n)) return '—'
  if (Math.abs(n) >= 1000 && Number.isInteger(n)) return n.toLocaleString('id-ID')
  return Number(n.toFixed(6)).toString()
}

export function methodName(method?: WeightingMethod | null): string {
  if (method === 'GEOMETRIC_MEAN') return 'Geometric Mean'
  if (method === 'COLUMN_MEAN') return 'Column Mean (legacy)'
  return 'Belum tercatat'
}

export function StageTabs({
  stages,
  selected,
  onSelect,
  label,
}: {
  stages: readonly string[]
  selected: number
  onSelect: (index: number) => void
  label: string
}) {
  return (
    <div role="tablist" aria-label={label} className="flex flex-wrap gap-2">
      {stages.map((name, index) => (
        <button
          key={name}
          type="button"
          role="tab"
          aria-selected={selected === index}
          aria-pressed={selected === index}
          className="chip-btn"
          onClick={() => onSelect(index)}
        >
          <span className="opacity-70">{index + 1}.</span> {name}
        </button>
      ))}
    </div>
  )
}

export function FormulaCard({
  title,
  rule,
  values,
  outcome,
  children,
}: {
  title: string
  rule: string
  values: string
  outcome: string
  children?: ReactNode
}) {
  return (
    <div className="rounded-xl border border-white/15 bg-[#0c1330]/80 p-4 space-y-2 text-sm">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h4 className="font-semibold text-amber">{title}</h4>
        <code className="text-xs px-2 py-0.5 rounded bg-white/10 text-aqua font-mono">{rule}</code>
      </div>
      <div className="font-mono text-xs text-mist/90 break-words leading-relaxed">
        <span className="text-mist/60">Substitusi: </span>
        {values}
      </div>
      <div className="font-mono text-xs font-semibold text-amber">
        <span className="text-mist/60 font-normal">Hasil: </span>
        {outcome}
      </div>
      {children && <p className="text-xs text-mist/70">{children}</p>}
    </div>
  )
}
