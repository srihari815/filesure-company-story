import {
  Activity,
  Building2,
  FileText,
  ShieldAlert,
} from 'lucide-react'

const navigation = [
  { href: '#overview', label: 'Overview' },
  { href: '#financials', label: 'Financials' },
  { href: '#timeline', label: 'Timeline' },
  { href: '#data-quality', label: 'Data quality' },
  { href: '#filings', label: 'Filings' },
]

export function DashboardHeader({ company, note }) {
  const isSynthetic = /made up|fictional|synthetic/i.test(note ?? '')

  return (
    <>
      <header className="site-header">
        <div className="site-header-inner page-container">
          <a className="brand-lockup" href="#top" aria-label="FileSure dashboard home">
            <span className="brand-mark" aria-hidden="true">
              <Activity size={19} strokeWidth={2.5} />
            </span>
            <span className="brand-name">FileSure</span>
            <span className="brand-divider" aria-hidden="true" />
            <span className="brand-product">Company intelligence</span>
          </a>

          <nav className="primary-nav" aria-label="Dashboard sections">
            {navigation.map((item) => (
              <a key={item.href} href={item.href}>
                {item.label}
              </a>
            ))}
          </nav>

          <div className="header-source">
            <span className="source-status-dot" aria-hidden="true" />
            <span>Dataset loaded</span>
          </div>
        </div>
      </header>

      <div className="page-container dashboard-intro" id="top">
        <div className="company-title-row">
          <div className="company-emblem" aria-hidden="true">
            <Building2 size={26} strokeWidth={1.8} />
          </div>
          <div>
            <p className="eyebrow">Company filing intelligence</p>
            <h1>{company}</h1>
            <p className="company-subtitle">
              A clear view of reported filings, financials and company events.
            </p>
          </div>
        </div>

        <div
          className={`dataset-notice ${isSynthetic ? 'dataset-notice-synthetic' : ''}`}
          role="note"
          aria-label="Dataset source notice"
        >
          <span className="notice-icon" aria-hidden="true">
            {isSynthetic ? <ShieldAlert size={18} /> : <FileText size={18} />}
          </span>
          <div>
            <strong>{isSynthetic ? 'Synthetic dataset · Not verified MCA data' : 'Dataset note'}</strong>
            <span>{note || 'No source note was provided with this dataset.'}</span>
          </div>
        </div>
      </div>
    </>
  )
}
