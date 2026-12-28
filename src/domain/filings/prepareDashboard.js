import { calculateFinancials } from './calculateFinancials.js'
import { detectFinancialAnomalies } from './detectFinancialAnomalies.js'
import { normalizeFilings } from './normalizeFilings.js'
import { isValidFinancialYear, validateFilings } from './validateFilings.js'

function stableSerialize(value) {
  if (Array.isArray(value)) {
    return `[${value.map(stableSerialize).join(',')}]`
  }

  if (value !== null && typeof value === 'object') {
    const entries = Object.keys(value)
      .sort()
      .map((key) => `${JSON.stringify(key)}:${stableSerialize(value[key])}`)
    return `{${entries.join(',')}}`
  }

  return JSON.stringify(value)
}

function sourceWithoutFiled(source) {
  const { filed: _filed, ...rest } = source
  return rest
}

function identifyDuplicateCandidates(filings) {
  const byId = new Map()

  for (const filing of filings) {
    if (typeof filing.source?.id !== 'string' || filing.source.id.trim() === '') {
      continue
    }

    const group = byId.get(filing.source.id) ?? []
    group.push(filing)
    byId.set(filing.source.id, group)
  }

  const candidates = []

  for (const [id, group] of byId) {
    if (group.length < 2) {
      continue
    }

    const first = group[0]
    const firstPayload =
      first.source && typeof first.source === 'object'
        ? stableSerialize(sourceWithoutFiled(first.source))
        : stableSerialize(first.source)
    const sameContentAndDate = group.every((filing) => {
      const payload =
        filing.source && typeof filing.source === 'object'
          ? stableSerialize(sourceWithoutFiled(filing.source))
          : stableSerialize(filing.source)

      return (
        filing.derived.filedDate !== null &&
        filing.derived.filedDate === first.derived.filedDate &&
        payload === firstPayload
      )
    })
    const groupId = `duplicate-${id}`

    for (const filing of group) {
      filing.duplicateCandidate = true
      filing.duplicateGroupId = groupId
      filing.warnings.push({
        code: sameContentAndDate ? 'duplicate-candidate' : 'duplicate-id-conflict',
        message: sameContentAndDate
          ? `Filing ID "${id}" occurs more than once with matching content and date. Records are preserved.`
          : `Filing ID "${id}" occurs more than once with differing content or dates. Records are preserved for review.`,
        recordIndex: filing.index,
        id,
      })
    }

    candidates.push({
      id,
      groupId,
      recordIndexes: group.map(({ index }) => index),
      match: sameContentAndDate ? 'matching-content-and-date' : 'id-conflict',
    })
  }

  return candidates
}

function identifyRevisedAccounts(filings) {
  const accountsByYear = new Map()
  const revisedAccountFilings = []

  for (const filing of filings) {
    if (filing.revision.isRevised) {
      revisedAccountFilings.push({
        id: filing.source?.id ?? null,
        financialYear: filing.source?.financial_year ?? null,
        recordIndex: filing.index,
      })
    }

    if (
      filing.source?.form !== 'Accounts' ||
      typeof filing.source?.financial_year !== 'string'
    ) {
      continue
    }

    const group = accountsByYear.get(filing.source.financial_year) ?? []
    group.push(filing)
    accountsByYear.set(filing.source.financial_year, group)
  }

  const revisionGroups = []

  for (const [financialYear, group] of accountsByYear) {
    if (group.length < 2 || !group.some(({ revision }) => revision.isRevised)) {
      continue
    }

    const groupId = `accounts-${financialYear}`
    const ordered = [...group].sort((a, b) => {
      if (a.derived.filedDate === null) return 1
      if (b.derived.filedDate === null) return -1
      return a.derived.filedDate.localeCompare(b.derived.filedDate)
    })

    for (const filing of group) {
      filing.revision.groupId = groupId
    }

    revisionGroups.push({
      groupId,
      financialYear,
      recordIndexes: ordered.map(({ index }) => index),
      revisedRecordIndexes: ordered
        .filter(({ revision }) => revision.isRevised)
        .map(({ index }) => index),
    })
  }

  return { revisionGroups, revisedAccountFilings }
}

