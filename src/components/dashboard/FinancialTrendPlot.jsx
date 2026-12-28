import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { formatFinancialAmount } from '../../domain/filings/formatFinancialAmount.js'
import { formatFinancialYear } from './formatters.js'

function formatAxisValue(value) {
  const absoluteValue = Math.abs(value)
  const sign = value < 0 ? '-' : ''

  if (absoluteValue >= 10_000_000) {
    return `${sign}₹${(absoluteValue / 10_000_000).toFixed(0)}Cr`
  }

  return `${sign}₹${(absoluteValue / 100_000).toFixed(0)}L`
}

function ChartTooltip({ active, payload, label }) {
  if (!active || !payload?.length) {
    return null
  }

  const data = payload[0].payload

  return (
    <div className="chart-tooltip" role="tooltip">
      <strong>{formatFinancialYear(label)}</strong>
      {data.isMissing ? (
        <p className="tooltip-missing">No Accounts record in the provided dataset</p>
      ) : (
        <div className="tooltip-values">
          <p>
            <span className="tooltip-dot tooltip-dot-revenue" />
            Revenue <strong>{formatFinancialAmount(data.revenueInr) ?? 'Not reported'}</strong>
          </p>
          <p>
            <span className="tooltip-dot tooltip-dot-profit" />
            Profit <strong>{formatFinancialAmount(data.profitInr) ?? 'Not reported'}</strong>
          </p>
        </div>
      )}
    </div>
  )
}

export default function FinancialTrendPlot({ chartData }) {
  return (
    <div
      className="chart-frame"
      role="region"
      aria-label="Yearly revenue and profit chart. Values are normalized to Indian rupees."
    >
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart
          data={chartData}
          margin={{ top: 16, right: 12, bottom: 4, left: 4 }}
          accessibilityLayer
        >
          <CartesianGrid vertical={false} stroke="#e9eef4" strokeDasharray="4 5" />
          <XAxis
            dataKey="financialYear"
            tickFormatter={(value) => `FY${value.slice(2)}`}
            tick={{ fill: '#52677e', fontSize: 11 }}
            axisLine={false}
            tickLine={false}
            dy={10}
            interval="preserveStartEnd"
          />
          <YAxis
            tickFormatter={formatAxisValue}
            tick={{ fill: '#52677e', fontSize: 11 }}
            axisLine={false}
            tickLine={false}
            width={58}
          />
          <Tooltip
            content={<ChartTooltip />}
            cursor={{ fill: '#f5f8fc' }}
            filterNull={false}
          />
          <Legend
            verticalAlign="top"
            align="right"
            height={36}
            iconType="circle"
            iconSize={8}
            formatter={(value) => <span className="chart-legend-label">{value}</span>}
            wrapperStyle={{ fontSize: 12, color: '#607086' }}
          />
          <Bar
            dataKey="revenueInr"
            name="Revenue"
            fill="#3478d4"
            maxBarSize={34}
            radius={[5, 5, 0, 0]}
          />
          <Line
            dataKey="profitInr"
            name="Profit"
            type="monotone"
            stroke="#159a8a"
            strokeWidth={2.5}
            dot={{ r: 3, fill: '#159a8a', strokeWidth: 0 }}
            activeDot={{ r: 5, stroke: '#ffffff', strokeWidth: 2 }}
            connectNulls={false}
          />
        </ComposedChart>
      </ResponsiveContainer>
      <div className="sr-only">
        <table>
          <caption>Yearly revenue and profit values normalized to Indian rupees</caption>
          <thead>
            <tr>
              <th scope="col">Financial year</th>
              <th scope="col">Revenue</th>
              <th scope="col">Profit</th>
            </tr>
          </thead>
          <tbody>
            {chartData.map((year) => (
              <tr key={year.financialYear}>
                <th scope="row">{formatFinancialYear(year.financialYear)}</th>
                {year.isMissing ? (
                  <>
                    <td>No Accounts record in the provided dataset</td>
                    <td>No Accounts record in the provided dataset</td>
                  </>
                ) : (
                  <>
                    <td>{formatFinancialAmount(year.revenueInr) ?? 'Not reported'}</td>
                    <td>{formatFinancialAmount(year.profitInr) ?? 'Not reported'}</td>
                  </>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
