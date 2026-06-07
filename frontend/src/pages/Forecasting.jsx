import React, { useState, useEffect, useRef } from 'react'
import { motion } from 'framer-motion'
import { TrendingUp, TrendingDown, Minus, RefreshCw, AlertTriangle } from 'lucide-react'
import GlassCard from '../components/GlassCard'
import LineChart from '../components/LineChart'
import BarChart from '../components/BarChart'
import LoadingSpinner from '../components/LoadingSpinner'
import { getForecast } from '../utils/api'
import { RISK_LEVELS } from '../utils/constants'

const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

const TrendIndicator = ({ direction, changePct }) => {
  const pctLabel = changePct != null ? ` (${changePct > 0 ? '+' : ''}${changePct}%)` : ''
  if (direction === 'increasing') return (
    <div className="flex items-center gap-1 text-ember-red">
      <TrendingUp size={16} />
      <span className="text-sm font-semibold">Rising Risk{pctLabel}</span>
    </div>
  )
  if (direction === 'decreasing') return (
    <div className="flex items-center gap-1 text-safe-green">
      <TrendingDown size={16} />
      <span className="text-sm font-semibold">Falling Risk{pctLabel}</span>
    </div>
  )
  return (
    <div className="flex items-center gap-1 text-smoke-gray">
      <Minus size={16} />
      <span className="text-sm font-semibold">Stable{pctLabel}</span>
    </div>
  )
}

