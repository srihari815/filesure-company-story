import { useMemo, useState } from 'react'
import { ChevronDown, FileSearch, SlidersHorizontal } from 'lucide-react'
import {
  formatDate,
  formatFinancialYear,
  formatFilingType,
  getAccountSummary,
  getRecordBadges,
} from './formatters.js'
import { FilingDetails } from './FilingDetails.jsx'

function RecordBadges({ filing }) {
  const badges = getRecordBadges(filing)

  if (badges.length === 0) {
    return null
  }

  return (
    <div className="record-badges">
      {badges.map((badge) => (
        <span className={`badge badge-${badge.tone}`} key={badge.label}>
          {badge.label}
        </span>
      ))}
    </div>
  )
}

function FilingRecord({ filing }) {
  const { source } = filing

  return (
    <article className="filing-record">
      <div className="filing-record-main">
        <div className="filing-record-type">
          <span className="filing-record-icon" aria-hidden="true">
            <FileSearch size={16} />
          </span>
          <div>
            <strong>{formatFilingType(source.form)}</strong>
            <span className="filing-record-summary">
              {getAccountSummary(source, filing.derived.financialsInr)}
            </span>
          </div>
        </div>
        <div className="filing-record-cell filing-record-year">
          <span className="mobile-cell-label">Financial year</span>
          {formatFinancialYear(source.financial_year)}
        </div>
        <div className="filing-record-cell">
          <span className="mobile-cell-label">Filed date</span>
          <span>{formatDate(filing.derived.filedDate)}</span>
          {filing.derived.filedDateFormat === 'day-month-year' && (
            <span className="raw-date">Source: {source.filed}</span>
          )}
        </div>
        <div className="filing-record-id">
          <span className="mobile-cell-label">Filing ID</span>
          <code>{source.id ?? 'Not reported'}</code>
          <RecordBadges filing={filing} />
        </div>
      </div>
      <details className="disclosure filing-disclosure">
        <summary
          aria-label={`View details for ${formatFilingType(source.form)} filing ${source.id ?? 'without an ID'}`}
        >
          View filing details
          <ChevronDown size={15} aria-hidden="true" />
        </summary>
        <FilingDetails filing={filing} idPrefix="register" />
      </details>
    </article>
  )
}

export function FilingRecords({ filings }) {
  const [typeFilter, setTypeFilter] = useState('all')
  const [yearFilter, setYearFilter] = useState('all')

  const { filingTypes, financialYears } = useMemo(() => {
    const types = [...new Set(filings.map(({ source }) => source.form).filter(Boolean))]
      .sort((a, b) => a.localeCompare(b))
    const years = [
      ...new Set(
        filings
          .map(({ source }) => source.financial_year)
          .filter((year) => typeof year === 'string' && year.length > 0),
      ),
    ].sort((a, b) => b.localeCompare(a))

    return { filingTypes: types, financialYears: years }
  }, [filings])

  const filteredFilings = useMemo(
    () =>
      filings
        .filter(
          ({ source }) =>
            (typeFilter === 'all' || source.form === typeFilter) &&
            (yearFilter === 'all' || source.financial_year === yearFilter),
        )
        .slice()
        .sort((a, b) => {
          const dateOrder = (b.derived.filedDate ?? '').localeCompare(a.derived.filedDate ?? '')
          return dateOrder || a.index - b.index
        }),
    [filings, typeFilter, yearFilter],
  )

  return (
    <section id="filings" className="panel filings-panel">
      <div className="panel-heading filings-heading">
        <div>
          <p className="eyebrow">Source records</p>
          <h2>Filing register</h2>
          <p className="panel-subtitle">
            Original records are retained, including duplicates and earlier revisions.
          </p>
        </div>
        <span className="panel-heading-icon" aria-hidden="true">
          <SlidersHorizontal size={19} />
        </span>
      </div>

      <div className="filing-filters">
        <label className="filter-field">
          <span>Filing type</span>
          <select
            value={typeFilter}
            onChange={(event) => setTypeFilter(event.target.value)}
            aria-label="Filter filings by type"
          >
            <option value="all">All filing types</option>
            {filingTypes.map((type) => (
              <option value={type} key={type}>
                {formatFilingType(type)}
              </option>
            ))}
          </select>
        </label>
        <label className="filter-field">
          <span>Financial year</span>
          <select
            value={yearFilter}
            onChange={(event) => setYearFilter(event.target.value)}
            aria-label="Filter filings by financial year"
          >
            <option value="all">All financial years</option>
            {financialYears.map((year) => (
              <option value={year} key={year}>
                {formatFinancialYear(year)}
              </option>
            ))}
          </select>
        </label>
        <p className="filter-result" aria-live="polite">
          {filteredFilings.length} of {filings.length} records
        </p>
      </div>

      {filteredFilings.length === 0 ? (
        <div className="inline-empty-state">
          No records match these filters. Choose a different filing type or year.
        </div>
      ) : (
        <div className="filing-list">
          {filteredFilings.map((filing) => (
            <FilingRecord key={`${filing.index}-${filing.source.id}`} filing={filing} />
          ))}
        </div>
      )}
    </section>
  )
}
