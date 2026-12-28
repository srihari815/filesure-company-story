import { lazy, Suspense } from 'react'
import {
  formatFinancialYear,
} from './formatters.js'

const FinancialTrendPlot = lazy(() => import('./FinancialTrendPlot.jsx'))

function getFinancialYearStart(financialYear) {
  return Number(financialYear.slice(0, 4))
}

function getChartData(data) {
  const years = data.financialAnalysis.yearlyFinancials.map((yearly) => ({
    financialYear: yearly.financialYear,
    revenueInr: yearly.revenueInr,
    profitInr: yearly.profitInr,
    isMissing: false,
  }))

  for (const financialYear of data.missingAccountFinancialYears) {
    years.push({
      financialYear,
      revenueInr: null,
      profitInr: null,
      isMissing: true,
    })
  }

  return years.sort(
    (a, b) =>
      getFinancialYearStart(a.financialYear) -
      getFinancialYearStart(b.financialYear),
  )
}

function FinancialTrendChart({ data }) {
  const chartData = getChartData(data)

  if (chartData.length === 0) {
    return <div className="inline-empty-state">No yearly Accounts records to chart.</div>
  }

  return (
    <Suspense fallback={<div className="chart-loading" aria-label="Loading chart" />}>
      <FinancialTrendPlot chartData={chartData} />
    </Suspense>
  )
}

export function FinancialTrendSection({ data }) {
  const missingYears = data.missingAccountFinancialYears

  return (
    <section className="panel chart-panel" aria-labelledby="trend-title">
      <div className="panel-heading">
        <div>
          <p className="eyebrow">Financial trend</p>
          <h2 id="trend-title">Revenue and profit by year</h2>
          <p className="panel-subtitle">Normalized INR · primary reported filing per year</p>
        </div>
        <span className="chart-unit">₹ INR</span>
      </div>
      <FinancialTrendChart data={data} />
      <div className="chart-footnote">
        <span className="footnote-mark" aria-hidden="true">i</span>
        <span>
          Missing years are shown as gaps, not zero.
          {missingYears.length > 0 && ` No Accounts record: ${missingYears.map(formatFinancialYear).join(', ')}.`}
        </span>
      </div>
    </section>
  )
}
