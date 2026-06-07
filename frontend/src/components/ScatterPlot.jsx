import React from 'react'
import {
  ResponsiveContainer,
  ScatterChart,
  Scatter,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
  Legend,
} from 'recharts'

const ScatterPlot = ({ data = [], title = '' }) => {
  if (!data.length) {
    return (
      <div className="flex items-center justify-center h-40 text-smoke-gray text-sm">
        No data available
      </div>
    )
  }

  // Split into actual/predicted series for display
  const scatterData = data.map((d) => ({ x: d.actual, y: d.predicted }))

  const allVals = data.flatMap((d) => [d.actual, d.predicted])
  const minVal = Math.min(...allVals)
  const maxVal = Math.max(...allVals)

  return (
    <div className="w-full">
      {title && <p className="text-white font-semibold text-sm mb-3">{title}</p>}
      <ResponsiveContainer width="100%" height={220}>
        <ScatterChart margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
          <XAxis
            type="number"
            dataKey="x"
            name="Actual"
            domain={[minVal * 0.9, maxVal * 1.1]}
            tick={{ fill: '#A8B5A2', fontSize: 11 }}
            axisLine={{ stroke: 'rgba(255,255,255,0.1)' }}
            tickLine={false}
            label={{ value: 'Actual', position: 'insideBottom', offset: -2, fill: '#A8B5A2', fontSize: 11 }}
          />
          <YAxis
            type="number"
            dataKey="y"
            name="Predicted"
            domain={[minVal * 0.9, maxVal * 1.1]}
            tick={{ fill: '#A8B5A2', fontSize: 11 }}
            axisLine={{ stroke: 'rgba(255,255,255,0.1)' }}
            tickLine={false}
            width={40}
            label={{ value: 'Predicted', angle: -90, position: 'insideLeft', fill: '#A8B5A2', fontSize: 11 }}
          />
          <Tooltip
            cursor={{ strokeDasharray: '3 3' }}
            contentStyle={{
              backgroundColor: '#0f1a12',
              border: '1px solid rgba(255,255,255,0.15)',
              borderRadius: 8,
              color: '#fff',
              fontSize: 12,
            }}
            formatter={(value, name) => [value?.toFixed(2), name]}
          />
          <Legend
            wrapperStyle={{ color: '#A8B5A2', fontSize: 11 }}
          />

          {/* Perfect prediction reference line (y = x) */}
          <ReferenceLine
            segment={[
              { x: minVal * 0.9, y: minVal * 0.9 },
              { x: maxVal * 1.1, y: maxVal * 1.1 },
            ]}
            stroke="rgba(255,255,255,0.25)"
            strokeDasharray="4 4"
            label={{ value: 'Perfect', fill: '#A8B5A2', fontSize: 10 }}
          />

          <Scatter
            name="Predicted vs Actual"
            data={scatterData}
            fill="#FF6B35"
            fillOpacity={0.8}
          />
        </ScatterChart>
      </ResponsiveContainer>
    </div>
  )
}

export default ScatterPlot
