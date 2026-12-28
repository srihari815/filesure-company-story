import { ArrowUpRight, ChartNoAxesCombined, CircleDollarSign } from 'lucide-react'
import { formatDate, formatFinancialYear } from './formatters.js'

function formatMargin(margin) {
  return typeof margin?.percent === 'number' && Number.isFinite(margin.percent)
    ? `${margin.percent.toFixed(1)}%`
    : 'Not calculated'
}

function FinancialStat({ label, value, icon: Icon, tone }) {
  return (
    <article className={`financial-stat financial-stat-${tone}`}>
      <div className="financial-stat-top">
        <span className="financial-stat-icon" aria-hidden="true">
          <Icon size={18} />
        </span>
        <span className="financial-stat-label">{label}</span>
      </div>
      <p className="financial-stat-value">{value ?? 'Not reported'}</p>
    </article>
  )
}

export function FinancialOverview({ data }) {
  const years = data.financialAnalysis.yearlyFinancials
  const latest = years.length > 0 ? years[years.length - 1] : null
  const primary = latest?.primaryFiling
  const source = primary?.source
  const hasPrimary = Boolean(primary)

  return (
    <section id="financials" className="dashboard-section">
      <div className="section-heading">
        <div>
          <p className="eyebrow">Financial overview</p>
          <h2>Latest reported performance</h2>
        </div>
        {latest && (
          <span className="year-pill">
            <span className="year-pill-dot" aria-hidden="true" />
            {formatFinancialYear(latest.financialYear)}
          </span>
        )}
      </div>

      {!latest ? (
        <div className="inline-empty-state">No Accounts financial records are available.</div>
      ) : (
        <>
          <div className="financial-stats-grid">
            <FinancialStat
              label="Revenue"
              value={hasPrimary ? latest.revenueDisplay : null}
              icon={CircleDollarSign}
              tone="blue"
            />
            <FinancialStat
              label="Profit"
              value={hasPrimary ? latest.profitDisplay : null}
              icon={ChartNoAxesCombined}
              tone="teal"
            />
            <FinancialStat
              label="Profit margin"
              value={hasPrimary ? formatMargin(latest.profitMargin) : 'Not calculated'}
              icon={ArrowUpRight}
              tone="violet"
            />
          </div>

          <div className="financial-source-note">
            <span className="source-note-dot" aria-hidden="true" />
            {hasPrimary ? (
              <>
                Primary source: <strong>{source.id}</strong>
                <span aria-hidden="true">·</span>
                filed {formatDate(primary.derived.filedDate)}
                <span aria-hidden="true">·</span>
                reported in <strong>{source.unit ?? 'unit not reported'}</strong>
                {latest.selectionStatus === 'latest-revised-filing' && (
                  <span className="badge badge-blue">Revised filing selected</span>
                )}
              </>
            ) : (
              <>
                No primary filing selected: multiple Accounts filings for this year are
                ambiguous.
              </>
            )}
          </div>
        </>
      )}
    </section>
  )
}
