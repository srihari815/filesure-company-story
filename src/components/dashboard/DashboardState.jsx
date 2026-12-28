import { AlertCircle, LoaderCircle, RotateCw } from 'lucide-react'

export function DashboardState({ status, error, onRetry }) {
  if (status === 'loading') {
    return (
      <main className="state-screen" role="status" aria-busy="true">
        <div className="state-card">
          <span className="state-icon state-icon-loading" aria-hidden="true">
            <LoaderCircle size={25} />
          </span>
          <h1>Loading company filings</h1>
          <p>Preparing the reported records and financial analysis.</p>
        </div>
      </main>
    )
  }

  if (status === 'error') {
    return (
      <main className="state-screen" role="alert">
        <div className="state-card">
          <span className="state-icon state-icon-error" aria-hidden="true">
            <AlertCircle size={25} />
          </span>
          <p className="eyebrow">Dataset could not be loaded</p>
          <h1>We couldn’t prepare this dashboard</h1>
          <p>{error}</p>
          <button type="button" className="button button-primary" onClick={onRetry}>
            <RotateCw size={16} aria-hidden="true" />
            Try again
          </button>
        </div>
      </main>
    )
  }

  return null
}
