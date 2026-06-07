import React from 'react'
import {
  ResponsiveContainer,
  ComposedChart,
  Line,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts'

const LineChart = ({
  data = [],
  dataKey = 'value',
  confidenceLower = null,
  confidenceUpper = null,
  xKey = 'date',
  color = '#FF6B35',
  title = '',
}) => {
  if (!data.length) {
    return (
      <div className="flex items-center justify-center h-40 text-smoke-gray text-sm">
        No data available
      </div>
    )
  }

  return (
    <div className="w-full">
      {title && <p className="text-white font-semibold text-sm mb-3">{title}</p>}
      <ResponsiveContainer width="100%" height={220}>
        <ComposedChart data={data} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
          <XAxis
            dataKey={xKey}
            tick={{ fill: '#A8B5A2', fontSize: 11 }}
            axisLine={{ stroke: 'rgba(255,255,255,0.1)' }}
            tickLine={false}
          />
          <YAxis
            tick={{ fill: '#A8B5A2', fontSize: 11 }}
            axisLine={{ stroke: 'rgba(255,255,255,0.1)' }}
            tickLine={false}
            width={36}
          />
          <Tooltip
            contentStyle={{
              backgroundColor: '#0f1a12',
              border: '1px solid rgba(255,255,255,0.15)',
              borderRadius: 8,
              color: '#fff',
              fontSize: 12,
            }}
          />

          {/* Confidence band */}
          {confidenceLower && confidenceUpper && (
            <Area
              type="monotone"
              dataKey={confidenceUpper}
              stroke="none"
              fill={color}
              fillOpacity={0.12}
              isAnimationActive={true}
              animationDuration={1000}
              legendType="none"
            />
          )}
          {confidenceLower && confidenceUpper && (
            <Area
              type="monotone"
              dataKey={confidenceLower}
              stroke="none"
              fill="#0f1a12"
              fillOpacity={1}
              isAnimationActive={true}
              animationDuration={1000}
              legendType="none"
            />
          )}

          {/* Main line */}
          <Line
            type="monotone"
            dataKey={dataKey}
            stroke={color}
            strokeWidth={2}
            dot={{ fill: color, r: 3 }}
            activeDot={{ r: 5 }}
            isAnimationActive={true}
            animationDuration={1000}
          />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  )
}

export default LineChart
