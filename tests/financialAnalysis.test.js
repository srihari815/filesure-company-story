import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { formatFinancialAmount } from '../src/domain/filings/formatFinancialAmount.js'
import { prepareDashboard } from '../src/domain/filings/prepareDashboard.js'

const actualDataset = JSON.parse(
  readFileSync(new URL('../public/filings.json', import.meta.url), 'utf8'),
)

function makeAccountsDataset(filings) {
  return {
    company: 'Calculation Test Company',
    filings: filings.map((filing, index) => ({
      id: `TEST-${index + 1}`,
      form: 'Accounts',
      filed: `${filing.financial_year.slice(0, 4)}-10-30`,
      unit: 'rupees',
      ...filing,
    })),
  }
}

function getYear(analysis, financialYear) {
  return analysis.financialAnalysis.yearlyFinancials.find(
    (yearly) => yearly.financialYear === financialYear,
  )
}

test('formats finite INR values as rupees, lakhs, or crores without inventing zero', () => {
  assert.equal(formatFinancialAmount(18_400_000), '₹1.84 crore')
  assert.equal(formatFinancialAmount(1_840_000), '₹18.40 lakh')
  assert.equal(formatFinancialAmount(-310_000), '-₹3.10 lakh')
  assert.equal(formatFinancialAmount(99_999), '₹99,999.00')
  assert.equal(formatFinancialAmount(0), '₹0.00')
  assert.equal(formatFinancialAmount(null), null)
  assert.equal(formatFinancialAmount(Number.NaN), null)
})

test('calculates the actual dataset yearly figures and chooses the revised primary filing', () => {
  const analysis = prepareDashboard(actualDataset)
  const expectations = [
    ['2016-17', 1_840_000, -310_000],
    ['2017-18', 9_640_000, 410_000],
    ['2018-19', 21_470_000, 1_820_000],
    ['2019-20', 19_830_000, -2_260_000],
    ['2021-22', 41_290_000, 2_980_000],
    ['2022-23', 63_800_000, 5_400_000],
    ['2023-24', 891_000, 77_000],
    ['2024-25', 112_460_000, 10_230_000],
  ]

  for (const [financialYear, revenue, profit] of expectations) {
    const yearly = getYear(analysis, financialYear)
    assert.equal(yearly.revenueInr, revenue, `${financialYear} revenue`)
    assert.equal(yearly.profitInr, profit, `${financialYear} profit`)
  }

  const revisedYear = getYear(analysis, '2021-22')
  assert.equal(revisedYear.filings.length, 2)
  assert.equal(revisedYear.versions.length, 2)
  assert.equal(revisedYear.primaryFiling.source.id, 'S1171')
  assert.equal(revisedYear.selectionStatus, 'latest-revised-filing')
  assert.equal(getYear(analysis, '2017-18').revenueDisplay, '₹96.40 lakh')
  assert.equal(getYear(analysis, '2022-23').revenueDisplay, '₹6.38 crore')

  const unusualYear = getYear(analysis, '2023-24')
  const revenueAnomaly = analysis.financialAnalysis.anomalies.find(
    ({ type, financialYear }) =>
      type === 'revenue-movement' && financialYear === '2023-24',
  )
  assert.equal(unusualYear.filings[0].source.unit, 'lakhs')
  assert.equal(unusualYear.filings[0].source.revenue, 8.91)
  assert.ok(revenueAnomaly)
  assert.match(revenueAnomaly.message, /₹6\.38 crore/)
  assert.match(revenueAnomaly.message, /₹8\.91 lakh/)
  assert.match(revenueAnomaly.message, /-98\.6%/)
  assert.equal(revenueAnomaly.classification, 'possible-anomaly')
})

test('does not double-count exact duplicates and retains duplicate and revision metadata', () => {
  const analysis = prepareDashboard(actualDataset)
  const duplicateYear = getYear(analysis, '2018-19')
  const financialAnalysis = analysis.financialAnalysis

  assert.equal(duplicateYear.filings.length, 2)
  assert.equal(duplicateYear.versions.length, 1)
  assert.equal(duplicateYear.revenueInr, 21_470_000)
  assert.deepEqual(financialAnalysis.duplicateCandidates, analysis.duplicateCandidates)
  assert.deepEqual(
    financialAnalysis.accountRevisionGroups,
    analysis.accountRevisionGroups,
  )
  assert.ok(
    financialAnalysis.dataQualityIssues.some(
      ({ type, certainty }) =>
        type === 'duplicate-filing-candidate' && certainty === 'confirmed-in-source',
    ),
  )
  assert.ok(
    financialAnalysis.dataQualityIssues.some(
      ({ type, financialYear }) =>
        type === 'accounts-year-not-present' && financialYear === '2020-21',
    ),
  )
})

test('calculates margins and only compares directly adjacent financial years', () => {
  const analysis = prepareDashboard(actualDataset)
  const lossYear = getYear(analysis, '2016-17')
  const gapYear = getYear(analysis, '2021-22')
  const growthYear = getYear(analysis, '2022-23')
  const lossTransitionYear = getYear(analysis, '2019-20')

  assert.ok(Math.abs(lossYear.profitMargin.percent - (-310_000 / 1_840_000) * 100) < 1e-10)
  assert.equal(lossYear.profitMargin.status, 'available')
  assert.equal(lossTransitionYear.yearOverYear.profit.changeInr, -4_080_000)
  assert.ok(
    Math.abs(lossTransitionYear.yearOverYear.profit.changePercent - -224.17582418) <
      1e-6,
  )
  assert.equal(
    gapYear.yearOverYear.revenue.status,
    'unavailable-missing-adjacent-year',
  )
  assert.match(gapYear.yearOverYear.revenue.reason, /FY2020-21 is absent/)
  assert.equal(growthYear.yearOverYear.revenue.previousFinancialYear, '2021-22')
  assert.ok(Math.abs(growthYear.yearOverYear.revenue.changePercent - 54.51683119) < 1e-6)
  assert.equal(growthYear.yearOverYear.profit.changeInr, 2_420_000)
  assert.ok(Math.abs(growthYear.yearOverYear.profit.changePercent - 81.20805369) < 1e-6)
})

