import {
  AlertTriangle,
  BadgeCheck,
  GitCompareArrows,
  ShieldAlert,
} from 'lucide-react'
import { formatDate, formatFinancialYear } from './formatters.js'
import { formatFinancialAmount } from '../../domain/filings/formatFinancialAmount.js'

function DataQualityIssue({ issue, data }) {
  if (issue.type === 'accounts-year-not-present') {
    return (
      <article className="quality-item quality-item-confirmed">
        <span className="quality-icon quality-icon-slate" aria-hidden="true">
          <BadgeCheck size={17} />
        </span>
        <div className="quality-item-content">
          <div className="quality-item-title-row">
            <h3>{formatFinancialYear(issue.financialYear)} Accounts record not present</h3>
            <span className="badge badge-slate">Missing data</span>
          </div>
          <p>{issue.reason}</p>
        </div>
      </article>
    )
  }

  const records = issue.recordIndexes
    .map((index) => data.filings.find((filing) => filing.index === index))
    .filter(Boolean)
  const isExactDuplicate = issue.type === 'duplicate-filing-candidate'
  const heading = isExactDuplicate ? 'Duplicate candidate' : 'Filing ID conflict'

  return (
    <article className="quality-item quality-item-confirmed">
      <span className="quality-icon quality-icon-amber" aria-hidden="true">
        <AlertTriangle size={17} />
      </span>
      <div className="quality-item-content">
        <div className="quality-item-title-row">
          <h3>{heading} · {records[0]?.source.id ?? 'Filing ID unavailable'}</h3>
          <span className="badge badge-amber">Confirmed in file</span>
        </div>
        <p>{issue.reason}</p>
        <div className="quality-evidence">
          {records.map((filing) => (
            <span key={filing.index}>
              {filing.source.filed} · record {filing.index + 1}
            </span>
          ))}
        </div>
      </div>
    </article>
  )
}

function RevisionItem({ group, data }) {
  const records = group.recordIndexes
    .map((index) => data.filings.find((filing) => filing.index === index))
    .filter(Boolean)

  return (
    <article className="quality-item quality-item-revision">
      <span className="quality-icon quality-icon-blue" aria-hidden="true">
        <GitCompareArrows size={17} />
      </span>
      <div className="quality-item-content">
        <div className="quality-item-title-row">
          <h3>{formatFinancialYear(group.financialYear)} revised accounts</h3>
          <span className="badge badge-blue">Revision history</span>
        </div>
        <p>
          The later filing is marked Revised and is used for the latest-reported
          financial view. The earlier filing remains available below.
        </p>
        <div className="revision-versions">
          {records.map((filing) => {
            const source = filing.source
            const revenue = filing.derived.financialsInr.revenue
            const profit = filing.derived.financialsInr.profit

            return (
              <div className="revision-version" key={filing.index}>
                <span className={`version-marker ${filing.revision.isRevised ? 'version-marker-revised' : ''}`} />
                <div>
                  <strong>{filing.revision.isRevised ? 'Revised filing' : 'Earlier filing'}</strong>
                  <span>
                    {source.id} · filed {formatDate(filing.derived.filedDate)}
                  </span>
                  <span>
                    Revenue {formatFinancialAmount(revenue) ?? 'not reported'} · Profit{' '}
                    {formatFinancialAmount(profit) ?? 'not reported'} · reported in{' '}
                    {source.unit ?? 'unit not reported'}
                  </span>
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </article>
  )
}

export function DataQualityPanel({ data }) {
  const analysis = data.financialAnalysis
  const possibleAnomalies = analysis.anomalies
  const revisionGroups = analysis.accountRevisionGroups

  return (
    <section id="data-quality" className="panel quality-panel">
      <div className="panel-heading">
        <div>
          <p className="eyebrow">Data quality</p>
          <h2>Review notes</h2>
          <p className="panel-subtitle">
            Confirmed record conditions are separate from possible financial anomalies.
          </p>
        </div>
        <span className="panel-heading-icon panel-heading-icon-alert" aria-hidden="true">
          <ShieldAlert size={19} />
        </span>
      </div>

      <div className="quality-group">
        <h3 className="quality-group-title">In the provided records</h3>
        {analysis.dataQualityIssues.length === 0 ? (
          <p className="quality-empty">No duplicate candidates or account-year gaps were detected.</p>
        ) : (
          analysis.dataQualityIssues.map((issue) => (
            <DataQualityIssue key={issue.id} issue={issue} data={data} />
          ))
        )}
      </div>

      {revisionGroups.length > 0 && (
        <div className="quality-group">
          <h3 className="quality-group-title">Reported revisions</h3>
          {revisionGroups.map((group) => (
            <RevisionItem key={group.groupId} group={group} data={data} />
          ))}
        </div>
      )}

      <div className="quality-group">
        <div className="quality-group-title-row">
          <h3 className="quality-group-title">Possible financial anomalies</h3>
          <span className="badge badge-rose">{possibleAnomalies.length} for review</span>
        </div>
        {possibleAnomalies.length === 0 ? (
          <p className="quality-empty">No movements met the configured review rules.</p>
        ) : (
          <ul className="anomaly-list">
            {possibleAnomalies.map((anomaly) => (
              <li className="anomaly-item" key={anomaly.id}>
                <span className="anomaly-bullet" aria-hidden="true" />
                <div>
                  <span className="anomaly-label">
                    Possible anomaly · {formatFinancialYear(anomaly.financialYear)}
                  </span>
                  <p>{anomaly.message}</p>
                </div>
              </li>
            ))}
          </ul>
        )}
        <p className="quality-disclaimer">
          Movement flags use deterministic review rules. They do not prove an error
          and do not alter reported figures or units.
        </p>
      </div>
    </section>
  )
}
