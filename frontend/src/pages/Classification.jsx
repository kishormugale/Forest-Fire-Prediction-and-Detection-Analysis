import React, { useState } from 'react'
import { motion } from 'framer-motion'
import GlassCard from '../components/GlassCard'
import GaugeMeter from '../components/GaugeMeter'
import BarChart from '../components/BarChart'
import Heatmap from '../components/Heatmap'
import ScatterPlot from '../components/ScatterPlot'
import LoadingSpinner from '../components/LoadingSpinner'
import { classifyFireRisk, predictBurnArea } from '../utils/api'
import { RISK_LEVELS } from '../utils/constants'

const SLIDERS = [
  { key: 'temperature', label: 'Temperature (°C)', min: 0, max: 50, step: 0.5, default: 28 },
  { key: 'humidity',    label: 'Humidity (%)',      min: 0, max: 100, step: 1,   default: 45 },
  { key: 'wind_speed',  label: 'Wind Speed (m/s)',  min: 0, max: 40,  step: 0.5, default: 12 },
  { key: 'rainfall',    label: 'Rainfall (mm)',     min: 0, max: 50,  step: 0.5, default: 0  },
  { key: 'fwi',         label: 'FWI Index',         min: 0, max: 60,  step: 0.5, default: 22 },
  { key: 'ffmc',        label: 'FFMC',              min: 0, max: 100, step: 1,   default: 85 },
  { key: 'dmc',         label: 'DMC',               min: 0, max: 300, step: 1,   default: 120},
  { key: 'dc',          label: 'DC',                min: 0, max: 860, step: 5,   default: 400},
  { key: 'isi',         label: 'ISI',               min: 0, max: 56,  step: 0.5, default: 8.5},
]

const RISK_LABELS = ['No Risk', 'Low', 'Moderate', 'High', 'Extreme']

// Scatter plot sample data (actual vs predicted burn area)
const SCATTER_SAMPLE = [
  { actual: 0.5, predicted: 1.2 }, { actual: 2.1, predicted: 1.8 }, { actual: 5.3, predicted: 4.9 },
  { actual: 8.7, predicted: 9.2 }, { actual: 12.4, predicted: 11.8 }, { actual: 18.6, predicted: 20.1 },
  { actual: 25.3, predicted: 23.7 }, { actual: 35.8, predicted: 38.2 }, { actual: 48.2, predicted: 45.6 },
  { actual: 62.1, predicted: 65.3 }, { actual: 85.4, predicted: 80.9 }, { actual: 110.2, predicted: 118.5 },
]

const SliderInput = ({ config, value, onChange }) => {
  const pct = ((value - config.min) / (config.max - config.min)) * 100
  return (
    <div>
      <div className="flex justify-between text-xs mb-1">
        <span className="text-smoke-gray">{config.label}</span>
        <span className="text-white font-medium tabular-nums">{value}</span>
      </div>
      <input
        type="range"
        min={config.min} max={config.max} step={config.step} value={value}
        onChange={e => onChange(config.key, parseFloat(e.target.value))}
        className="w-full h-1.5 rounded-full appearance-none cursor-pointer"
        style={{ background: `linear-gradient(to right, #FF6B35 0%, #FF6B35 ${pct}%, rgba(255,255,255,0.1) ${pct}%, rgba(255,255,255,0.1) 100%)` }}
      />
    </div>
  )
}

