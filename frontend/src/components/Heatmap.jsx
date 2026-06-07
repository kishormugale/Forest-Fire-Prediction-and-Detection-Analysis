import React, { useState } from 'react'

// Interpolate between safe-green (#52B788) and ember-red (#E63946)
const interpolateColor = (t) => {
  // t: 0..1
  const colors = [
    [82, 183, 136],   // safe-green
    [255, 209, 102],  // yellow
    [255, 159, 28],   // orange
    [230, 57, 70],    // ember-red
  ]
  const scaled = t * (colors.length - 1)
  const idx = Math.min(Math.floor(scaled), colors.length - 2)
  const frac = scaled - idx
  const [r1, g1, b1] = colors[idx]
  const [r2, g2, b2] = colors[idx + 1]
  const r = Math.round(r1 + (r2 - r1) * frac)
  const g = Math.round(g1 + (g2 - g1) * frac)
  const b = Math.round(b1 + (b2 - b1) * frac)
  return `rgb(${r},${g},${b})`
}

const Heatmap = ({ data = [], xLabels = [], yLabels = [], title = '' }) => {
  const [tooltip, setTooltip] = useState(null)

  if (!data.length || !data[0]?.length) {
    return (
      <div className="flex items-center justify-center h-32 text-smoke-gray text-sm">
        No data available
      </div>
    )
  }

  // Find min/max for normalization
  const flat = data.flat()
  const minVal = Math.min(...flat)
  const maxVal = Math.max(...flat)
  const range = maxVal - minVal || 1

  const cellSize = Math.max(28, Math.min(48, Math.floor(320 / data[0].length)))

  return (
    <div className="w-full overflow-x-auto">
      {title && <p className="text-white font-semibold text-sm mb-3">{title}</p>}

      <div className="relative inline-block">
        {/* Column labels */}
        {xLabels.length > 0 && (
          <div className="flex ml-[60px] mb-1">
            {xLabels.map((lbl, j) => (
              <div
                key={j}
                className="text-smoke-gray text-[10px] text-center truncate"
                style={{ width: cellSize, minWidth: cellSize }}
              >
                {lbl}
              </div>
            ))}
          </div>
        )}

        {data.map((row, i) => (
          <div key={i} className="flex items-center">
            {/* Row label */}
            <div
              className="text-smoke-gray text-[10px] text-right pr-2 shrink-0"
              style={{ width: 56 }}
            >
              {yLabels[i] ?? `R${i}`}
            </div>

            {row.map((val, j) => {
              const t = (val - minVal) / range
              const bg = interpolateColor(t)
              return (
                <div
                  key={j}
                  className="border border-white/5 cursor-pointer transition-transform hover:scale-110 hover:z-10 relative"
                  style={{
                    width: cellSize,
                    height: cellSize,
                    backgroundColor: bg,
                    opacity: 0.85,
                  }}
                  onMouseEnter={(e) => {
                    const rect = e.currentTarget.getBoundingClientRect()
                    setTooltip({
                      row: yLabels[i] ?? `Row ${i}`,
                      col: xLabels[j] ?? `Col ${j}`,
                      value: typeof val === 'number' ? val.toFixed(2) : val,
                      x: rect.left,
                      y: rect.top,
                    })
                  }}
                  onMouseLeave={() => setTooltip(null)}
                />
              )
            })}
          </div>
        ))}

        {/* Tooltip */}
        {tooltip && (
          <div
            className="fixed z-50 px-2 py-1.5 rounded-lg bg-forest-dark/95 border border-white/20 text-xs text-white pointer-events-none shadow-lg"
            style={{ left: tooltip.x + 12, top: tooltip.y - 8 }}
          >
            <div className="font-semibold">{tooltip.row} × {tooltip.col}</div>
            <div className="text-smoke-gray">Value: {tooltip.value}</div>
          </div>
        )}
      </div>
    </div>
  )
}

export default Heatmap
