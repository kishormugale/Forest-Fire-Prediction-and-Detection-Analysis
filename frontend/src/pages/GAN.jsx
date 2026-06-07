import React, { useState } from 'react'
import { motion } from 'framer-motion'
import { Zap, RefreshCw, AlertTriangle, TrendingUp, Wind, Thermometer, Lock, Unlock } from 'lucide-react'
import GlassCard from '../components/GlassCard'
import BarChart from '../components/BarChart'
import LoadingSpinner from '../components/LoadingSpinner'
import { generateScenario } from '../utils/api'
import { RISK_LEVELS } from '../utils/constants'

const MOCK_SCENARIO = {
  scenario: { temperature: 42.5, humidity: 12.0, wind_speed: 35.0, rainfall: 0.0, fwi: 45.0 },
  extreme_type: 'high_temperature_low_humidity',
  comparison: {
    real_mean: { temperature: 28.5, humidity: 45.0, wind_speed: 12.0, rainfall: 2.1, fwi: 20.3 },
    generated_mean: { temperature: 41.2, humidity: 15.3, wind_speed: 32.1, rainfall: 0.2, fwi: 43.8 },
  },
  distribution_similarity: 0.88,
  metrics: {
    danger_score: 82.4,
    spread_rate_ha_per_hour: 145.2,
    fwi_percentile: 97.3,
    feature_deviations_pct: { temperature: 49.1, humidity: -73.3, wind_speed: 191.7, rainfall: -100.0, fwi: 121.7 },
    anomaly_flags: { temperature: true, humidity: true, wind_speed: true, rainfall: false, fwi: true },
  },
  classification: { risk_level: 'Extreme', confidence: 0.94, model_votes: { random_forest: 'Extreme', xgboost: 'Extreme', svm: 'High', logistic_regression: 'Extreme' } },
}

const FEATURE_LABELS = {
  temperature: 'Temperature (°C)',
  humidity: 'Humidity (%)',
  wind_speed: 'Wind Speed (m/s)',
  rainfall: 'Rainfall (mm)',
  fwi: 'FWI Index',
}

const EXTREME_TYPE_LABELS = {
  high_temperature_low_humidity: 'High Temp + Low Humidity',
  high_wind: 'High Wind Event',
  extreme_fwi: 'Extreme FWI',
  general_extreme: 'General Extreme',
  drought_conditions: 'Drought Conditions',
}

const EXTREME_TYPES = Object.keys(EXTREME_TYPE_LABELS)

const INTENSITY_LABELS = {
  0.5: 'Mild',
  1.0: 'Normal',
  1.5: 'Severe',
  2.0: 'Extreme',
}

// ── Sub-components ──────────────────────────────────────────────────────────

const DataTable = ({ title, data, color, anomalyFlags = {} }) => (
  <div>
    <p className="text-xs font-semibold mb-2" style={{ color }}>{title}</p>
    <div className="space-y-1.5">
      {Object.entries(data).map(([key, val]) => (
        <div key={key} className="flex justify-between items-center p-2 rounded-lg bg-white/5">
          <div className="flex items-center gap-1.5">
            <span className="text-smoke-gray text-xs">{FEATURE_LABELS[key] || key}</span>
            {anomalyFlags[key] && (
              <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-ember-red/20 text-ember-red font-semibold">
                ANOMALY
              </span>
            )}
          </div>
          <span className="text-white text-xs font-semibold tabular-nums">
            {typeof val === 'number' ? val.toFixed(2) : val}
          </span>
        </div>
      ))}
    </div>
  </div>
)

const DeviationBar = ({ label, pct, anomaly }) => {
  const abs = Math.abs(pct)
  const isPositive = pct >= 0
  const color = anomaly ? '#E63946' : isPositive ? '#FF6B35' : '#52B788'
  return (
    <div>
      <div className="flex justify-between text-[10px] mb-0.5">
        <span className="text-smoke-gray">{FEATURE_LABELS[label] || label}</span>
        <span className="font-semibold" style={{ color }}>
          {isPositive ? '+' : ''}{pct.toFixed(1)}%
        </span>
      </div>
      <div className="w-full h-1.5 bg-white/10 rounded-full overflow-hidden">
        <div
          className="h-full rounded-full transition-all duration-700"
          style={{ width: `${Math.min(abs, 100)}%`, backgroundColor: color }}
        />
      </div>
    </div>
  )
}

