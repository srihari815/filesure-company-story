const INR_FORMATTER = new Intl.NumberFormat('en-IN', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

export function formatFinancialAmount(amountInr) {
  if (typeof amountInr !== 'number' || !Number.isFinite(amountInr)) {
    return null
  }

  const sign = amountInr < 0 ? '-' : ''
  const absoluteAmount = Math.abs(amountInr)

  if (absoluteAmount >= 10_000_000) {
    return `${sign}₹${INR_FORMATTER.format(absoluteAmount / 10_000_000)} crore`
  }

  if (absoluteAmount >= 100_000) {
    return `${sign}₹${INR_FORMATTER.format(absoluteAmount / 100_000)} lakh`
  }

  return `${sign}₹${INR_FORMATTER.format(absoluteAmount)}`
}
