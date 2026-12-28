import { useCallback, useEffect, useState } from 'react'
import { loadFilings } from '../data/loadFilings.js'
import { prepareDashboard } from '../domain/filings/prepareDashboard.js'

function getErrorMessage(error) {
  return error instanceof Error
    ? error.message
    : 'An unexpected error occurred while preparing the filings dataset.'
}

export function useFilingsDataset() {
  const [reloadKey, setReloadKey] = useState(0)
  const [state, setState] = useState({
    status: 'loading',
    data: null,
    error: null,
  })

  const reload = useCallback(() => {
    setState({ status: 'loading', data: null, error: null })
    setReloadKey((key) => key + 1)
  }, [])

  useEffect(() => {
    const controller = new AbortController()

    loadFilings({ signal: controller.signal })
      .then(prepareDashboard)
      .then((data) => {
        if (!controller.signal.aborted) {
          setState({ status: 'success', data, error: null })
        }
      })
      .catch((error) => {
        if (!controller.signal.aborted) {
          setState({
            status: 'error',
            data: null,
            error: getErrorMessage(error),
          })
        }
      })

    return () => controller.abort()
  }, [reloadKey])

  return { ...state, reload }
}
