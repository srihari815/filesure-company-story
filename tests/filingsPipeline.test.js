import assert from 'node:assert/strict'
import { test } from 'node:test'
import { loadFilings } from '../src/data/loadFilings.js'
import { parseFilingDate } from '../src/domain/filings/parseFilingDate.js'
import { prepareDashboard } from '../src/domain/filings/prepareDashboard.js'
import {
  DatasetValidationError,
  validateFilings,
} from '../src/domain/filings/validateFilings.js'

function makeDataset() {
  const firstDuplicate = {
    id: 'S1081',
    form: 'Accounts',
    filed: '29/10/2019',
    financial_year: '2018-19',
    unit: 'lakhs',
    revenue: 214.7,
    profit: 18.2,
    future_field: { retained: true },
  }

  return {
    note: 'Company and figures are fictional.',
    company: 'Example Company Private Limited',
    filings: [
      firstDuplicate,
      { ...firstDuplicate, filed: '2019-10-29' },
      {
        id: 'S1129',
        form: 'Accounts',
        filed: '2021-01-12',
        financial_year: '2019-20',
        unit: 'lakhs',
        revenue: 198.3,
        profit: -22.6,
      },
      {
        id: 'S1166',
        form: 'Accounts',
        filed: '2022-10-27',
        financial_year: '2021-22',
        unit: 'lakhs',
        revenue: 402.9,
        profit: 31.5,
      },
      {
        id: 'S1171',
        form: 'Accounts',
        filed: '2022-12-15',
        financial_year: '2021-22',
        unit: 'lakhs',
        revenue: 412.9,
        profit: 29.8,
        note: 'Revised',
      },
    ],
  }
}

test('parses only valid ISO and day/month/year dates', () => {
  assert.deepEqual(parseFilingDate('2020-02-29'), {
    isoDate: '2020-02-29',
    format: 'iso',
    error: null,
  })
  assert.equal(parseFilingDate('29/10/2019').isoDate, '2019-10-29')
  assert.equal(parseFilingDate('2023-02-29').isoDate, null)
  assert.equal(parseFilingDate('10/29/2019').isoDate, null)
})

test('preserves source records and builds normalized duplicate and revision metadata', () => {
  const dataset = makeDataset()
  const prepared = prepareDashboard(dataset)

  assert.equal(prepared.filings[0].source, dataset.filings[0])
  assert.deepEqual(prepared.filings[0].source.future_field, { retained: true })
  assert.equal(prepared.filings[0].derived.filedDate, '2019-10-29')
  assert.equal(prepared.filings[0].derived.financialsInr.revenue, 21_470_000)
  assert.equal(prepared.duplicateCandidates[0].id, 'S1081')
  assert.equal(prepared.duplicateCandidates[0].match, 'matching-content-and-date')
  assert.deepEqual(prepared.missingAccountFinancialYears, ['2020-21'])
  assert.equal(prepared.accountRevisionGroups[0].financialYear, '2021-22')
  assert.deepEqual(prepared.accountRevisionGroups[0].recordIndexes, [3, 4])
  assert.equal(prepared.filings[4].revision.isRevised, true)
  assert.equal(prepared.filings[3].source.note, undefined)
  assert.match(prepared.note, /fictional/)
})

test('does not convert unsupported account units or treat missing values as zero', () => {
  const dataset = makeDataset()
  dataset.filings[0].unit = 'unknown'
  delete dataset.filings[0].profit

  const prepared = prepareDashboard(dataset)
  const first = prepared.filings[0]

  assert.equal(first.derived.financialsInr.revenue, null)
  assert.equal(first.derived.financialsInr.profit, undefined)
  assert.equal(first.source.revenue, 214.7)
  assert.ok(first.warnings.some(({ code }) => code === 'unknown-account-unit'))
  assert.ok(first.warnings.some(({ code }) => code === 'invalid-profit'))
})

test('rejects invalid dataset roots but retains malformed records as warnings', () => {
  assert.throws(() => validateFilings([]), DatasetValidationError)
  assert.throws(
    () => validateFilings({ company: 'Example', filings: {} }),
    DatasetValidationError,
  )

  const prepared = prepareDashboard({
    company: 'Example',
    filings: [null],
  })
  assert.equal(prepared.filings[0].source, null)
  assert.ok(prepared.filings[0].warnings.some(({ code }) => code === 'invalid-record'))
})

test('loads JSON and reports HTTP, malformed JSON, and network failures', async (context) => {
  const originalFetch = globalThis.fetch

  context.after(() => {
    globalThis.fetch = originalFetch
  })

  globalThis.fetch = async () => new Response('{"ok":true}', { status: 200 })
  assert.deepEqual(await loadFilings(), { ok: true })

  globalThis.fetch = async () =>
    new Response('', { status: 404, statusText: 'Not Found' })
  await assert.rejects(loadFilings(), /HTTP 404/)

  globalThis.fetch = async () => new Response('{bad json', { status: 200 })
  await assert.rejects(loadFilings(), /not valid JSON/)

  globalThis.fetch = async () => {
    throw new Error('offline')
  }
  await assert.rejects(loadFilings(), /Unable to fetch/)
})
