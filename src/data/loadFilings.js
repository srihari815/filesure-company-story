export async function loadFilings({ signal } = {}) {
  let response

  try {
    response = await fetch('/filings.json', { signal })
  } catch (error) {
    if (signal?.aborted || error?.name === 'AbortError') {
      throw error
    }

    const detail = error instanceof Error ? ` ${error.message}` : ''
    throw new Error(`Unable to fetch /filings.json.${detail}`)
  }

  if (!response.ok) {
    throw new Error(
      `Unable to load /filings.json: HTTP ${response.status}${response.statusText ? ` ${response.statusText}` : ''}.`,
    )
  }

  let body

  try {
    body = await response.text()
  } catch (error) {
    const detail = error instanceof Error ? ` ${error.message}` : ''
    throw new Error(`Unable to read the response from /filings.json.${detail}`)
  }

  try {
    return JSON.parse(body)
  } catch {
    throw new Error('/filings.json is not valid JSON.')
  }
}