function getAccountYearGaps(filings) {
  const startYears = filings
    .filter(
      (filing) =>
        filing.source?.form === 'Accounts' &&
        typeof filing.source?.financial_year === 'string' &&
        isValidFinancialYear(filing.source.financial_year),
    )
    .map((filing) => Number(filing.source.financial_year.slice(0, 4)))

  if (startYears.length < 2) {
    return []
  }

  const yearsPresent = new Set(startYears)
  const gaps = []
  const minYear = Math.min(...startYears)
  const maxYear = Math.max(...startYears)

  for (let year = minYear + 1; year < maxYear; year += 1) {
    if (!yearsPresent.has(year)) {
      gaps.push(`${year}-${String((year + 1) % 100).padStart(2, '0')}`)
    }
  }

  return gaps
}

function getFinancialDataQualityIssues(
  duplicateCandidates,
  missingAccountFinancialYears,
) {
  return [
    ...duplicateCandidates.map((candidate) => ({
      id: candidate.groupId,
      type: candidate.match === 'matching-content-and-date'
        ? 'duplicate-filing-candidate'
        : 'filing-id-conflict',
      classification: 'confirmed-data-condition',
      certainty: 'confirmed-in-source',
      recordIndexes: candidate.recordIndexes,
      reason:
        candidate.match === 'matching-content-and-date'
          ? 'Matching filing content and date are present more than once. This confirms duplicate-looking input rows, but not whether the repetition was intentional.'
          : 'The same filing ID appears on records with differing content or dates.',
    })),
    ...missingAccountFinancialYears.map((financialYear) => ({
      id: `missing-accounts-${financialYear}`,
      type: 'accounts-year-not-present',
      classification: 'confirmed-data-condition',
      certainty: 'confirmed-in-source',
      financialYear,
      reason: `No Accounts record for FY${financialYear} is present in this dataset; this does not establish a missed filing or zero activity.`,
    })),
  ]
}

export function prepareDashboard(dataset) {
  const validated = validateFilings(dataset)
  const filings = normalizeFilings(validated.records)
  const duplicateCandidates = identifyDuplicateCandidates(filings)
  const { revisionGroups, revisedAccountFilings } = identifyRevisedAccounts(filings)
  const missingAccountFinancialYears = getAccountYearGaps(filings)
  const financialDataQualityIssues = getFinancialDataQualityIssues(
    duplicateCandidates,
    missingAccountFinancialYears,
  )
  const { yearlyFinancials, unassignedAccountRecordIndexes } = calculateFinancials(
    filings,
    duplicateCandidates,
  )
  const financialAnomalies = detectFinancialAnomalies(yearlyFinancials)
  const warnings = [
    ...validated.warnings,
    ...filings.flatMap(({ warnings: recordWarnings }) => recordWarnings),
    ...missingAccountFinancialYears.map((financialYear) => ({
      code: 'missing-accounts-financial-year',
      message: `No Accounts record for FY${financialYear} is present in this dataset; this does not establish a missed filing or zero activity.`,
      recordIndex: null,
      id: null,
    })),
  ]

  return {
    company: validated.company,
    note: validated.note,
    source: validated.source,
    filings,
    duplicateCandidates,
    accountRevisionGroups: revisionGroups,
    revisedAccountFilings,
    missingAccountFinancialYears,
    financialAnalysis: {
      yearlyFinancials,
      anomalies: financialAnomalies,
      dataQualityIssues: financialDataQualityIssues,
      duplicateCandidates,
      accountRevisionGroups: revisionGroups,
      revisedAccountFilings,
      unassignedAccountRecordIndexes,
    },
    warnings,
    summary: {
      recordCount: filings.length,
      uniqueIdCount: new Set(
        filings
          .map(({ source }) => source?.id)
          .filter((id) => typeof id === 'string' && id.trim() !== ''),
      ).size,
      accountsRecordCount: filings.filter(({ source }) => source?.form === 'Accounts').length,
      distinctAccountsFinancialYearCount: new Set(
        filings
          .filter(
            ({ source }) =>
              source?.form === 'Accounts' && typeof source.financial_year === 'string',
          )
          .map(({ source }) => source.financial_year),
      ).size,
    },
  }
}
