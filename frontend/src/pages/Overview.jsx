import React, { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import {
  Flame, Map, TrendingUp, Satellite, Zap, FileText, Activity, BarChart2,
  AlertTriangle, CheckCircle, AlertCircle, Info
} from 'lucide-react'
import GlassCard from '../components/GlassCard'
import GaugeMeter from '../components/GaugeMeter'
import LineChart from '../components/LineChart'
import { getAlertAgentStatus, getForecast, getStrategyRecommendations } from '../utils/api'
import { RISK_LEVELS } from '../utils/constants'

const MODULES = [
  { label: 'Classification', path: '/classification', icon: BarChart2, desc: 'Fire risk category prediction' },
  { label: 'Clustering', path: '/clustering', icon: Map, desc: 'Hotspot zone detection' },
  { label: 'Forecasting', path: '/forecasting', icon: TrendingUp, desc: '7-day LSTM forecast' },
  { label: 'Image Detection', path: '/image-detection', icon: Satellite, desc: 'CNN satellite analysis' },
  { label: 'GAN Scenarios', path: '/gan', icon: Zap, desc: 'Synthetic extreme events' },
  { label: 'Policy AI', path: '/policy-ai', icon: FileText, desc: 'Transformer summarizer' },
  { label: 'Agentic Monitor', path: '/agentic-monitor', icon: Activity, desc: 'Live agent dashboard' },
]

const SeverityIcon = ({ severity }) => {
  if (severity === 'critical') return <AlertTriangle size={14} className="text-ember-red" />
  if (severity === 'warning') return <AlertCircle size={14} className="text-fire-orange" />
  return <Info size={14} className="text-smoke-gray" />
}

const StatCard = ({ label, value, sub, color = 'text-fire-orange' }) => (
  <GlassCard padding="p-4">
    <p className="text-smoke-gray text-xs font-medium uppercase tracking-wide">{label}</p>
    <p className={`text-2xl font-bold mt-1 ${color}`}>{value}</p>
    {sub && <p className="text-smoke-gray text-xs mt-0.5">{sub}</p>}
  </GlassCard>
)

const Overview = () => {
  const [alertData, setAlertData] = useState(null)
  const [forecastData, setForecastData] = useState(null)
  const [strategyData, setStrategyData] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const load = async () => {
      try {
        const [alert, forecast, strategy] = await Promise.allSettled([
          getAlertAgentStatus(),
          getForecast(7),
          getStrategyRecommendations(),
        ])
        if (alert.status === 'fulfilled') setAlertData(alert.value)
        if (forecast.status === 'fulfilled') setForecastData(forecast.value)
        if (strategy.status === 'fulfilled') setStrategyData(strategy.value)
      } finally {
        setLoading(false)
      }
    }
    load()
    // Auto-refresh every 60 seconds
    const interval = setInterval(load, 60000)
    return () => clearInterval(interval)
  }, [])

  const fwi = alertData?.current_conditions?.fwi ?? 0
  const temp = alertData?.current_conditions?.temperature ?? 0
  const humidity = alertData?.current_conditions?.humidity ?? 0
  const wind = alertData?.current_conditions?.wind_speed ?? 0
  const alerts = alertData?.alerts ?? []
  const criticalCount = alerts.filter(a => a.severity === 'critical').length

  // Determine overall risk level from FWI
  let riskLevel = 'No Risk'
  if (fwi >= 40) riskLevel = 'Extreme'
  else if (fwi >= 25) riskLevel = 'High'
  else if (fwi >= 15) riskLevel = 'Moderate'
  else if (fwi >= 5) riskLevel = 'Low'
  const riskStyle = RISK_LEVELS[riskLevel] || RISK_LEVELS['No Risk']

  // Forecast chart data
  const chartData = (forecastData?.forecasts ?? []).map(f => ({
    date: f.date?.slice(5) ?? '',
    risk_score: f.risk_score,
    upper: f.confidence_upper,
    lower: f.confidence_lower,
  }))

  const resources = strategyData?.resource_allocation ?? {}

  return (
    <div className="p-6 space-y-6">
      {/* Hero row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Risk gauge */}
        <GlassCard className="flex flex-col items-center justify-center" padding="p-6">
          <p className="text-smoke-gray text-xs font-medium uppercase tracking-wide mb-3">Current Fire Risk</p>
          <GaugeMeter value={fwi} min={0} max={60} label="Fire Weather Index" unit="FWI" size={180} />
          <span
            className="mt-3 px-4 py-1.5 rounded-full text-sm font-bold"
            style={{ backgroundColor: riskStyle.color + '33', color: riskStyle.color }}
          >
            {riskLevel}
          </span>
        </GlassCard>

        {/* Stats */}
        <div className="grid grid-cols-2 gap-3">
          <StatCard label="Temperature" value={`${temp.toFixed(1)}°C`} sub="Current reading" color="text-fire-orange" />
          <StatCard label="Humidity" value={`${humidity.toFixed(0)}%`} sub="Relative humidity" color="text-safe-green" />
          <StatCard label="Wind Speed" value={`${wind.toFixed(1)} m/s`} sub="Current wind" color="text-blue-300" />
          <StatCard label="Active Alerts" value={alerts.length} sub={`${criticalCount} critical`} color={criticalCount > 0 ? 'text-ember-red' : 'text-fire-orange'} />
        </div>

        {/* Resource allocation */}
        <GlassCard padding="p-5">
          <p className="text-white font-semibold text-sm mb-4">Resource Deployment</p>
          {Object.entries(resources).length > 0 ? (
            <div className="space-y-3">
              {Object.entries(resources).map(([key, val]) => (
                <div key={key}>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-smoke-gray capitalize">{key.replace(/_/g, ' ')}</span>
                    <span className="text-white font-medium">{val}</span>
                  </div>
                  <div className="w-full h-1.5 bg-white/10 rounded-full">
                    <div
                      className="h-full bg-fire-orange rounded-full"
                      style={{ width: `${Math.min(100, (val / 15) * 100)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-smoke-gray text-sm">Loading resources…</p>
          )}
        </GlassCard>
      </div>

      {/* Forecast + Alerts row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <GlassCard padding="p-5">
          <p className="text-white font-semibold text-sm mb-4">7-Day Risk Forecast</p>
          {chartData.length > 0 ? (
            <LineChart
              data={chartData}
              dataKey="risk_score"
              xKey="date"
              confidenceLower="lower"
              confidenceUpper="upper"
              color="#FF6B35"
            />
          ) : (
            <div className="flex items-center justify-center h-40 text-smoke-gray text-sm">
              {loading ? 'Loading forecast…' : 'No forecast data'}
            </div>
          )}
        </GlassCard>

        <GlassCard padding="p-5">
          <p className="text-white font-semibold text-sm mb-4">Recent Alerts</p>
          {alerts.length > 0 ? (
            <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
              {alerts.slice(0, 10).map((alert, i) => (
                <motion.div
                  key={i}
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: i * 0.05 }}
                  className="flex items-start gap-3 p-3 rounded-xl bg-white/5 border border-white/5"
                >
                  <SeverityIcon severity={alert.severity} />
                  <div className="flex-1 min-w-0">
                    <p className="text-white text-xs font-medium truncate">{alert.message}</p>
                    <p className="text-smoke-gray text-[10px] mt-0.5">
                      {new Date(alert.timestamp).toLocaleTimeString()}
                    </p>
                  </div>
                  <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                    alert.severity === 'critical' ? 'bg-ember-red/20 text-ember-red' :
                    alert.severity === 'warning' ? 'bg-fire-orange/20 text-fire-orange' :
                    'bg-white/10 text-smoke-gray'
                  }`}>
                    {alert.severity}
                  </span>
                </motion.div>
              ))}
            </div>
          ) : (
            <div className="flex items-center gap-2 text-safe-green text-sm">
              <CheckCircle size={16} />
              <span>{loading ? 'Loading alerts…' : 'No active alerts'}</span>
            </div>
          )}
        </GlassCard>
      </div>

      {/* Module quick access */}
      <div>
        <p className="text-white font-semibold text-sm mb-4">AI/ML Modules</p>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-7 gap-3">
          {MODULES.map(({ label, path, icon: Icon, desc }) => (
            <Link key={path} to={path}>
              <GlassCard
                padding="p-4"
                className="hover:border-fire-orange/50 transition-all duration-200 hover:scale-105 h-full"
              >
                <Icon size={22} className="text-fire-orange mb-2" />
                <p className="text-white text-xs font-semibold">{label}</p>
                <p className="text-smoke-gray text-[10px] mt-1 leading-tight">{desc}</p>
              </GlassCard>
            </Link>
          ))}
        </div>
      </div>
    </div>
  )
}

export default Overview
