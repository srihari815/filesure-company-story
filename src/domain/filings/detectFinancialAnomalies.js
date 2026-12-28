import { formatFinancialAmount } from './formatFinancialAmount.js'

export const UNUSUAL_CHANGE_THRESHOLD_PERCENT = 50

function formatPercent(value) {
  return `${value > 0 ? '+' : ''}${value.toFixed(1)}%`
}

function makeMovementAnomaly(yearly, metric, displayName) {
  const change = yearly.yearOverYear[metric]

  if (
    change.status !== 'available' ||
    Math.abs(change.changePercent) < UNUSUAL_CHANGE_THRESHOLD_PERCENT
  ) {
    return null
  }

  const previousDisplay = formatFinancialAmount(change.previousValueInr)
  const currentDisplay = formatFinancialAmount(change.currentValueInr)
  const reason = `The ${displayName.toLowerCase()} changed by ${formatPercent(change.changePercent)}, exceeding the ${UNUSUAL_CHANGE_THRESHOLD_PERCENT}% review threshold.`

  return {
    id: `${metric}-movement-${yearly.financialYear}`,
    type: `${metric}-movement`,
    classification: 'possible-anomaly',
    financialYear: yearly.financialYear,
    previousFinancialYear: change.previousFinancialYear,
    figures: {
      previousInr: change.previousValueInr,
      currentInr: change.currentValueInr,
      changePercent: change.changePercent,
    },
    reason,
    message: `Possible anomaly for FY${yearly.financialYear}: ${displayName} moved from ${previousDisplay} in FY${change.previousFinancialYear} to ${currentDisplay} (${formatPercent(change.changePercent)}). ${reason} Review the source filing; no value or unit has been changed.`,
  }
}

function makeNegativeRevenueAnomaly(yearly) {
  if (yearly.revenueInr === null || yearly.revenueInr >= 0) {
    return null
  }

  const revenueDisplay = formatFinancialAmount(yearly.revenueInr)
  const reason = 'Revenue is negative, which warrants checking against the source filing and accounting context.'

  return {
    id: `negative-revenue-${yearly.financialYear}`,
    type: 'negative-revenue',
    classification: 'possible-anomaly',
    financialYear: yearly.financialYear,
    figures: { revenueInr: yearly.revenueInr },
    reason,
    message: `Possible anomaly for FY${yearly.financialYear}: reported revenue is ${revenueDisplay}. ${reason} The value has not been changed.`,
  }
}

function makeProfitSignChangeAnomaly(yearly, previousYearly) {
  if (
    yearly.profitInr === null ||
    previousYearly?.profitInr === null ||
    previousYearly === undefined ||
    !(
      (yearly.profitInr > 0 && previousYearly.profitInr < 0) ||
      (yearly.profitInr < 0 && previousYearly.profitInr > 0)
    )
  ) {
    return null
  }

  const previousDisplay = formatFinancialAmount(previousYearly.profitInr)
  const currentDisplay = formatFinancialAmount(yearly.profitInr)
  const reason = 'Profit changed sign between adjacent financial years.'

  return {
    id: `profit-sign-change-${yearly.financialYear}`,
    type: 'profit-sign-change',
    classification: 'possible-anomaly',
    financialYear: yearly.financialYear,
    previousFinancialYear: previousYearly.financialYear,
    figures: {
      previousInr: previousYearly.profitInr,
      currentInr: yearly.profitInr,
    },
    reason,
    message: `Possible anomaly for FY${yearly.financialYear}: profit changed from ${previousDisplay} in FY${previousYearly.financialYear} to ${currentDisplay}. ${reason} This may reflect a real loss/profit transition; review the source filing.`,
  }
}

function makeLossMagnitudeAnomaly(yearly, previousYearly) {
  if (
    yearly.profitInr === null ||
    previousYearly?.profitInr === null ||
    previousYearly === undefined ||
    yearly.profitInr > 0 ||
    previousYearly.profitInr >= 0
  ) {
    return null
  }

  const magnitudeChangePercent =
    ((Math.abs(yearly.profitInr) - Math.abs(previousYearly.profitInr)) /
      Math.abs(previousYearly.profitInr)) *
    100

  if (Math.abs(magnitudeChangePercent) < UNUSUAL_CHANGE_THRESHOLD_PERCENT) {
    return null
  }

  const previousDisplay = formatFinancialAmount(previousYearly.profitInr)
  const currentDisplay = formatFinancialAmount(yearly.profitInr)
  const direction = magnitudeChangePercent > 0 ? 'increased' : 'decreased'
  const reason = `The reported loss magnitude ${direction} by ${Math.abs(magnitudeChangePercent).toFixed(1)}%, exceeding the ${UNUSUAL_CHANGE_THRESHOLD_PERCENT}% review threshold.`

  return {
    id: `profit-loss-magnitude-${yearly.financialYear}`,
    type: 'profit-loss-magnitude-movement',
    classification: 'possible-anomaly',
    financialYear: yearly.financialYear,
    previousFinancialYear: previousYearly.financialYear,
    figures: {
      previousInr: previousYearly.profitInr,
      currentInr: yearly.profitInr,
      magnitudeChangePercent,
    },
    reason,
    message: `Possible anomaly for FY${yearly.financialYear}: profit moved from ${previousDisplay} in FY${previousYearly.financialYear} to ${currentDisplay}. ${reason} Review the source filing; no value has been changed.`,
  }
}

export function detectFinancialAnomalies(yearlyFinancials) {
  const byFinancialYear = new Map(
    yearlyFinancials.map((yearly) => [yearly.financialYear, yearly]),
  )
  const anomalies = []

  for (const yearly of yearlyFinancials) {
    const previousStartYear = yearly.startYear - 1
    const previousFinancialYear = `${previousStartYear}-${String(
      yearly.startYear % 100,
    ).padStart(2, '0')}`
    const previousYearly = byFinancialYear.get(previousFinancialYear)
    const signChange = makeProfitSignChangeAnomaly(yearly, previousYearly)

    const negativeRevenue = makeNegativeRevenueAnomaly(yearly)
    if (negativeRevenue) {
      anomalies.push(negativeRevenue)
    }

    for (const [metric, displayName] of [
      ['revenue', 'Revenue'],
      ['profit', 'Profit'],
    ]) {
      if (metric === 'profit' && signChange) {
        continue
      }

      const movement = makeMovementAnomaly(yearly, metric, displayName)
      if (movement) {
        anomalies.push(movement)
      }
    }

    if (signChange) {
      anomalies.push(signChange)
    }

    const lossMagnitudeMovement = makeLossMagnitudeAnomaly(yearly, previousYearly)
    if (lossMagnitudeMovement) {
      anomalies.push(lossMagnitudeMovement)
    }
  }

  return anomalies
}
