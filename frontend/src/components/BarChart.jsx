import React from 'react'
import {
  ResponsiveContainer,
  BarChart as RechartsBarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Cell,
} from 'recharts'

const BarChart = ({
  data = [],
  dataKey = 'value',
  xKey = 'name',
  color = '#FF6B35',
  horizontal = false,
  title = '',
}) => {
  if (!data.length) {
    return (
      <div className="flex items-center justify-center h-40 text-smoke-gray text-sm">
        No data available
      </div>
    )
  }

  const layout = horizontal ? 'vertical' : 'horizontal'

  return (
    <div className="w-full">
      {title && <p className="text-white font-semibold text-sm mb-3">{title}</p>}
      <ResponsiveContainer width="100%" height={220}>
        <RechartsBarChart
          data={data}
          layout={layout}
          margin={{ top: 5, right: 10, left: 0, bottom: 5 }}
        >
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
          {horizontal ? (
            <>
              <XAxis
                type="number"
                tick={{ fill: '#A8B5A2', fontSize: 11 }}
                axisLine={{ stroke: 'rgba(255,255,255,0.1)' }}
                tickLine={false}
              />
              <YAxis
                type="category"
                dataKey={xKey}
                tick={{ fill: '#A8B5A2', fontSize: 11 }}
                axisLine={{ stroke: 'rgba(255,255,255,0.1)' }}
                tickLine={false}
                width={80}
              />
            </>
          ) : (
            <>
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
            </>
          )}
          <Tooltip
            contentStyle={{
              backgroundColor: '#0f1a12',
              border: '1px solid rgba(255,255,255,0.15)',
              borderRadius: 8,
              color: '#fff',
              fontSize: 12,
            }}
          />
          <Bar
            dataKey={dataKey}
            radius={[4, 4, 0, 0]}
            isAnimationActive={true}
            animationDuration={500}
          >
            {data.map((_, i) => (
              <Cell
                key={i}
                fill={color}
                fillOpacity={0.7 + (i / data.length) * 0.3}
              />
            ))}
          </Bar>
        </RechartsBarChart>
      </ResponsiveContainer>
    </div>
  )
}

export default BarChart
