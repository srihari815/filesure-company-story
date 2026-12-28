import { formatFinancialAmount } from './formatFinancialAmount.js'
import { isValidFinancialYear } from './validateFilings.js'

function getFinancialYearStart(financialYear) {
  if (!isValidFinancialYear(financialYear)) {
    return null
  }

  return Number(financialYear.slice(0, 4))
}

function getDuplicateIndexes(duplicateCandidates) {
  const indexes = new Set()

  for (const candidate of duplicateCandidates) {
    if (candidate.match !== 'matching-content-and-date') {
      continue
    }

    // Keep the first copy for calculations; all source records remain on the year row.
    for (const index of candidate.recordIndexes.slice(1)) {
      indexes.add(index)
    }
  }

  return indexes
}

function selectPrimaryFiling(versions) {
  if (versions.length === 1) {
    return {
      primaryFiling: versions[0],
      selectionStatus: 'single-filing',
    }
  }

  const latestDate = versions.reduce((latest, filing) => {
    const filedDate = filing.derived.filedDate
    return filedDate !== null && (latest === null || filedDate > latest)
      ? filedDate
      : latest
  }, null)

  const latestFilings = versions.filter(
    (filing) => filing.derived.filedDate !== null && filing.derived.filedDate === latestDate,
  )

  if (
    latestFilings.length === 1 &&
    latestFilings[0].revision.isRevised &&
    versions.every(
      (filing) =>
        filing === latestFilings[0] ||
        (filing.derived.filedDate !== null && filing.derived.filedDate < latestDate),
    )
  ) {
    return {
      primaryFiling: latestFilings[0],
      selectionStatus: 'latest-revised-filing',
    }
  }

  return {
    primaryFiling: null,
    selectionStatus: 'ambiguous-multiple-filings',
  }
}

function readAmount(filing, field) {
  const amount = filing?.derived.financialsInr[field]
  return typeof amount === 'number' && Number.isFinite(amount) ? amount : null
}

function calculateProfitMargin(revenueInr, profitInr) {
  if (revenueInr === null) {
    return { percent: null, status: 'unavailable-missing-revenue' }
  }

  if (revenueInr === 0) {
    return { percent: null, status: 'unavailable-zero-revenue' }
  }

  if (profitInr === null) {
    return { percent: null, status: 'unavailable-missing-profit' }
  }

  return {
    percent: (profitInr / revenueInr) * 100,
    status: revenueInr < 0 ? 'available-negative-revenue' : 'available',
  }
}

function calculateMetricChange(currentValue, previousValue, previousFinancialYear) {
  if (currentValue === null) {
    return {
      status: 'unavailable-missing-current-value',
      previousFinancialYear,
      currentValueInr: null,
      previousValueInr: previousValue,
      changeInr: null,
      changePercent: null,
      reason: 'The current filing does not contain a usable value for this metric.',
    }
  }

  if (previousValue === null) {
    return {
      status: 'unavailable-missing-previous-value',
      previousFinancialYear,
      currentValueInr: currentValue,
      previousValueInr: null,
      changeInr: null,
      changePercent: null,
      reason: `FY${previousFinancialYear} does not contain a usable value for this metric.`,
    }
  }

  const changeInr = currentValue - previousValue

  if (previousValue <= 0) {
    return {
      status: 'absolute-change-only',
      previousFinancialYear,
      currentValueInr: currentValue,
      previousValueInr: previousValue,
      changeInr,
      changePercent: null,
      changeDisplay: formatFinancialAmount(changeInr),
      reason:
        'Percentage change is omitted because the previous value is zero or negative; the absolute change is retained.',
    }
  }

  const changePercent = (changeInr / previousValue) * 100

  return {
    status: 'available',
    previousFinancialYear,
    currentValueInr: currentValue,
    previousValueInr: previousValue,
    changeInr,
    changePercent,
    changeDisplay: formatFinancialAmount(changeInr),
    changePercentDisplay: `${changePercent > 0 ? '+' : ''}${changePercent.toFixed(1)}%`,
    reason: null,
  }
}

