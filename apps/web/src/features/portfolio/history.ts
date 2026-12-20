import type { Industry } from './industries'

export interface HistorySector {
  code: string
  name: string
}
export interface HistoryQuarter {
  date: string
  total: number
  values: Record<string, number>
}
export interface History {
  /** Bottom layer first: largest sector in the latest quarter. */
  sectors: HistorySector[]
  /** Oldest quarter first. */
  quarters: HistoryQuarter[]
}

export const quarterLabel = (date: string) =>
  `Q${Math.ceil(Number(date.slice(5, 7)) / 3)} ${date.slice(0, 4)}`

export const buildHistory = (
  reports: { date: string; industries: Industry[] }[],
): History => {
  const ordered = reports.toSorted((a, b) => a.date.localeCompare(b.date))
  const quarters = ordered.map(({ date, industries }) => ({
    date,
    total: industries.reduce((n, g) => n + g.value, 0),
    values: Object.fromEntries(industries.map((g) => [g.code, g.value])),
  }))
  const names = new Map<string, string>()
  for (const { industries } of ordered)
    for (const g of industries) names.set(g.code, g.name)
  const latest = quarters.at(-1)?.values ?? {}
  // Sectors gone by the latest quarter keep their peak share as a tiebreak,
  // so a big past holding still sits low in the stack.
  const peak = (code: string) =>
    Math.max(...quarters.map((q) => (q.values[code] ?? 0) / (q.total || 1)))
  const sectors = [...names]
    .map(([code, name]) => ({ code, name }))
    .toSorted(
      (a, b) =>
        (latest[b.code] ?? 0) - (latest[a.code] ?? 0) ||
        peak(b.code) - peak(a.code),
    )
  return { sectors, quarters }
}