const Forecasting = () => {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [days, setDays] = useState(7)
  const [lastUpdated, setLastUpdated] = useState(null)

  // Use a ref so the fetch function always sees the latest days value
  // without needing to be recreated on every days change
  const daysRef = useRef(days)

  const fetchForecast = async (numDays) => {
    setLoading(true)
    setError('')
    try {
      const result = await getForecast(numDays)
      setData(result)
      setLastUpdated(new Date())
    } catch (e) {
      setError(e.message || 'Failed to load forecast')
    } finally {
      setLoading(false)
    }
  }

  // Initial load
  useEffect(() => {
    fetchForecast(daysRef.current)
  }, [])

  const handleDaysChange = (newDays) => {
    daysRef.current = newDays
    setDays(newDays)
    fetchForecast(newDays)
  }

  const handleRefresh = () => fetchForecast(daysRef.current)

  const chartData = (data?.forecasts ?? []).map(f => ({
    date: f.date?.slice(5) ?? '',
    risk_score: f.risk_score,
    upper: f.confidence_upper,
    lower: f.confidence_lower,
  }))

  const seasonalData = Object.entries(data?.seasonal_trends ?? {}).map(([season, val]) => ({
    name: season.charAt(0).toUpperCase() + season.slice(1),
    value: val,
  }))

  const forecasts = data?.forecasts ?? []
  const summary = data?.summary ?? {}
  const isMock = data?.is_mock_forecast ?? false

  return (
    <div className="p-6 space-y-6">

      {/* Controls */}
      <GlassCard padding="p-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="text-smoke-gray text-xs">Forecast days:</span>
            <div className="flex gap-1">
              {[3, 7, 14].map(d => (
                <button
                  key={d}
                  onClick={() => handleDaysChange(d)}
                  disabled={loading}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors disabled:opacity-50 ${
                    days === d ? 'bg-fire-orange text-white' : 'bg-white/10 text-smoke-gray hover:bg-white/20'
                  }`}
                >
                  {d} days
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
              isMock ? 'bg-yellow-500/20 text-yellow-400' : 'bg-safe-green/20 text-safe-green'
            }`}>
              {isMock ? '⚠ Mock Data' : '● Live LSTM'}
            </span>
            {lastUpdated && (
              <span className="text-smoke-gray text-xs">
                Updated {lastUpdated.toLocaleTimeString()}
              </span>
            )}
            <button
              onClick={handleRefresh}
              disabled={loading}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-smoke-gray text-xs transition-colors disabled:opacity-50"
            >
              <RefreshCw size={12} className={loading ? 'animate-spin' : ''} />
              Refresh
            </button>
          </div>
        </div>

        {error && (
          <p className="mt-2 text-ember-red text-xs bg-ember-red/10 p-2 rounded-lg">{error}</p>
        )}
        {isMock && data?.warning && (
          <p className="mt-2 text-yellow-400 text-xs bg-yellow-500/10 p-2 rounded-lg">
            ⚠ {data.warning}
          </p>
        )}
      </GlassCard>

      {/* Full-page loading state */}
      {loading && !data && (
        <GlassCard padding="p-10">
          <LoadingSpinner isLoading={true} message="Generating forecast…" />
        </GlassCard>
      )}

      {/* All content — shown once data is available */}
      {data && (
        <>
          {/* Summary stats */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-4">
            <GlassCard padding="p-4" className="text-center">
              <p className="text-smoke-gray text-xs mb-1">Trend</p>
              <TrendIndicator direction={data.trend_direction} changePct={data.trend_change_pct} />
            </GlassCard>

            <GlassCard padding="p-4" className="text-center">
              <p className="text-smoke-gray text-xs mb-1">Avg Risk Score</p>
              <p className="text-2xl font-bold text-fire-orange">{summary.avg_risk_score ?? '—'}</p>
            </GlassCard>

            <GlassCard padding="p-4" className="text-center">
              <p className="text-smoke-gray text-xs mb-1">Peak Day</p>
              <p className="text-white font-semibold text-sm">
                {summary.peak_risk_day ? summary.peak_risk_day.slice(5) : '—'}
              </p>
              <p className="font-bold text-xs mt-0.5" style={{ color: RISK_LEVELS[summary.peak_risk_level]?.color || '#A8B5A2' }}>
                {summary.peak_risk_level ?? '—'} ({summary.peak_risk_score ?? 0})
              </p>
            </GlassCard>

            <GlassCard padding="p-4" className="text-center">
              <p className="text-smoke-gray text-xs mb-1">Safest Day</p>
              <p className="text-white font-semibold text-sm">
                {summary.safest_day ? summary.safest_day.slice(5) : '—'}
              </p>
              <p className="font-bold text-xs mt-0.5" style={{ color: RISK_LEVELS[summary.safest_risk_level]?.color || '#A8B5A2' }}>
                {summary.safest_risk_level ?? '—'} ({summary.safest_risk_score ?? 0})
              </p>
            </GlassCard>

            <GlassCard padding="p-4" className={`text-center ${(summary.days_above_high ?? 0) > 0 ? 'border border-ember-red/40' : ''}`}>
              <p className="text-smoke-gray text-xs mb-1">High/Extreme Days</p>
              <div className="flex items-center justify-center gap-1">
                {(summary.days_above_high ?? 0) > 0 && <AlertTriangle size={14} className="text-ember-red" />}
                <p className={`text-2xl font-bold ${(summary.days_above_high ?? 0) > 0 ? 'text-ember-red' : 'text-safe-green'}`}>
                  {summary.days_above_high ?? 0}
                </p>
              </div>
              <p className="text-smoke-gray text-[10px] mt-0.5">of {days} days</p>
            </GlassCard>
          </div>

          {/* Forecast chart */}
          <GlassCard padding="p-5">
            <div className="flex items-center justify-between mb-1">
              <p className="text-white font-semibold text-sm">{days}-Day Fire Risk Forecast</p>
              <TrendIndicator direction={data.trend_direction} changePct={data.trend_change_pct} />
            </div>
            <p className="text-smoke-gray text-[10px] mb-4">
              Shaded band = confidence interval (widens with forecast horizon)
            </p>
            {loading ? (
              <LoadingSpinner isLoading={true} message="Updating forecast…" />
            ) : (
              <LineChart
                data={chartData}
                dataKey="risk_score"
                xKey="date"
                confidenceLower="lower"
                confidenceUpper="upper"
                color="#FF6B35"
              />
            )}
          </GlassCard>

          {/* Daily cards */}
          {forecasts.length > 0 && (
            <div className="grid gap-3 grid-cols-2 sm:grid-cols-4 lg:grid-cols-7">
              {forecasts.map((f, i) => {
                const rStyle = RISK_LEVELS[f.risk_level] || RISK_LEVELS['No Risk']
                const dow = DOW[new Date(f.date + 'T00:00:00').getDay()]
                const isHighRisk = f.risk_level === 'High' || f.risk_level === 'Extreme'
                return (
                  <motion.div
                    key={f.date}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: i * 0.04 }}
                  >
                    <GlassCard
                      padding="p-3"
                      className={`text-center ${isHighRisk ? 'border border-ember-red/30' : ''}`}
                    >
                      <p className="text-smoke-gray text-[10px] font-medium">{dow}</p>
                      <p className="text-smoke-gray text-[10px] mb-1">{f.date?.slice(5)}</p>
                      <p className="text-xl font-bold" style={{ color: rStyle.color }}>{f.risk_score}</p>
                      <p className="text-[10px] font-semibold mt-0.5" style={{ color: rStyle.color }}>{f.risk_level}</p>
                      <p className="text-smoke-gray text-[9px] mt-1">{f.confidence_lower}–{f.confidence_upper}</p>
                    </GlassCard>
                  </motion.div>
                )
              })}
            </div>
          )}

          {/* Seasonal trends */}
          <GlassCard padding="p-5">
            <p className="text-smoke-gray text-[10px] mb-1">Computed from historical weather data</p>
            <BarChart
              data={seasonalData}
              dataKey="value"
              xKey="name"
              color="#52B788"
              title="Seasonal Fire Risk Index (0–100)"
            />
          </GlassCard>
        </>
      )}
    </div>
  )
}

export default Forecasting