function makeUnavailableYearOverYear(reason, status, previousFinancialYear = null) {
  const unavailable = (metric) => ({
    status,
    previousFinancialYear,
    currentValueInr: null,
    previousValueInr: null,
    changeInr: null,
    changePercent: null,
    reason: `${metric}: ${reason}`,
  })

  return {
    revenue: unavailable('Revenue comparison unavailable'),
    profit: unavailable('Profit comparison unavailable'),
  }
}

function attachYearOverYear(yearlyFinancials) {
  const byStartYear = new Map(
    yearlyFinancials.map((yearly) => [yearly.startYear, yearly]),
  )

  return yearlyFinancials.map((yearly, index) => {
    const expectedPreviousStartYear = yearly.startYear - 1
    const expectedPreviousFinancialYear = `${expectedPreviousStartYear}-${String(
      yearly.startYear % 100,
    ).padStart(2, '0')}`
    const previous = byStartYear.get(expectedPreviousStartYear)

    if (!previous) {
      const reason =
        index === 0
          ? 'No earlier Accounts financial year is available in this dataset.'
          : `FY${expectedPreviousFinancialYear} is absent from this dataset; a non-adjacent year is not used as the comparison baseline.`

      return {
        ...yearly,
        yearOverYear: makeUnavailableYearOverYear(
          reason,
          index === 0 ? 'unavailable-no-prior-year' : 'unavailable-missing-adjacent-year',
          expectedPreviousFinancialYear,
        ),
      }
    }

    return {
      ...yearly,
      yearOverYear: {
        revenue: calculateMetricChange(
          yearly.revenueInr,
          previous.revenueInr,
          previous.financialYear,
        ),
        profit: calculateMetricChange(
          yearly.profitInr,
          previous.profitInr,
          previous.financialYear,
        ),
      },
    }
  })
}

export function calculateFinancials(filings, duplicateCandidates = []) {
  const duplicateIndexes = getDuplicateIndexes(duplicateCandidates)
  const accountFilings = filings.filter(({ source }) => source?.form === 'Accounts')
  const unassignedAccountFilings = accountFilings.filter(
    ({ source }) =>
      typeof source.financial_year !== 'string' ||
      !isValidFinancialYear(source.financial_year),
  )
  const byFinancialYear = new Map()

  for (const filing of accountFilings) {
    const financialYear = filing.source.financial_year
    if (typeof financialYear !== 'string' || !isValidFinancialYear(financialYear)) {
      continue
    }

    const group = byFinancialYear.get(financialYear) ?? []
    group.push(filing)
    byFinancialYear.set(financialYear, group)
  }

  const sortedYears = [...byFinancialYear.keys()].sort(
    (left, right) => getFinancialYearStart(left) - getFinancialYearStart(right),
  )
  const yearlyFinancials = sortedYears.map((financialYear) => {
    const allFilings = byFinancialYear.get(financialYear)
    const duplicateRecordIndexes = allFilings
      .filter(({ index }) => duplicateIndexes.has(index))
      .map(({ index }) => index)
    const versions = allFilings.filter(({ index }) => !duplicateIndexes.has(index))
    const { primaryFiling, selectionStatus } = selectPrimaryFiling(versions)
    const revenueInr = readAmount(primaryFiling, 'revenue')
    const profitInr = readAmount(primaryFiling, 'profit')

    return {
      financialYear,
      startYear: getFinancialYearStart(financialYear),
      filings: allFilings,
      versions,
      duplicateRecordIndexes,
      primaryFiling,
      primaryFilingIndex: primaryFiling?.index ?? null,
      selectionStatus,
      revenueInr,
      revenueDisplay: formatFinancialAmount(revenueInr),
      profitInr,
      profitDisplay: formatFinancialAmount(profitInr),
      profitMargin: calculateProfitMargin(revenueInr, profitInr),
      yearOverYear: null,
    }
  })

  return {
    yearlyFinancials: attachYearOverYear(yearlyFinancials),
    unassignedAccountRecordIndexes: unassignedAccountFilings.map(({ index }) => index),
  }
}
