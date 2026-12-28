const ACCOUNT_UNITS = new Set(['rupees', 'lakhs', 'crores'])
const INR_FIELDS = ['capital_inr', 'raised_inr', 'amount_inr']

function hasOwn(value, key) {
  return Object.prototype.hasOwnProperty.call(value, key)
}

function isPlainRecord(value) {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    return false
  }

  const prototype = Object.getPrototypeOf(value)
  return prototype === Object.prototype || prototype === null
}

function makeWarning(code, message, index = null, id = null) {
  return { code, message, recordIndex: index, id }
}

function validateRecord(source, index) {
  const id = isPlainRecord(source) && typeof source.id === 'string' ? source.id : null
  const warnings = []

  if (!isPlainRecord(source)) {
    warnings.push(
      makeWarning(
        'invalid-record',
        'Filing must be a JSON object; the original array entry was preserved.',
        index,
      ),
    )
    return { source, index, warnings }
  }

  for (const field of ['id', 'form', 'filed']) {
    if (typeof source[field] !== 'string' || source[field].trim() === '') {
      warnings.push(
        makeWarning(
          `invalid-${field}`,
          `Filing field "${field}" must be a non-empty string.`,
          index,
          id,
        ),
      )
    }
  }

  if (!hasOwn(source, 'financial_year')) {
    warnings.push(
      makeWarning(
        'missing-financial-year-field',
        'Filing does not contain the financial_year field.',
        index,
        id,
      ),
    )
  } else if (source.financial_year !== null && typeof source.financial_year !== 'string') {
    warnings.push(
      makeWarning(
        'invalid-financial-year',
        'financial_year must be a string or null.',
        index,
        id,
      ),
    )
  }

  if (source.form === 'Accounts') {
    if (typeof source.financial_year !== 'string' || source.financial_year.trim() === '') {
      warnings.push(
        makeWarning(
          'accounts-missing-financial-year',
          'Accounts filing has no usable financial year.',
          index,
          id,
        ),
      )
    } else if (!isValidFinancialYear(source.financial_year)) {
      warnings.push(
        makeWarning(
          'invalid-financial-year-format',
          `Accounts financial year "${source.financial_year}" is not in YYYY-YY form.`,
          index,
          id,
        ),
      )
    }

    for (const field of ['revenue', 'profit']) {
      if (typeof source[field] !== 'number' || !Number.isFinite(source[field])) {
        warnings.push(
          makeWarning(
            `invalid-${field}`,
            `Accounts field "${field}" must be a finite number.`,
            index,
            id,
          ),
        )
      }
    }

    if (!ACCOUNT_UNITS.has(source.unit)) {
      warnings.push(
        makeWarning(
          'unknown-account-unit',
          `Accounts unit "${String(source.unit)}" is not recognized; financial values will not be converted.`,
          index,
          id,
        ),
      )
    }
  }

  for (const field of INR_FIELDS) {
    if (
      hasOwn(source, field) &&
      (typeof source[field] !== 'number' || !Number.isFinite(source[field]))
    ) {
      warnings.push(
        makeWarning(
          `invalid-${field}`,
          `Filing field "${field}" must be a finite number when present.`,
          index,
          id,
        ),
      )
    }
  }

  return { source, index, warnings }
}

export function isValidFinancialYear(value) {
  const match = /^(\d{4})-(\d{2})$/.exec(value)
  if (!match) {
    return false
  }

  const startYear = Number(match[1])
  const endYearSuffix = Number(match[2])
  return startYear > 0 && (startYear + 1) % 100 === endYearSuffix
}

export class DatasetValidationError extends Error {
  constructor(message) {
    super(message)
    this.name = 'DatasetValidationError'
  }
}

export function validateFilings(dataset) {
  if (!isPlainRecord(dataset)) {
    throw new DatasetValidationError(
      'The filings dataset must be a JSON object at the top level.',
    )
  }

  if (typeof dataset.company !== 'string' || dataset.company.trim() === '') {
    throw new DatasetValidationError(
      'The filings dataset must contain a non-empty company name.',
    )
  }

  if (!Array.isArray(dataset.filings)) {
    throw new DatasetValidationError(
      'The filings dataset must contain a filings array.',
    )
  }

  const warnings = []
  if (hasOwn(dataset, 'note') && typeof dataset.note !== 'string') {
    warnings.push(
      makeWarning('invalid-source-note', 'Dataset note must be a string when present.'),
    )
  }

  return {
    source: dataset,
    company: dataset.company,
    note: typeof dataset.note === 'string' ? dataset.note : null,
    records: dataset.filings.map(validateRecord),
    warnings,
  }
}
