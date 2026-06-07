import React, { useEffect, useState } from 'react'

const COLORS = ['#52B788', '#FFD166', '#FF9F1C', '#E63946']

const GaugeMeter = ({ value = 0, min = 0, max = 100, label = '', unit = '', size = 200 }) => {
  const [displayValue, setDisplayValue] = useState(min)

  useEffect(() => {
    setDisplayValue(value)
  }, [value])

  const clampedValue = Math.min(Math.max(displayValue, min), max)
  const pct = (clampedValue - min) / (max - min) // 0..1

  // Semicircle: arc from 180° to 0° (left to right)
  const cx = size / 2
  const cy = size / 2
  const r = size * 0.38
  const strokeWidth = size * 0.07

  // Helper: polar to cartesian (angle in degrees, 0=right, 90=down)
  const polar = (angleDeg) => {
    const rad = (angleDeg * Math.PI) / 180
    return {
      x: cx + r * Math.cos(rad),
      y: cy + r * Math.sin(rad),
    }
  }

  // Arc from startDeg to endDeg (SVG arc)
  const arcPath = (startDeg, endDeg) => {
    const s = polar(startDeg)
    const e = polar(endDeg)
    const largeArc = endDeg - startDeg > 180 ? 1 : 0
    return `M ${s.x} ${s.y} A ${r} ${r} 0 ${largeArc} 1 ${e.x} ${e.y}`
  }

  // Gauge spans 180° to 0° (left half-circle top)
  // We'll use 180° → 360° (bottom half) for a classic gauge
  const startAngle = 180
  const endAngle = 360

  const zones = [
    { from: 0, to: 0.25 },
    { from: 0.25, to: 0.5 },
    { from: 0.5, to: 0.75 },
    { from: 0.75, to: 1 },
  ]

  // Needle angle: 180° at min, 360° at max
  const needleAngle = startAngle + pct * 180

  // Needle tip and base
  const needleLength = r - strokeWidth / 2
  const needleTip = polar(needleAngle)
  const needleBase1 = polar(needleAngle + 90)
  const needleBase2 = polar(needleAngle - 90)
  const baseOffset = size * 0.025

  const needlePath = `M ${cx + (needleBase1.x - cx) * baseOffset / r} ${cy + (needleBase1.y - cy) * baseOffset / r}
    L ${cx + (needleTip.x - cx) * needleLength / r} ${cy + (needleTip.y - cy) * needleLength / r}
    L ${cx + (needleBase2.x - cx) * baseOffset / r} ${cy + (needleBase2.y - cy) * baseOffset / r} Z`

  const fontSize = size * 0.13
  const unitFontSize = size * 0.08

  return (
    <div className="flex flex-col items-center">
      <svg width={size} height={size * 0.6} viewBox={`0 0 ${size} ${size * 0.6}`} overflow="visible">
        {/* Background track */}
        <path
          d={arcPath(180, 360)}
          fill="none"
          stroke="rgba(255,255,255,0.08)"
          strokeWidth={strokeWidth}
          strokeLinecap="round"
        />

        {/* Color zone arcs */}
        {zones.map((zone, i) => {
          const zoneStart = 180 + zone.from * 180
          const zoneEnd = 180 + zone.to * 180
          return (
            <path
              key={i}
              d={arcPath(zoneStart, zoneEnd)}
              fill="none"
              stroke={COLORS[i]}
              strokeWidth={strokeWidth}
              opacity={0.35}
            />
          )
        })}

        {/* Active arc */}
        {pct > 0 && (
          <path
            d={arcPath(180, 180 + pct * 180)}
            fill="none"
            stroke={COLORS[Math.min(Math.floor(pct * 4), 3)]}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
          />
        )}

        {/* Needle — use SVG transform for correct rotation around center */}
        <line
          x1={cx}
          y1={cy}
          x2={cx - needleLength}
          y2={cy}
          stroke="#FF6B35"
          strokeWidth={size * 0.025}
          strokeLinecap="round"
          transform={`rotate(${pct * 180}, ${cx}, ${cy})`}
          style={{ transition: 'transform 0.8s ease-out' }}
        />

        {/* Center dot */}
        <circle cx={cx} cy={cy} r={size * 0.04} fill="#FF6B35" />

        {/* Value label */}
        <text
          x={cx}
          y={cy - size * 0.08}
          textAnchor="middle"
          fill="white"
          fontSize={fontSize}
          fontWeight="700"
          fontFamily="Inter, system-ui, sans-serif"
        >
          {typeof clampedValue === 'number' ? clampedValue.toFixed(1) : clampedValue}
        </text>

        {/* Unit label */}
        {unit && (
          <text
            x={cx}
            y={cy - size * 0.08 + fontSize * 1.1}
            textAnchor="middle"
            fill="#A8B5A2"
            fontSize={unitFontSize}
            fontFamily="Inter, system-ui, sans-serif"
          >
            {unit}
          </text>
        )}
      </svg>

      {/* Label below */}
      {label && (
        <p className="text-smoke-gray text-xs font-medium mt-1 text-center">{label}</p>
      )}
    </div>
  )
}

export default GaugeMeter