const ClassificationBadge = ({ classification }) => {
  if (!classification?.risk_level) return null
  const rStyle = RISK_LEVELS[classification.risk_level] || RISK_LEVELS['No Risk']
  return (
    <div className="p-4 rounded-xl border" style={{ borderColor: rStyle.color + '44', backgroundColor: rStyle.color + '11' }}>
      <p className="text-smoke-gray text-xs font-medium mb-2">🤖 ML Classification Result</p>
      <div className="flex items-center justify-between mb-3">
        <span className="text-2xl font-black" style={{ color: rStyle.color }}>
          {classification.risk_level}
        </span>
        <span className="text-xs font-semibold px-2 py-1 rounded-full"
          style={{ backgroundColor: rStyle.color + '22', color: rStyle.color }}>
          {((classification.confidence ?? 0) * 100).toFixed(0)}% confidence
        </span>
      </div>
      {Object.keys(classification.model_votes ?? {}).length > 0 && (
        <div className="grid grid-cols-2 gap-1.5">
          {Object.entries(classification.model_votes).map(([model, vote]) => {
            const vs = RISK_LEVELS[vote] || RISK_LEVELS['No Risk']
            return (
              <div key={model} className="flex justify-between items-center p-1.5 rounded-lg bg-white/5 text-[10px]">
                <span className="text-smoke-gray capitalize">{model.replace(/_/g, ' ')}</span>
                <span className="font-semibold" style={{ color: vs.color }}>{vote}</span>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}

const MetricCard = ({ icon: Icon, label, value, sub, color = '#FF6B35' }) => (
  <GlassCard padding="p-4" className="text-center">
    <Icon size={18} className="mx-auto mb-1.5" style={{ color }} />
    <p className="text-smoke-gray text-[10px] font-medium uppercase tracking-wide">{label}</p>
    <p className="text-xl font-black mt-0.5" style={{ color }}>{value}</p>
    {sub && <p className="text-smoke-gray text-[10px] mt-0.5">{sub}</p>}
  </GlassCard>
)

// ── Main Component ───────────────────────────────────────────────────────────

const GAN = () => {
  const [scenario, setScenario] = useState(MOCK_SCENARIO)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [history, setHistory] = useState([MOCK_SCENARIO])

  // Controls
  const [forcedType, setForcedType] = useState('random')
  const [intensity, setIntensity] = useState(1.0)
  const [seedLocked, setSeedLocked] = useState(false)
  const [seed, setSeed] = useState(42)

  const handleGenerate = async () => {
    setLoading(true)
    setError('')
    try {
      const payload = {
        extreme_type: forcedType === 'random' ? null : forcedType,
        intensity,
        seed: seedLocked ? seed : null,
      }
      const data = await generateScenario(payload)
      if (!data?.scenario) throw new Error('Invalid response from GAN service')
      setScenario(data)
      setHistory(prev => [data, ...prev.slice(0, 4)])
    } catch (e) {
      setError(e.message || 'Failed to generate scenario')
    } finally {
      setLoading(false)
    }
  }

  const distData = scenario?.comparison?.real_mean
    ? Object.keys(scenario.comparison.real_mean).map(key => ({
        name: key.replace(/_/g, ' ').slice(0, 8),
        real: parseFloat(scenario.comparison.real_mean[key]?.toFixed?.(1) ?? 0),
        generated: parseFloat(scenario.comparison.generated_mean?.[key]?.toFixed?.(1) ?? 0),
      }))
    : []

  const metrics = scenario?.metrics ?? {}
  const deviations = metrics.feature_deviations_pct ?? {}
  const anomalyFlags = metrics.anomaly_flags ?? {}

  return (
    <div className="p-6 space-y-6">

      {/* ── Controls ── */}
      <GlassCard padding="p-5">
        <div className="flex flex-wrap items-start justify-between gap-6">
          <div>
            <p className="text-white font-semibold text-sm">Synthetic Extreme Fire Scenario Generator</p>
            <p className="text-smoke-gray text-xs mt-1">
              Uses CTGAN to generate rare extreme fire weather scenarios for preparedness training
            </p>
          </div>

          <div className="flex flex-wrap items-end gap-4">
            {/* Extreme type selector */}
            <div>
              <p className="text-smoke-gray text-[10px] font-medium uppercase tracking-wide mb-1.5">Scenario Type</p>
              <div className="flex flex-wrap gap-1">
                <button
                  onClick={() => setForcedType('random')}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-medium transition-colors ${
                    forcedType === 'random' ? 'bg-fire-orange text-white' : 'bg-white/10 text-smoke-gray hover:bg-white/20'
                  }`}
                >
                  Random
                </button>
                {EXTREME_TYPES.map(t => (
                  <button
                    key={t}
                    onClick={() => setForcedType(t)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-medium transition-colors ${
                      forcedType === t ? 'bg-fire-orange text-white' : 'bg-white/10 text-smoke-gray hover:bg-white/20'
                    }`}
                  >
                    {EXTREME_TYPE_LABELS[t].split(' ').slice(0, 2).join(' ')}
                  </button>
                ))}
              </div>
            </div>

            {/* Intensity slider */}
            <div className="min-w-[160px]">
              <p className="text-smoke-gray text-[10px] font-medium uppercase tracking-wide mb-1.5">
                Intensity: <span className="text-fire-orange">{INTENSITY_LABELS[intensity] ?? intensity}</span>
              </p>
              <input
                type="range" min={0.5} max={2.0} step={0.5} value={intensity}
                onChange={e => setIntensity(parseFloat(e.target.value))}
                className="w-full h-1.5 rounded-full appearance-none cursor-pointer"
                style={{
                  background: `linear-gradient(to right, #FF6B35 0%, #FF6B35 ${((intensity - 0.5) / 1.5) * 100}%, rgba(255,255,255,0.1) ${((intensity - 0.5) / 1.5) * 100}%, rgba(255,255,255,0.1) 100%)`
                }}
              />
              <div className="flex justify-between text-[9px] text-smoke-gray mt-0.5">
                <span>Mild</span><span>Normal</span><span>Severe</span><span>Extreme</span>
              </div>
            </div>

            {/* Seed lock */}
            <div className="flex flex-col gap-1.5">
              <p className="text-smoke-gray text-[10px] font-medium uppercase tracking-wide">
                Reproducibility
              </p>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setSeedLocked(v => !v)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors border ${
                    seedLocked
                      ? 'bg-safe-green/20 border-safe-green/40 text-safe-green'
                      : 'bg-white/10 border-white/10 text-smoke-gray hover:bg-white/20'
                  }`}
                >
                  {seedLocked ? <Lock size={11} /> : <Unlock size={11} />}
                  {seedLocked ? 'Seed Locked' : 'Lock Seed'}
                </button>
                {seedLocked && (
                  <input
                    type="number"
                    value={seed}
                    onChange={e => setSeed(parseInt(e.target.value) || 0)}
                    className="w-20 px-2 py-1.5 rounded-lg bg-white/10 border border-safe-green/40 text-white text-xs text-center outline-none focus:border-safe-green"
                    min={0}
                    max={99999}
                  />
                )}
              </div>
              {seedLocked && (
                <p className="text-safe-green text-[9px]">Same seed = same output every time</p>
              )}
            </div>

            <button
              onClick={handleGenerate}
              disabled={loading}
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-fire-orange hover:bg-fire-orange/80 disabled:opacity-50 text-white font-semibold text-sm transition-colors"
            >
              {loading ? <RefreshCw size={16} className="animate-spin" /> : <Zap size={16} />}
              {loading ? 'Generating…' : 'Generate Scenario'}
            </button>
          </div>
        </div>
        {error && <p className="mt-2 text-ember-red text-xs bg-ember-red/10 p-2 rounded-lg">{error}</p>}
      </GlassCard>

      {loading ? (
        <LoadingSpinner isLoading={true} message="Generating extreme scenario…" />
      ) : scenario && (
        <>
          {/* ── Type badge + similarity ── */}
          <div className="flex flex-wrap items-center gap-3">
            <span className="px-4 py-2 rounded-full bg-ember-red/20 text-ember-red text-sm font-semibold border border-ember-red/30">
              {EXTREME_TYPE_LABELS[scenario.extreme_type] || scenario.extreme_type}
            </span>
            <span className="text-smoke-gray text-xs">
              Distribution similarity: {((scenario.distribution_similarity ?? 0) * 100).toFixed(0)}%
            </span>
            {scenario.seed_used != null && (
              <span className="flex items-center gap-1 text-safe-green text-xs bg-safe-green/10 border border-safe-green/30 px-2.5 py-1 rounded-full">
                <Lock size={10} />
                Seed: {scenario.seed_used}
              </span>
            )}
          </div>

          {/* ── Metric cards ── */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <MetricCard
              icon={AlertTriangle}
              label="Danger Score"
              value={`${metrics.danger_score ?? '—'}`}
              sub="out of 100"
              color={
                (metrics.danger_score ?? 0) >= 75 ? '#E63946' :
                (metrics.danger_score ?? 0) >= 50 ? '#FF6B35' : '#FF9F1C'
              }
            />
            <MetricCard
              icon={TrendingUp}
              label="Spread Rate"
              value={`${metrics.spread_rate_ha_per_hour ?? '—'}`}
              sub="ha / hour (est.)"
              color="#FF6B35"
            />
            <MetricCard
              icon={Wind}
              label="FWI Percentile"
              value={`${metrics.fwi_percentile ?? '—'}%`}
              sub="vs historical data"
              color="#a78bfa"
            />
            <MetricCard
              icon={Thermometer}
              label="Anomaly Features"
              value={Object.values(anomalyFlags).filter(Boolean).length}
              sub="features > 2σ from mean"
              color="#E63946"
            />
          </div>

          {/* ── Main data + classification ── */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Generated scenario */}
            <GlassCard padding="p-5">
              <DataTable
                title="Generated Extreme Scenario"
                data={scenario.scenario}
                color="#E63946"
                anomalyFlags={anomalyFlags}
              />
            </GlassCard>

            {/* Real vs generated means */}
            <GlassCard padding="p-5">
              {scenario.comparison && (
                <div className="space-y-4">
                  <DataTable title="Real Data Mean" data={scenario.comparison.real_mean} color="#52B788" />
                  <DataTable title="Generated Data Mean" data={scenario.comparison.generated_mean} color="#FF6B35" />
                </div>
              )}
            </GlassCard>

            {/* Classification result */}
            <GlassCard padding="p-5">
              <ClassificationBadge classification={scenario.classification} />

              {/* Feature deviation bars */}
              {Object.keys(deviations).length > 0 && (
                <div className="mt-4">
                  <p className="text-smoke-gray text-xs font-medium mb-3">Deviation from Real Mean</p>
                  <div className="space-y-2.5">
                    {Object.entries(deviations).map(([key, pct]) => (
                      <DeviationBar key={key} label={key} pct={pct} anomaly={anomalyFlags[key]} />
                    ))}
                  </div>
                </div>
              )}
            </GlassCard>
          </div>

          {/* ── Distribution comparison charts ── */}
          <GlassCard padding="p-5">
            <p className="text-white font-semibold text-sm mb-4">Distribution Comparison: Real vs Generated</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              <div>
                <p className="text-safe-green text-xs font-medium mb-2">Real Data Means</p>
                <BarChart
                  data={distData.map(d => ({ name: d.name, value: d.real }))}
                  dataKey="value" xKey="name" color="#52B788"
                />
              </div>
              <div>
                <p className="text-ember-red text-xs font-medium mb-2">Generated Scenario</p>
                <BarChart
                  data={distData.map(d => ({ name: d.name, value: d.generated }))}
                  dataKey="value" xKey="name" color="#E63946"
                />
              </div>
            </div>
          </GlassCard>

          {/* ── History ── */}
          {history.length > 1 && (
            <GlassCard padding="p-5">
              <p className="text-white font-semibold text-sm mb-4">Generation History</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {history.slice(0, 4).map((h, i) => {
                  const rStyle = RISK_LEVELS[h.classification?.risk_level] || RISK_LEVELS['No Risk']
                  return (
                    <motion.div
                      key={i}
                      initial={{ opacity: 0, scale: 0.95 }}
                      animate={{ opacity: 1, scale: 1 }}
                      transition={{ delay: i * 0.05 }}
                      className="p-3 rounded-xl bg-white/5 border border-white/5"
                    >
                      <div className="flex items-center justify-between mb-2">
                        <p className="text-ember-red text-[10px] font-semibold">
                          {EXTREME_TYPE_LABELS[h.extreme_type]?.split(' ').slice(0, 3).join(' ') || h.extreme_type}
                        </p>
                        {h.classification?.risk_level && (
                          <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full"
                            style={{ backgroundColor: rStyle.color + '22', color: rStyle.color }}>
                            {h.classification.risk_level}
                          </span>
                        )}
                      </div>
                      {Object.entries(h.scenario).slice(0, 3).map(([k, v]) => (
                        <div key={k} className="flex justify-between text-[10px]">
                          <span className="text-smoke-gray">{k.replace(/_/g, ' ')}</span>
                          <span className="text-white">{typeof v === 'number' ? v.toFixed(1) : v}</span>
                        </div>
                      ))}
                      {h.metrics?.danger_score != null && (
                        <div className="mt-1.5 pt-1.5 border-t border-white/5 flex justify-between text-[10px]">
                          <span className="text-smoke-gray">Danger</span>
                          <span className="text-fire-orange font-semibold">{h.metrics.danger_score}</span>
                        </div>
                      )}
                    </motion.div>
                  )
                })}
              </div>
            </GlassCard>
          )}
        </>
      )}
    </div>
  )
}

export default GAN
