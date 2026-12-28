import { parseFilingDate } from './parseFilingDate.js'

const UNIT_TO_INR = {
  rupees: 1,
  lakhs: 100_000,
  crores: 10_000_000,
}

const DIRECT_INR_FIELDS = {
  capital_inr: 'capital',
  raised_inr: 'raised',
  amount_inr: 'amount',
}

function convertToInr(value, factor) {
  if (factor === 1) {
    return value
  }

  // Round derived conversions to paise to avoid exposing binary floating-point residue.
  return Math.round(value * factor * 100) / 100
}

function makeWarning(code, message, index, id) {
  return { code, message, recordIndex: index, id }
}

function normalizeOne(validatedRecord) {
  const { source, index, warnings: validationWarnings } = validatedRecord
  const warnings = [...validationWarnings]
  const isRecord = source !== null && typeof source === 'object' && !Array.isArray(source)
  const id = isRecord && typeof source.id === 'string' ? source.id : null
  const filedDate = parseFilingDate(isRecord ? source.filed : undefined)

  if (filedDate.error) {
    warnings.push(makeWarning('invalid-filed-date', filedDate.error, index, id))
  }

  const financialsInr = {}

  if (isRecord && source.form === 'Accounts') {
    const factor = UNIT_TO_INR[source.unit]

    for (const field of ['revenue', 'profit']) {
      if (Object.prototype.hasOwnProperty.call(source, field)) {
        financialsInr[field] =
          typeof source[field] === 'number' &&
          Number.isFinite(source[field]) &&
          factor !== undefined
            ? convertToInr(source[field], factor)
            : null
      }
    }
  }

  if (isRecord) {
    for (const [sourceField, normalizedField] of Object.entries(DIRECT_INR_FIELDS)) {
      if (Object.prototype.hasOwnProperty.call(source, sourceField)) {
        financialsInr[normalizedField] =
          typeof source[sourceField] === 'number' && Number.isFinite(source[sourceField])
            ? source[sourceField]
            : null
      }
    }
  }

  const isRevised =
    isRecord &&
    source.form === 'Accounts' &&
    typeof source.note === 'string' &&
    /^\s*revised\b/i.test(source.note)

  return {
    source,
    index,
    derived: {
      filedDate: filedDate.isoDate,
      filedDateFormat: filedDate.format,
      financialsInr,
    },
    warnings,
    duplicateCandidate: false,
    duplicateGroupId: null,
    revision: {
      isRevised,
      groupId: null,
    },
  }
}

export function normalizeFilings(validatedRecords) {
  // Derived values live beside the untouched source record; no source field is rewritten.
  return validatedRecords.map(normalizeOne)
}