test('handles zero, negative, and missing values without unsafe percentage calculations', () => {
  const analysis = prepareDashboard(
    makeAccountsDataset([
      { financial_year: '2019-20', revenue: 0, profit: 0 },
      { financial_year: '2020-21', revenue: 100, profit: -10 },
      { financial_year: '2021-22', revenue: -200, profit: 20 },
      { financial_year: '2022-23', revenue: 300 },
      { financial_year: '2023-24', profit: 0 },
    ]),
  )
  const zeroRevenueYear = getYear(analysis, '2019-20')
  const followingYear = getYear(analysis, '2020-21')
  const negativeRevenueYear = getYear(analysis, '2021-22')
  const missingProfitYear = getYear(analysis, '2022-23')
  const missingRevenueYear = getYear(analysis, '2023-24')

  assert.equal(zeroRevenueYear.profitMargin.percent, null)
  assert.equal(zeroRevenueYear.profitMargin.status, 'unavailable-zero-revenue')
  assert.equal(followingYear.yearOverYear.revenue.changeInr, 100)
  assert.equal(followingYear.yearOverYear.revenue.changePercent, null)
  assert.equal(followingYear.yearOverYear.revenue.status, 'absolute-change-only')
  assert.equal(negativeRevenueYear.profitMargin.percent, -10)
  assert.equal(missingProfitYear.profitInr, null)
  assert.equal(missingProfitYear.profitMargin.percent, null)
  assert.equal(missingProfitYear.profitMargin.status, 'unavailable-missing-profit')
  assert.equal(missingRevenueYear.revenueInr, null)
  assert.equal(missingRevenueYear.profitMargin.status, 'unavailable-missing-revenue')
  assert.equal(
    missingRevenueYear.yearOverYear.revenue.status,
    'unavailable-missing-current-value',
  )
  assert.ok(
    analysis.financialAnalysis.anomalies.some(
      ({ type, financialYear }) =>
        type === 'negative-revenue' && financialYear === '2021-22',
    ),
  )
})

test('flags threshold movements and profit sign changes as possible anomalies with evidence', () => {
  const analysis = prepareDashboard(
    makeAccountsDataset([
      { financial_year: '2018-19', revenue: 1000, profit: -100 },
      { financial_year: '2019-20', revenue: 1490, profit: 100 },
      { financial_year: '2020-21', revenue: 2235, profit: 50 },
    ]),
  )
  const anomalies = analysis.financialAnalysis.anomalies
  const thresholdMovement = anomalies.find(
    ({ type, financialYear }) =>
      type === 'revenue-movement' && financialYear === '2020-21',
  )
  const signChange = anomalies.find(
    ({ type, financialYear }) =>
      type === 'profit-sign-change' && financialYear === '2019-20',
  )

  assert.equal(thresholdMovement.classification, 'possible-anomaly')
  assert.match(thresholdMovement.message, /FY2020-21/)
  assert.match(thresholdMovement.message, /₹1,490\.00/)
  assert.match(thresholdMovement.message, /₹2,235\.00/)
  assert.match(thresholdMovement.reason, /50% review threshold/)
  assert.equal(signChange.classification, 'possible-anomaly')
  assert.match(signChange.message, /-₹100\.00/)
  assert.match(signChange.message, /₹100\.00/)
  assert.equal(
    anomalies.some(
      ({ type, financialYear }) =>
        type === 'revenue-movement' && financialYear === '2019-20',
    ),
    false,
  )
  assert.equal(
    anomalies.some(
      ({ type, financialYear }) =>
        type === 'profit-movement' && financialYear === '2019-20',
    ),
    false,
  )
})

test('flags large changes in loss magnitude without presenting them as standard growth rates', () => {
  const analysis = prepareDashboard(
    makeAccountsDataset([
      { financial_year: '2019-20', revenue: 100, profit: -100 },
      { financial_year: '2020-21', revenue: 100, profit: -200 },
    ]),
  )
  const anomaly = analysis.financialAnalysis.anomalies.find(
    ({ type }) => type === 'profit-loss-magnitude-movement',
  )

  assert.equal(anomaly.classification, 'possible-anomaly')
  assert.equal(anomaly.figures.magnitudeChangePercent, 100)
  assert.match(anomaly.message, /loss magnitude increased by 100\.0%/)
})

test('does not select between conflicting same-year filings without revision evidence', () => {
  const analysis = prepareDashboard(
    makeAccountsDataset([
      { financial_year: '2021-22', revenue: 100, profit: 10 },
      { financial_year: '2021-22', revenue: 200, profit: 20 },
    ]),
  )
  const yearly = getYear(analysis, '2021-22')

  assert.equal(yearly.selectionStatus, 'ambiguous-multiple-filings')
  assert.equal(yearly.primaryFiling, null)
  assert.equal(yearly.revenueInr, null)
  assert.equal(yearly.profitInr, null)
})
