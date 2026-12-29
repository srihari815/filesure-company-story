import { ChevronDown } from 'lucide-react'
import { formatFinancialAmount } from '../../domain/filings/formatFinancialAmount.js'
import { formatDate, formatFinancialYear, formatFilingType } from './formatters.js'

const COMMON_SOURCE_FIELDS = new Set(['id', 'form', 'filed', 'financial_year', 'unit'])
const ACCOUNT_VALUE_FIELDS = new Set(['revenue', 'profit'])

function formatFieldLabel(field) {
  const label = field.replace(/_inr$/i, ' (INR)').replace(/_/g, ' ')
  return label.replace(/\b[a-z]/g, (character) => character.toUpperCase())
}

function formatSourceFieldValue(value, field) {
  if (value === null || value === undefined) {
    return 'Not reported'
  }

  if (typeof value === 'number') {
    if (!Number.isFinite(value)) {
      return 'Not reported'
    }

    return field.endsWith('_inr')
      ? formatFinancialAmount(value) ?? 'Not reported'
      : new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 }).format(value)
  }

  if (typeof value === 'boolean') {
    return value ? 'Yes' : 'No'
  }

  if (Array.isArray(value)) {
    return value.length
      ? value.map((item) => formatSourceFieldValue(item, field)).join(', ')
      : 'None reported'
  }

  if (typeof value === 'object') {
    return Object.entries(value)
      .map(([key, item]) => `${formatFieldLabel(key)}: ${formatSourceFieldValue(item, key)}`)
      .join(' · ')
  }

  return String(value)
}

function DetailField({ label, value }) {
  return (
    <div className="filing-detail-field">
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  )
}

function FinancialDetail({ label, field, filing }) {
  const sourceValue = filing.source[field]
  const amountInr = filing.derived.financialsInr[field]
  const amount = formatFinancialAmount(amountInr)
  const hasSourceValue = typeof sourceValue === 'number' && Number.isFinite(sourceValue)
  const tone =
    typeof amountInr !== 'number'
      ? 'unavailable'
      : amountInr < 0
        ? 'negative'
        : amountInr > 0
          ? 'positive'
          : 'neutral'
  const status =
    typeof amountInr !== 'number'
      ? null
      : field === 'profit'
        ? amountInr < 0
          ? 'Loss'
          : amountInr > 0
            ? 'Profit'
            : 'Break-even'
        : amountInr < 0
          ? 'Negative reported value'
          : null

  return (
    <div className="filing-detail-field filing-financial-field">
      <dt>{label}</dt>
      <dd className={`filing-financial-value filing-financial-value-${tone}`}>
        {amount ?? (hasSourceValue ? 'Not normalized' : 'Not reported')}
        {status && <span className="filing-financial-status">{status}</span>}
      </dd>
      <span className="filing-source-value">
        Source value:{' '}
        {hasSourceValue
          ? `${String(sourceValue)} ${filing.source.unit ?? 'unit not reported'}`
          : 'Not reported'}
      </span>
    </div>
  )
}

export function FilingDetails({ filing, idPrefix }) {
  const { source } = filing
  const isAccounts = source.form === 'Accounts'
  const additionalFields = Object.entries(source).filter(
    ([field]) =>
      !COMMON_SOURCE_FIELDS.has(field) &&
      !(isAccounts && ACCOUNT_VALUE_FIELDS.has(field)),
  )
  const filingInfoId = `${idPrefix}-filing-info-${filing.index}`
  const financialInfoId = `${idPrefix}-financial-info-${filing.index}`
  const additionalInfoId = `${idPrefix}-additional-info-${filing.index}`

  return (
    <div className="filing-details-panel">
      <section className="filing-details-section" aria-labelledby={filingInfoId}>
        <h3 id={filingInfoId}>Filing Information</h3>
        <dl className="filing-details-grid">
          <DetailField label="Filing ID" value={source.id ?? 'Not reported'} />
          <DetailField label="Form Type" value={formatFilingType(source.form)} />
          <DetailField
            label="Filing Date"
            value={
              filing.derived.filedDate
                ? formatDate(filing.derived.filedDate, { month: 'long' })
                : 'Date unavailable'
            }
          />
          <DetailField
            label="Financial Year"
            value={formatFinancialYear(source.financial_year)}
          />
          {isAccounts && (
            <DetailField
              label="Original Reporting Unit"
              value={source.unit ?? 'Not reported'}
            />
          )}
        </dl>
      </section>

      {isAccounts && (
        <section className="filing-details-section" aria-labelledby={financialInfoId}>
          <h3 id={financialInfoId}>Financial Information</h3>
          <dl className="filing-details-grid filing-financial-grid">
            <FinancialDetail label="Revenue" field="revenue" filing={filing} />
            <FinancialDetail label="Profit / Loss" field="profit" filing={filing} />
          </dl>
        </section>
      )}

      {additionalFields.length > 0 && (
        <section className="filing-details-section" aria-labelledby={additionalInfoId}>
          <h3 id={additionalInfoId}>
            {isAccounts ? 'Additional Filing Details' : 'Filing Details'}
          </h3>
          <dl className="filing-details-grid">
            {additionalFields.map(([field, value]) => (
              <DetailField
                key={field}
                label={formatFieldLabel(field)}
                value={formatSourceFieldValue(value, field)}
              />
            ))}
          </dl>
        </section>
      )}

      <details className="disclosure original-source-disclosure">
        <summary>
          View Original JSON
          <ChevronDown size={14} aria-hidden="true" />
        </summary>
        <pre className="source-json">{JSON.stringify(source, null, 2)}</pre>
      </details>
    </div>
  )
}
