import React, { useState } from 'react'
import { motion } from 'framer-motion'
import { CheckCircle, XCircle, MinusCircle } from 'lucide-react'
import GlassCard from '../components/GlassCard'
import DocumentUploader from '../components/DocumentUploader'
import LoadingSpinner from '../components/LoadingSpinner'
import { analyzePolicy } from '../utils/api'

const MOCK_RESULT = {
  summary: 'This policy document establishes a comprehensive framework for wildfire prevention, preparedness, response, and recovery across state-managed forest lands. Key provisions include mandatory fuel reduction zones within 100 feet of structures, annual evacuation plan updates, and inter-agency coordination protocols with CAL FIRE and USDA Forest Service.',
  entities: {
    organizations: ['CAL FIRE', 'USDA Forest Service', 'Air Resources Board'],
    locations: ['California', 'Sierra Nevada', 'WUI zones'],
    dates: ['January 1, 2024', 'December 31, 2024'],
    miscellaneous: ['AB 38', 'SB 901', 'Executive Order N-82-20'],
  },
  compliance_checklist: [
    { item: 'Fuel reduction zones', status: 'detailed' },
    { item: 'Evacuation plans', status: 'detailed' },
    { item: 'Resource allocation', status: 'mentioned' },
    { item: 'Inter-agency coordination', status: 'mentioned' },
    { item: 'Public notification procedures', status: 'not_mentioned' },
  ],
  document_length: 5420,
  processing_time: 8.5,
}

const ENTITY_COLORS = {
  organizations: { bg: 'bg-blue-500/20', text: 'text-blue-300', border: 'border-blue-500/30' },
  locations: { bg: 'bg-safe-green/20', text: 'text-safe-green', border: 'border-safe-green/30' },
  dates: { bg: 'bg-yellow-500/20', text: 'text-yellow-300', border: 'border-yellow-500/30' },
  miscellaneous: { bg: 'bg-smoke-gray/20', text: 'text-smoke-gray', border: 'border-smoke-gray/30' },
}

const StatusIcon = ({ status }) => {
  if (status === 'detailed') return <CheckCircle size={14} className="text-safe-green shrink-0" />
  if (status === 'mentioned') return <MinusCircle size={14} className="text-fire-orange shrink-0" />
  return <XCircle size={14} className="text-ember-red shrink-0" />
}

const StatusBadge = ({ status }) => {
  const styles = {
    detailed: 'bg-safe-green/20 text-safe-green',
    mentioned: 'bg-fire-orange/20 text-fire-orange',
    not_mentioned: 'bg-ember-red/20 text-ember-red',
  }
  return (
    <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${styles[status] || styles.not_mentioned}`}>
      {status.replace(/_/g, ' ')}
    </span>
  )
}

const PolicyAI = () => {
  const [result, setResult] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const handleUpload = async (file) => {
    setLoading(true)
    setError('')
    try {
      const data = await analyzePolicy(file)
      setResult(data)
    } catch (e) {
      setError(e.message)
      setResult(MOCK_RESULT)
    } finally {
      setLoading(false)
    }
  }

  const loadSample = () => {
    setResult(MOCK_RESULT)
  }

  return (
    <div className="p-6 space-y-6">
      {/* Upload panel */}
      <GlassCard padding="p-5">
        <div className="flex items-center justify-between mb-4">
          <p className="text-white font-semibold text-sm">Upload Policy Document</p>
          <button
            onClick={loadSample}
            className="text-xs text-fire-orange hover:text-fire-orange/80 underline transition-colors"
          >
            Load sample
          </button>
        </div>
        <DocumentUploader onUpload={handleUpload} isLoading={loading} />
        {error && <p className="mt-2 text-ember-red text-xs">{error} (mock result shown)</p>}
      </GlassCard>

      {loading && <LoadingSpinner isLoading={true} message="Analyzing document with AI…" />}

      {!loading && result && (
        <>
          {/* Summary */}
          <GlassCard padding="p-5">
            <div className="flex items-center justify-between mb-3">
              <p className="text-white font-semibold text-sm">AI-Generated Summary</p>
              <div className="flex gap-3 text-xs text-smoke-gray">
                <span>{result.document_length?.toLocaleString()} chars</span>
                <span>{result.processing_time?.toFixed(1)}s</span>
              </div>
            </div>
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              className="p-4 rounded-xl bg-white/5 border border-white/10"
            >
              <p className="text-smoke-gray text-sm leading-relaxed">{result.summary}</p>
            </motion.div>
          </GlassCard>

          {/* Entities + Checklist */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Named entities */}
            <GlassCard padding="p-5">
              <p className="text-white font-semibold text-sm mb-4">Named Entities</p>
              <div className="space-y-4">
                {Object.entries(result.entities || {}).map(([type, items]) => {
                  if (!items?.length) return null
                  const style = ENTITY_COLORS[type] || ENTITY_COLORS.miscellaneous
                  return (
                    <div key={type}>
                      <p className="text-smoke-gray text-xs font-medium capitalize mb-2">{type}</p>
                      <div className="flex flex-wrap gap-2">
                        {items.map((item, i) => (
                          <motion.span
                            key={i}
                            initial={{ opacity: 0, scale: 0.9 }}
                            animate={{ opacity: 1, scale: 1 }}
                            transition={{ delay: i * 0.04 }}
                            className={`px-2.5 py-1 rounded-full text-xs font-medium border ${style.bg} ${style.text} ${style.border}`}
                          >
                            {item}
                          </motion.span>
                        ))}
                      </div>
                    </div>
                  )
                })}
              </div>
            </GlassCard>

            {/* Compliance checklist */}
            <GlassCard padding="p-5">
              <p className="text-white font-semibold text-sm mb-4">Policy Compliance Checklist</p>
              <div className="space-y-2">
                {(result.compliance_checklist || []).map((item, i) => (
                  <motion.div
                    key={i}
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: i * 0.06 }}
                    className="flex items-center justify-between p-3 rounded-xl bg-white/5 border border-white/5"
                  >
                    <div className="flex items-center gap-2">
                      <StatusIcon status={item.status} />
                      <span className="text-white text-xs">{item.item}</span>
                    </div>
                    <StatusBadge status={item.status} />
                  </motion.div>
                ))}
              </div>

              {/* Summary stats */}
              <div className="mt-4 grid grid-cols-3 gap-2 text-center">
                {[
                  { label: 'Detailed', count: result.compliance_checklist?.filter(i => i.status === 'detailed').length ?? 0, color: 'text-safe-green' },
                  { label: 'Mentioned', count: result.compliance_checklist?.filter(i => i.status === 'mentioned').length ?? 0, color: 'text-fire-orange' },
                  { label: 'Missing', count: result.compliance_checklist?.filter(i => i.status === 'not_mentioned').length ?? 0, color: 'text-ember-red' },
                ].map(({ label, count, color }) => (
                  <div key={label} className="p-2 rounded-lg bg-white/5">
                    <p className={`text-lg font-bold ${color}`}>{count}</p>
                    <p className="text-smoke-gray text-[10px]">{label}</p>
                  </div>
                ))}
              </div>
            </GlassCard>
          </div>
        </>
      )}

      {!loading && !result && (
        <GlassCard padding="p-8" className="text-center">
          <p className="text-smoke-gray text-sm">Upload a PDF or text document to analyze wildfire policies</p>
          <p className="text-smoke-gray text-xs mt-2">Supports NWCG reports, CAL FIRE annual reports, UNEP Wildfire reports</p>
        </GlassCard>
      )}
    </div>
  )
}

export default PolicyAI
