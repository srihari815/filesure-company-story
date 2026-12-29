import { formatFinancialAmount } from '../../domain/filings/formatFinancialAmount.js'

export function formatDate(isoDate, { month = 'short' } = {}) {
  if (typeof isoDate !== 'string') {
    return 'Date unavailable'
  }

  const [year, monthNumber, day] = isoDate.split('-').map(Number)
  const date = new Date(Date.UTC(year, monthNumber - 1, day))

  if (Number.isNaN(date.getTime())) {
    return 'Date unavailable'
  }

  return new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month,
    year: 'numeric',
    timeZone: 'UTC',
  }).format(date)
}

export function formatFinancialYear(financialYear) {
  return typeof financialYear === 'string'
    ? `FY${financialYear.replace('-', '–')}`
    : 'Financial year not reported'
}

export function formatFilingType(form) {
  const labels = {
    Accounts: 'Accounts',
    'Annual return': 'Annual return',
    Incorporation: 'Incorporation',
    'Share allotment': 'Share allotment',
    'Loan registered': 'Loan registered',
    'Loan repaid': 'Loan repaid',
    'Director joined': 'Director joined',
    'Director left': 'Director left',
  }

  return labels[form] ?? form ?? 'Unknown filing type'
}

export function getAccountSummary(source, financialsInr) {
  if (source.form === 'Accounts') {
    if (financialsInr) {
      return `Revenue ${formatFinancialAmount(financialsInr.revenue) ?? 'not reported'} · Profit ${formatFinancialAmount(financialsInr.profit) ?? 'not reported'}`
    }

    return `Revenue ${source.revenue ?? 'not reported'} ${source.unit ?? ''} · Profit ${source.profit ?? 'not reported'} ${source.unit ?? ''}`
  }

  if (source.form === 'Annual return') {
    return typeof source.shareholders === 'number'
      ? `${source.shareholders} shareholders reported`
      : 'Shareholder count not reported'
  }

  if (source.form === 'Director joined' || source.form === 'Director left') {
    return source.name ? source.name : 'Director name not reported'
  }

  if (source.form === 'Loan registered' || source.form === 'Loan repaid') {
    return [
      source.lender,
      typeof source.amount_inr === 'number'
        ? `₹${source.amount_inr.toLocaleString('en-IN')}`
        : null,
    ]
      .filter(Boolean)
      .join(' · ')
  }

  if (source.form === 'Share allotment') {
    return [
      typeof source.shares === 'number' ? `${source.shares.toLocaleString('en-IN')} shares` : null,
      typeof source.raised_inr === 'number'
        ? `₹${source.raised_inr.toLocaleString('en-IN')} raised`
        : null,
    ]
      .filter(Boolean)
      .join(' · ')
  }

  return source.form === 'Incorporation' ? 'Company incorporation record' : 'Filing record'
}

export function getRecordBadges(filing) {
  const badges = []

  if (filing.duplicateCandidate) {
    badges.push({ label: 'Duplicate candidate', tone: 'amber' })
  }

  if (filing.revision.groupId) {
    badges.push({
      label: filing.revision.isRevised ? 'Revised' : 'Prior version',
      tone: filing.revision.isRevised ? 'blue' : 'slate',
    })
  } else if (filing.revision.isRevised) {
    badges.push({ label: 'Revised', tone: 'blue' })
  }

  return badges
}
