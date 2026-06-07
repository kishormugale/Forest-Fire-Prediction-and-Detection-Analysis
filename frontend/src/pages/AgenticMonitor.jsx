import React, { useState, useEffect, useRef, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { AlertTriangle, AlertCircle, Info, Shield, Truck, Wind } from 'lucide-react'
import GlassCard from '../components/GlassCard'
import GaugeMeter from '../components/GaugeMeter'
import LeafletMap from '../components/LeafletMap'
import { getAlertAgentStatus, getDroneDetections, getStrategyRecommendations } from '../utils/api'
import { POLLING_INTERVALS } from '../utils/constants'

const MOCK_ALERT = {
  status: 'active',
  current_conditions: { temperature: 35.0, humidity: 25.0, wind_speed: 20.0, fwi: 32.0 },
  thresholds: { temperature: 30.0, humidity: 30.0, wind_speed: 15.0, fwi: 25.0 },
  alerts: [
    { type: 'high_temperature', severity: 'warning', message: 'Temperature exceeds threshold (35.0°C > 30.0°C)', timestamp: new Date(Date.now() - 300000).toISOString() },
    { type: 'low_humidity', severity: 'warning', message: 'Humidity below threshold (25.0% < 30.0%)', timestamp: new Date(Date.now() - 240000).toISOString() },
    { type: 'high_fwi', severity: 'critical', message: 'Fire Weather Index critical (32.0 > 25.0)', timestamp: new Date(Date.now() - 120000).toISOString() },
  ],
}

const MOCK_DRONE = {
  detections: [
    { frame_id: 1521, timestamp: new Date(Date.now() - 30000).toISOString(), smoke_detected: true, confidence: 0.91, coordinates: { lat: 36.502, lon: -119.487 } },
    { frame_id: 1522, timestamp: new Date(Date.now() - 20000).toISOString(), smoke_detected: true, confidence: 0.88, coordinates: { lat: 36.505, lon: -119.490 } },
    { frame_id: 1523, timestamp: new Date(Date.now() - 10000).toISOString(), smoke_detected: false, confidence: 0.72, coordinates: { lat: 36.508, lon: -119.493 } },
  ],
  current_frame: '/api/images/smoke_sample_1.jpg',
  total_detections: 15,
}

const MOCK_STRATEGY = {
  recommendations: [
    { priority: 1, action: 'Deploy fire crews to Zone A', reason: 'High-risk cluster detected with FWI > 30', resources: ['3 fire crews', '2 helicopters'] },
    { priority: 2, action: 'Establish containment line at northern perimeter', reason: 'Predicted fire spread direction based on wind data', resources: ['Bulldozers', 'Hand crews'] },
    { priority: 3, action: 'Initiate evacuation advisory for Zone B', reason: 'Critical fire weather conditions', resources: ['Law enforcement', 'Emergency services'] },
  ],
  containment_zones: [{ zone_id: 'A', coordinates: [[36.50, -119.50], [36.52, -119.50], [36.52, -119.48], [36.50, -119.48]] }],
  resource_allocation: { fire_crews: 8, helicopters: 3, bulldozers: 2 },
  simulated_spread: { current_area: 100, predicted_24h: 250, predicted_48h: 450 },
}

const SeverityIcon = ({ severity, size = 14 }) => {
  if (severity === 'critical') return <AlertTriangle size={size} className="text-ember-red" />
  if (severity === 'warning') return <AlertCircle size={size} className="text-fire-orange" />
  return <Info size={size} className="text-smoke-gray" />
}

const AgenticMonitor = () => {
  const [alertData, setAlertData] = useState(MOCK_ALERT)
  const [droneData, setDroneData] = useState(MOCK_DRONE)
  const [strategyData, setStrategyData] = useState(MOCK_STRATEGY)
  const [alertLog, setAlertLog] = useState(MOCK_ALERT.alerts)
  const alertIntervalRef = useRef(null)
  const droneIntervalRef = useRef(null)
  const strategyIntervalRef = useRef(null)

  const fetchAlert = useCallback(async () => {
    try {
      const data = await getAlertAgentStatus()
      setAlertData(data)
      if (data.alerts?.length) {
        setAlertLog(prev => {
          const newAlerts = data.alerts.filter(a =>
            !prev.some(p => p.timestamp === a.timestamp && p.type === a.type)
          )
          return [...newAlerts, ...prev].slice(0, 20)
        })
      }
    } catch { /* use mock */ }
  }, [])

  const fetchDrone = useCallback(async () => {
    try {
      const data = await getDroneDetections()
      setDroneData(data)
    } catch { /* use mock */ }
  }, [])

  const fetchStrategy = useCallback(async () => {
    try {
      const data = await getStrategyRecommendations()
      setStrategyData(data)
    } catch { /* use mock */ }
  }, [])

  useEffect(() => {
    fetchAlert(); fetchDrone(); fetchStrategy()
    alertIntervalRef.current = setInterval(fetchAlert, POLLING_INTERVALS.alertAgent)
    droneIntervalRef.current = setInterval(fetchDrone, POLLING_INTERVALS.droneAgent)
    strategyIntervalRef.current = setInterval(fetchStrategy, POLLING_INTERVALS.strategyAgent)
    return () => {
      clearInterval(alertIntervalRef.current)
      clearInterval(droneIntervalRef.current)
      clearInterval(strategyIntervalRef.current)
    }
  }, [fetchAlert, fetchDrone, fetchStrategy])

  const conds = alertData?.current_conditions ?? {}
  const resources = strategyData?.resource_allocation ?? {}
  const spread = strategyData?.simulated_spread ?? {}

  // Map clusters from containment zones
  const mapClusters = (strategyData?.containment_zones ?? []).map((z, i) => ({
    cluster_id: i,
    center: { lat: z.coordinates[0][0], lon: z.coordinates[0][1] },
    points: 20,
    risk_level: 'High',
  }))

  return (
    <div className="p-6 space-y-6">
      {/* Live gauges */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <GlassCard padding="p-4" className="flex flex-col items-center">
          <GaugeMeter value={conds.temperature ?? 0} min={0} max={50} label="Temperature" unit="°C" size={130} />
        </GlassCard>
        <GlassCard padding="p-4" className="flex flex-col items-center">
          <GaugeMeter value={conds.humidity ?? 0} min={0} max={100} label="Humidity" unit="%" size={130} />
        </GlassCard>
        <GlassCard padding="p-4" className="flex flex-col items-center">
          <GaugeMeter value={conds.wind_speed ?? 0} min={0} max={40} label="Wind Speed" unit="m/s" size={130} />
        </GlassCard>
        <GlassCard padding="p-4" className="flex flex-col items-center">
          <GaugeMeter value={conds.fwi ?? 0} min={0} max={60} label="FWI Index" unit="" size={130} />
        </GlassCard>
      </div>

      {/* Alert log + Drone feed */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Alert log */}
        <GlassCard padding="p-5">
          <div className="flex items-center justify-between mb-4">
            <p className="text-white font-semibold text-sm">Alert Log</p>
            <div className="flex items-center gap-1.5">
              <div className="w-2 h-2 rounded-full bg-safe-green animate-pulse" />
              <span className="text-smoke-gray text-xs">Live</span>
            </div>
          </div>
          <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
            <AnimatePresence>
              {alertLog.map((alert, i) => (
                <motion.div
                  key={`${alert.timestamp}-${alert.type}`}
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: 10 }}
                  transition={{ delay: i * 0.03 }}
                  className={`flex items-start gap-3 p-3 rounded-xl border ${
                    alert.severity === 'critical' ? 'bg-ember-red/10 border-ember-red/20' :
                    alert.severity === 'warning' ? 'bg-fire-orange/10 border-fire-orange/20' :
                    'bg-white/5 border-white/5'
                  }`}
                >
                  <SeverityIcon severity={alert.severity} />
                  <div className="flex-1 min-w-0">
                    <p className="text-white text-xs font-medium truncate">{alert.message}</p>
                    <p className="text-smoke-gray text-[10px] mt-0.5">
                      {new Date(alert.timestamp).toLocaleTimeString()}
                    </p>
                  </div>
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        </GlassCard>

        {/* Drone feed */}
        <GlassCard padding="p-5">
          <div className="flex items-center justify-between mb-4">
            <p className="text-white font-semibold text-sm">Drone Smoke Detection Feed</p>
            <span className="text-smoke-gray text-xs">{droneData?.total_detections ?? 0} total detections</span>
          </div>

          {/* Current frame */}
          <div className="relative rounded-xl overflow-hidden bg-black/30 mb-3" style={{ height: 140 }}>
            <img
              src={droneData?.current_frame}
              alt="Drone feed"
              className="w-full h-full object-cover"
              onError={e => { e.target.style.display = 'none' }}
            />
            <div className="absolute top-2 left-2 flex items-center gap-1.5 bg-black/60 px-2 py-1 rounded-lg">
              <div className="w-2 h-2 rounded-full bg-ember-red animate-pulse" />
              <span className="text-white text-[10px] font-semibold">LIVE</span>
            </div>
          </div>

          {/* Recent detections */}
          <div className="space-y-1.5">
            {(droneData?.detections ?? []).slice(0, 3).map((d, i) => (
              <div key={i} className="flex items-center justify-between p-2 rounded-lg bg-white/5 text-xs">
                <span className="text-smoke-gray">Frame #{d.frame_id}</span>
                <span className={d.smoke_detected ? 'text-fire-orange font-semibold' : 'text-safe-green'}>
                  {d.smoke_detected ? 'Smoke' : 'Clear'}
                </span>
                <span className="text-white">{(d.confidence * 100).toFixed(0)}%</span>
                <span className="text-smoke-gray">{new Date(d.timestamp).toLocaleTimeString()}</span>
              </div>
            ))}
          </div>
        </GlassCard>
      </div>

      {/* Strategy recommendations */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <GlassCard padding="p-5" className="lg:col-span-2">
          <p className="text-white font-semibold text-sm mb-4">Containment Strategy Recommendations</p>
          <div className="space-y-3">
            {(strategyData?.recommendations ?? []).map((rec, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.08 }}
                className="p-4 rounded-xl bg-white/5 border border-white/5"
              >
                <div className="flex items-start gap-3">
                  <span className="flex items-center justify-center w-6 h-6 rounded-full bg-fire-orange text-white text-xs font-bold shrink-0">
                    {rec.priority}
                  </span>
                  <div className="flex-1">
                    <p className="text-white text-sm font-semibold">{rec.action}</p>
                    <p className="text-smoke-gray text-xs mt-1">{rec.reason}</p>
                    <div className="flex flex-wrap gap-1.5 mt-2">
                      {(rec.resources ?? []).map((r, j) => (
                        <span key={j} className="px-2 py-0.5 rounded-full bg-fire-orange/20 text-fire-orange text-[10px] font-medium">
                          {r}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
        </GlassCard>

        {/* Resource allocation + spread */}
        <div className="space-y-4">
          <GlassCard padding="p-5">
            <p className="text-white font-semibold text-sm mb-4">Resource Allocation</p>
            <div className="space-y-3">
              {[
                { key: 'fire_crews', label: 'Fire Crews', icon: Shield, max: 15 },
                { key: 'helicopters', label: 'Helicopters', icon: Wind, max: 8 },
                { key: 'bulldozers', label: 'Bulldozers', icon: Truck, max: 6 },
              ].map(({ key, label, icon: Icon, max }) => (
                <div key={key}>
                  <div className="flex items-center justify-between text-xs mb-1">
                    <div className="flex items-center gap-1.5 text-smoke-gray">
                      <Icon size={12} />
                      <span>{label}</span>
                    </div>
                    <span className="text-white font-semibold">{resources[key] ?? 0}</span>
                  </div>
                  <div className="w-full h-1.5 bg-white/10 rounded-full">
                    <div
                      className="h-full bg-fire-orange rounded-full transition-all duration-500"
                      style={{ width: `${Math.min(100, ((resources[key] ?? 0) / max) * 100)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </GlassCard>

          <GlassCard padding="p-5">
            <p className="text-white font-semibold text-sm mb-4">Simulated Fire Spread</p>
            <div className="space-y-2">
              {[
                { label: 'Current Area', value: spread.current_area, color: 'text-safe-green' },
                { label: '24h Predicted', value: spread.predicted_24h, color: 'text-fire-orange' },
                { label: '48h Predicted', value: spread.predicted_48h, color: 'text-ember-red' },
              ].map(({ label, value, color }) => (
                <div key={label} className="flex justify-between items-center p-2 rounded-lg bg-white/5">
                  <span className="text-smoke-gray text-xs">{label}</span>
                  <span className={`font-bold text-sm ${color}`}>{value} ha</span>
                </div>
              ))}
            </div>
          </GlassCard>
        </div>
      </div>

      {/* Fire spread map */}
      <div className="glass-card p-0 overflow-hidden rounded-2xl" style={{ height: 360 }}>
        <div className="p-4 border-b border-white/10">
          <p className="text-white font-semibold text-sm">Simulated Fire Spread Map</p>
        </div>
        <div style={{ height: 310 }}>
          <LeafletMap
            center={[36.51, -119.49]}
            zoom={11}
            clusters={mapClusters}
            hotspots={(droneData?.detections ?? []).map(d => ({
              lat: d.coordinates?.lat,
              lon: d.coordinates?.lon,
              brightness: d.confidence * 500,
            }))}
          />
        </div>
      </div>
    </div>
  )
}

export default AgenticMonitor
