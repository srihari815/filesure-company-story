import { CalendarClock, ChevronDown, FileText } from 'lucide-react'
import { formatDate, formatFinancialYear, formatFilingType, getAccountSummary } from './formatters.js'
import { FilingDetails } from './FilingDetails.jsx'

function TimelineEvent({ filing }) {
  const { source } = filing

  return (
    <li className="timeline-item">
      <span className="timeline-marker" aria-hidden="true">
        <FileText size={15} />
      </span>
      <div className="timeline-event">
        <div className="timeline-event-top">
          <span className="timeline-date">{formatDate(filing.derived.filedDate)}</span>
          {source.financial_year && (
            <span className="timeline-year">{formatFinancialYear(source.financial_year)}</span>
          )}
        </div>
        <h3>{formatFilingType(source.form)}</h3>
        <p className="timeline-summary">
          {getAccountSummary(source, filing.derived.financialsInr)}
        </p>
        <details className="disclosure timeline-disclosure">
          <summary
            aria-label={`View details for ${formatFilingType(source.form)} filing ${source.id ?? 'without an ID'}`}
          >
            View event details
            <ChevronDown size={14} aria-hidden="true" />
          </summary>
          <FilingDetails filing={filing} idPrefix="timeline" />
        </details>
      </div>
    </li>
  )
}

export function CompanyTimeline({ filings }) {
  const chronologicalFilings = filings
    .slice()
    .sort((a, b) => {
      const dateOrder = (a.derived.filedDate ?? '').localeCompare(b.derived.filedDate ?? '')
      return dateOrder || a.index - b.index
    })

  return (
    <section id="timeline" className="panel timeline-panel">
      <div className="panel-heading">
        <div>
          <p className="eyebrow">Company timeline</p>
          <h2>Filing activity</h2>
          <p className="panel-subtitle">Ordered by filing date · dates are not necessarily event-effective dates</p>
        </div>
        <span className="panel-heading-icon" aria-hidden="true">
          <CalendarClock size={19} />
        </span>
      </div>

      {chronologicalFilings.length === 0 ? (
        <div className="inline-empty-state">No filing events are available.</div>
      ) : (
        <ol className="timeline-list">
          {chronologicalFilings.map((filing) => (
            <TimelineEvent key={`${filing.index}-${filing.source.id}`} filing={filing} />
          ))}
        </ol>
      )}
    </section>
  )
}
