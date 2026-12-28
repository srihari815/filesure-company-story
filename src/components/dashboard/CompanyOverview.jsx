import {
  Building2,
  CalendarDays,
  Files,
  UsersRound,
} from 'lucide-react'
import { formatDate, formatFinancialYear } from './formatters.js'

function getLatestAnnualReturn(filings) {
  return filings
    .filter(
      ({ source }) =>
        source.form === 'Annual return' &&
        typeof source.shareholders === 'number',
    )
    .slice()
    .sort((a, b) => (b.derived.filedDate ?? '').localeCompare(a.derived.filedDate ?? ''))[0]
}

function OverviewCard({ icon: Icon, label, value, detail, tone = 'blue' }) {
  return (
    <article className="overview-card">
      <div className={`metric-icon metric-icon-${tone}`} aria-hidden="true">
        <Icon size={19} strokeWidth={1.9} />
      </div>
      <p className="metric-label">{label}</p>
      <p className="metric-value">{value}</p>
      <p className="metric-detail">{detail}</p>
    </article>
  )
}

export function CompanyOverview({ data }) {
  const incorporation = data.filings.find(
    ({ source }) => source.form === 'Incorporation',
  )
  const latestAnnualReturn = getLatestAnnualReturn(data.filings)
  const shareholderValue =
    typeof latestAnnualReturn?.source.shareholders === 'number'
      ? latestAnnualReturn.source.shareholders.toLocaleString('en-IN')
      : 'Not reported'
  const shareholderDetail = latestAnnualReturn
    ? `As reported in ${formatFinancialYear(latestAnnualReturn.source.financial_year)} annual return`
    : 'No shareholder count in the provided filings'

  return (
    <section id="overview" className="dashboard-section">
      <div className="section-heading">
        <div>
          <p className="eyebrow">Company overview</p>
          <h2>At a glance</h2>
        </div>
        <span className="section-context">Based only on records in this dataset</span>
      </div>

      <div className="overview-grid">
        <OverviewCard
          icon={Building2}
          label="Incorporation record"
          value={incorporation ? formatDate(incorporation.derived.filedDate) : 'Not reported'}
          detail={
            incorporation
              ? `Filing ID ${incorporation.source.id} · filing date`
              : 'No incorporation record found'
          }
          tone="blue"
        />
        <OverviewCard
          icon={Files}
          label="Filing records"
          value={data.summary.recordCount.toLocaleString('en-IN')}
          detail={`${data.summary.uniqueIdCount.toLocaleString('en-IN')} distinct filing IDs`}
          tone="teal"
        />
        <OverviewCard
          icon={CalendarDays}
          label="Accounts financial years"
          value={data.summary.distinctAccountsFinancialYearCount.toLocaleString('en-IN')}
          detail="Distinct years represented by Accounts records"
          tone="violet"
        />
        <OverviewCard
          icon={UsersRound}
          label="Latest reported shareholders"
          value={shareholderValue}
          detail={shareholderDetail}
          tone="amber"
        />
      </div>
    </section>
  )
}
