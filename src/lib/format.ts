import { format, parseISO } from 'date-fns'

export function inr(value: number | undefined | null): string {
  const n = Number(value ?? 0)
  return `₹${new Intl.NumberFormat('en-IN', {
    maximumFractionDigits: 0,
  }).format(n)}`
}

export function inr2(value: number | undefined | null): string {
  const n = Number(value ?? 0)
  return `₹${new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(n)}`
}

export function inrExact(value: number | undefined | null): string {
  const n = Number(value ?? 0)
  const hasPaise = Math.round(n * 100) % 100 !== 0
  return hasPaise ? inr2(n) : inr(n)
}

export function prettyDate(iso: string | undefined): string {
  if (!iso) return '—'
  try {
    return format(parseISO(iso), 'dd MMM yyyy')
  } catch {
    return iso
  }
}

export function monthName(monthIndex: number): string {
  return `Month ${monthIndex}`
}

export function todayISO(): string {
  return format(new Date(), 'yyyy-MM-dd')
}

export function pct(value: number): string {
  return `${value}%`
}
