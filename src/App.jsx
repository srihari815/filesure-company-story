import { ArrowRight } from 'lucide-react'
import { useFilingsDataset } from './hooks/useFilingsDataset.js'
import { CompanyOverview } from './components/dashboard/CompanyOverview.jsx'
import { CompanyTimeline } from './components/dashboard/CompanyTimeline.jsx'
import { DashboardHeader } from './components/dashboard/DashboardHeader.jsx'
import { DashboardState } from './components/dashboard/DashboardState.jsx'
import { DataQualityPanel } from './components/dashboard/DataQualityPanel.jsx'
import { FilingRecords } from './components/dashboard/FilingRecords.jsx'
import { FinancialOverview } from './components/dashboard/FinancialOverview.jsx'
import { FinancialTrendSection } from './components/dashboard/FinancialTrendChart.jsx'
import './App.css'

function DashboardFooter({ data }) {
  return (
    <footer className="dashboard-footer">
      <div className="page-container footer-inner">
        <div>
          <strong>FileSure</strong>
          <span>Company Filing Intelligence</span>
        </div>
        <p>
          Source: <code>public/filings.json</code>
          <span aria-hidden="true">·</span>
          {data.summary.recordCount} filing records loaded
        </p>
        <a href="#top">
          Back to top <ArrowRight size={14} aria-hidden="true" />
        </a>
      </div>
    </footer>
  )
}

function Dashboard({ data }) {
  return (
    <div className="app-shell min-h-screen bg-slate-50 text-slate-900">
      <DashboardHeader company={data.company} note={data.note} />
      <main className="page-container dashboard-main">
        <CompanyOverview data={data} />
        <FinancialOverview data={data} />
        <div className="dashboard-primary-grid">
          <FinancialTrendSection data={data} />
          <DataQualityPanel data={data} />
        </div>
        <CompanyTimeline filings={data.filings} />
        <FilingRecords filings={data.filings} />
      </main>
      <DashboardFooter data={data} />
    </div>
  )
}

function App() {
  const { status, data, error, reload } = useFilingsDataset()

  if (status !== 'success') {
    return <DashboardState status={status} error={error} onRetry={reload} />
  }

  if (!data) {
    return (
      <DashboardState
        status="error"
        error="The dataset loaded but no prepared dashboard data was returned."
        onRetry={reload}
      />
    )
  }

  return <Dashboard data={data} />
}

export default App
