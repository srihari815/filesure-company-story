import assert from 'node:assert/strict'
import test from 'node:test'
import { formatDate, getAccountSummary } from '../src/components/dashboard/formatters.js'

test('formats filing dates with a long month name when requested', () => {
  assert.equal(formatDate('2017-10-28', { month: 'long' }), '28 October 2017')
})

test('uses normalized INR values in account summaries without mutating source values', () => {
  const source = {
    form: 'Accounts',
    revenue: 1840000,
    profit: -310000,
    unit: 'rupees',
  }
  const original = structuredClone(source)

  assert.equal(
    getAccountSummary(source, { revenue: 1840000, profit: -310000 }),
    'Revenue ₹18.40 lakh · Profit -₹3.10 lakh',
  )
  assert.deepEqual(source, original)
})
