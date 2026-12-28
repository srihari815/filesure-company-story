function isValidCalendarDate(year, month, day) {
  if (year < 1 || month < 1 || month > 12 || day < 1) {
    return false
  }

  const isLeapYear = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0)
  const daysInMonth = [
    31,
    isLeapYear ? 29 : 28,
    31,
    30,
    31,
    30,
    31,
    31,
    30,
    31,
    30,
    31,
  ]

  return day <= daysInMonth[month - 1]
}

function toIsoDate(year, month, day) {
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}

export function parseFilingDate(value) {
  if (typeof value !== 'string') {
    return {
      isoDate: null,
      format: null,
      error: 'Filing date must be a string.',
    }
  }

  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  if (isoMatch) {
    const [, yearText, monthText, dayText] = isoMatch
    const year = Number(yearText)
    const month = Number(monthText)
    const day = Number(dayText)

    if (isValidCalendarDate(year, month, day)) {
      return { isoDate: toIsoDate(year, month, day), format: 'iso', error: null }
    }
  }

  const dayMonthYearMatch = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value)
  if (dayMonthYearMatch) {
    const [, dayText, monthText, yearText] = dayMonthYearMatch
    const year = Number(yearText)
    const month = Number(monthText)
    const day = Number(dayText)

    if (isValidCalendarDate(year, month, day)) {
      return {
        isoDate: toIsoDate(year, month, day),
        format: 'day-month-year',
        error: null,
      }
    }
  }

  return {
    isoDate: null,
    format: null,
    error: 'Filing date must be a valid YYYY-MM-DD or DD/MM/YYYY date.',
  }
}