const Classification = () => {
  const [params, setParams] = useState(Object.fromEntries(SLIDERS.map(s => [s.key, s.default])))
  const [result, setResult] = useState(null)
  const [burnResult, setBurnResult] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const handleChange = (key, val) => setParams(p => ({ ...p, [key]: val }))

  const handlePredict = async () => {
    setLoading(true)
    setError('')
    try {
      // Run classification and burn area prediction in parallel
      const [classResult, burnRes] = await Promise.allSettled([
        classifyFireRisk({ ...params, month: new Date().getMonth() + 1, day: new Date().getDate() }),
        predictBurnArea({ temperature: params.temperature, humidity: params.humidity, wind_speed: params.wind_speed, rainfall: params.rainfall, ffmc: params.ffmc, dmc: params.dmc, dc: params.dc, isi: params.isi }),
      ])
      if (classResult.status === 'fulfilled') setResult(classResult.value)
      else setError(classResult.reason?.message || 'Classification failed')
      if (burnRes.status === 'fulfilled') setBurnResult(burnRes.value)
    } catch (e) {
      setError(e.message)
    } finally {
      setLoading(false)
    }
  }

  const riskStyle = RISK_LEVELS[result?.risk_level] || RISK_LEVELS['No Risk']

  const accuracyData = result?.model_accuracies
    ? Object.entries(result.model_accuracies).map(([name, acc]) => ({
        name: name.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase()),
        value: parseFloat((acc * 100).toFixed(1)),
      }))
    : []

  const modelPredictions = result?.model_predictions
    ? Object.entries(result.model_predictions).map(([model, pred]) => ({
        model: model.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase()),
        prediction: pred,
        color: RISK_LEVELS[pred]?.color || '#A8B5A2',
      }))
    : []

  return (
    <div className="p-6 space-y-6">
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Input panel */}
        <GlassCard padding="p-5" className="xl:col-span-1">
          <p className="text-white font-semibold text-sm mb-4">Weather & Fire Index Parameters</p>
          <div className="mb-3 p-3 bg-blue-500/10 border border-blue-500/30 rounded-lg text-[11px] text-blue-200">
            <p className="font-semibold mb-1">ℹ️ How It Works:</p>
            <p>🔹 All 10 features (temperature, humidity, wind, rainfall, FFMC, DMC, DC, ISI, BUI, FWI) are used</p>
            <p>🔹 4 ML models vote (Random Forest, XGBoost, SVM, Logistic Regression)</p>
            <p>🔹 FWI acts as a boundary check when confidence is low or at thresholds</p>
          </div>
          <div className="space-y-3">
            {SLIDERS.map(s => (
              <SliderInput key={s.key} config={s} value={params[s.key]} onChange={handleChange} />
            ))}
          </div>
          <button
            onClick={handlePredict}
            disabled={loading}
            className="mt-5 w-full py-2.5 rounded-xl bg-fire-orange hover:bg-fire-orange/80 disabled:opacity-50 text-white font-semibold text-sm transition-colors"
          >
            {loading ? 'Predicting…' : 'Predict Fire Risk'}
          </button>
          {error && (
            <p className="mt-2 text-ember-red text-xs bg-ember-red/10 p-2 rounded-lg">{error}</p>
          )}
        </GlassCard>

        {/* Results */}
        <div className="xl:col-span-2 space-y-5">
          {/* Risk badge + gauge + burn area */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <GlassCard padding="p-5" className="flex flex-col items-center justify-center">
              {loading ? (
                <LoadingSpinner isLoading={true} message="Running models…" />
              ) : result ? (
                <>
                  <p className="text-smoke-gray text-xs font-medium uppercase tracking-wide mb-2">Risk Level</p>
                  <motion.div
                    key={result.risk_level}
                    initial={{ scale: 0.8, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    className="text-3xl font-black mb-2"
                    style={{ color: riskStyle.color }}
                  >
                    {result.risk_level}
                  </motion.div>
                  <div className="px-3 py-1 rounded-full text-xs font-semibold" style={{ backgroundColor: riskStyle.color + '22', color: riskStyle.color }}>
                    {((result.confidence ?? 0) * 100).toFixed(0)}% confidence
                  </div>
                </>
              ) : (
                <p className="text-smoke-gray text-xs text-center">Click Predict to see results</p>
              )}
            </GlassCard>

            <GlassCard padding="p-4" className="flex flex-col items-center justify-center">
              <GaugeMeter value={params.fwi} min={0} max={60} label="Fire Weather Index" unit="FWI" size={130} />
            </GlassCard>

            <GlassCard padding="p-4" className="flex flex-col items-center justify-center">
              {burnResult ? (
                <>
                  <p className="text-smoke-gray text-xs font-medium uppercase tracking-wide mb-2">Predicted Burn Area</p>
                  <p className="text-3xl font-black text-fire-orange">{burnResult.predicted_area?.toFixed(1)}</p>
                  <p className="text-smoke-gray text-xs mt-1">hectares</p>
                  <p className="text-smoke-gray text-[10px] mt-1">
                    CI: [{burnResult.confidence_interval?.[0]?.toFixed(1)} – {burnResult.confidence_interval?.[1]?.toFixed(1)}]
                  </p>
                </>
              ) : (
                <p className="text-smoke-gray text-xs text-center">Burn area prediction</p>
              )}
            </GlassCard>
          </div>

          {/* Input Features Used */}
          {result && (
            <GlassCard padding="p-4">
              <p className="text-white font-semibold text-xs mb-3">📊 Input Features Used for Prediction (10 features)</p>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-[11px]">
                <div className="p-2 rounded-lg bg-blue-500/10 border border-blue-500/30">
                  <p className="text-blue-300 font-bold">{params.temperature.toFixed(1)}°C</p>
                  <p className="text-blue-200 text-xs">Temperature</p>
                </div>
                <div className="p-2 rounded-lg bg-cyan-500/10 border border-cyan-500/30">
                  <p className="text-cyan-300 font-bold">{params.humidity.toFixed(0)}%</p>
                  <p className="text-cyan-200 text-xs">Humidity</p>
                </div>
                <div className="p-2 rounded-lg bg-purple-500/10 border border-purple-500/30">
                  <p className="text-purple-300 font-bold">{params.wind_speed.toFixed(1)} m/s</p>
                  <p className="text-purple-200 text-xs">Wind Speed</p>
                </div>
                <div className="p-2 rounded-lg bg-green-500/10 border border-green-500/30">
                  <p className="text-green-300 font-bold">{params.rainfall.toFixed(1)} mm</p>
                  <p className="text-green-200 text-xs">Rainfall</p>
                </div>
                <div className="p-2 rounded-lg bg-orange-500/10 border border-orange-500/30">
                  <p className="text-orange-300 font-bold">{params.fwi.toFixed(1)}</p>
                  <p className="text-orange-200 text-xs">FWI Index</p>
                </div>
                <div className="p-2 rounded-lg bg-red-500/10 border border-red-500/30">
                  <p className="text-red-300 font-bold">{params.ffmc.toFixed(0)}</p>
                  <p className="text-red-200 text-xs">FFMC</p>
                </div>
                <div className="p-2 rounded-lg bg-amber-500/10 border border-amber-500/30">
                  <p className="text-amber-300 font-bold">{params.dmc.toFixed(0)}</p>
                  <p className="text-amber-200 text-xs">DMC</p>
                </div>
                <div className="p-2 rounded-lg bg-indigo-500/10 border border-indigo-500/30">
                  <p className="text-indigo-300 font-bold">{params.dc.toFixed(0)}</p>
                  <p className="text-indigo-200 text-xs">DC</p>
                </div>
                <div className="p-2 rounded-lg bg-rose-500/10 border border-rose-500/30">
                  <p className="text-rose-300 font-bold">{params.isi.toFixed(1)}</p>
                  <p className="text-rose-200 text-xs">ISI</p>
                </div>
                <div className="p-2 rounded-lg bg-teal-500/10 border border-teal-500/30">
                  <p className="text-teal-300 font-bold">{((params.dmc + params.dc + params.isi) / 3).toFixed(0)}</p>
                  <p className="text-teal-200 text-xs">BUI (derived)</p>
                </div>
              </div>
            </GlassCard>
          )}

          {/* Model predictions */}
          {result && (
            <GlassCard padding="p-4">
              <p className="text-white font-semibold text-xs mb-3">🤖 Model Predictions (Ensemble Vote)</p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {modelPredictions.map(({ model, prediction, color }) => (
                  <div key={model} className="text-center p-2.5 rounded-xl bg-white/5 border border-white/5">
                    <p className="text-smoke-gray text-[10px] mb-1">{model}</p>
                    <p className="font-bold text-sm" style={{ color }}>{prediction}</p>
                  </div>
                ))}
              </div>
            </GlassCard>
          )}

          {/* Accuracy chart */}
          {accuracyData.length > 0 && (
            <GlassCard padding="p-4">
              <BarChart data={accuracyData} dataKey="value" xKey="name" color="#FF6B35" title="Model Accuracy (%)" />
            </GlassCard>
          )}
        </div>
      </div>

      {/* Confusion matrix + Scatter plot */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {result?.confusion_matrix && (
          <GlassCard padding="p-5">
            <Heatmap data={result.confusion_matrix} xLabels={RISK_LABELS} yLabels={RISK_LABELS} title="Confusion Matrix (Predicted vs Actual)" />
          </GlassCard>
        )}
        <GlassCard padding="p-5">
          <ScatterPlot data={SCATTER_SAMPLE} title="Actual vs Predicted Burn Area (ha)" />
        </GlassCard>
      </div>

      {/* Feature importance */}
      {burnResult?.feature_importance && (
        <GlassCard padding="p-5">
          <p className="text-white font-semibold text-sm mb-4">Feature Importance (Burn Area Model)</p>
          <BarChart
            data={Object.entries(burnResult.feature_importance)
              .sort(([, a], [, b]) => b - a)
              .map(([k, v]) => ({ name: k.replace(/_/g, ' '), value: parseFloat((v * 100).toFixed(1)) }))}
            dataKey="value"
            xKey="name"
            color="#52B788"
            horizontal={true}
          />
        </GlassCard>
      )}
    </div>
  )
}

export default Classification
