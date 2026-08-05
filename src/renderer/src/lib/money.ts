const FORMATTER = new Intl.NumberFormat('pt-MZ', {
  style: 'currency',
  currency: 'MZN',
  minimumFractionDigits: 2
})

export function formatCents(cents: number): string {
  return FORMATTER.format(cents / 100)
}

/** Accepts "1234,56" and "1234.56"; returns null when the text is not a valid amount. */
export function parseAmountToCents(text: string): number | null {
  const normalized = text.replace(/\s/g, '').replace(',', '.')
  if (!/^\d+(\.\d{1,2})?$/.test(normalized)) return null
  return Math.round(Number(normalized) * 100)
}
