import React, { useState, useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import { Bell } from 'lucide-react'
import { getAlertAgentStatus } from '../utils/api'
import { FWI_THRESHOLDS, POLLING_INTERVALS } from '../utils/constants'

const PAGE_TITLES = {
  '/overview': 'Overview',
  '/classification': 'Fire Risk Classification',
  '/clustering': 'Hotspot Clustering',
  '/forecasting': 'Fire Risk Forecasting',
  '/image-detection': 'Image Fire Detection',
  '/gan': 'GAN Scenario Generation',
  '/policy-ai': 'Policy AI Analysis',
  '/agentic-monitor': 'Agentic Monitor',
}

const getFwiColor = (fwi) => {
  if (fwi === null || fwi === undefined) return 'text-smoke-gray'
  if (fwi >= FWI_THRESHOLDS.extreme) return 'text-ember-red'
  if (fwi >= FWI_THRESHOLDS.high) return 'text-fire-orange'
  if (fwi >= FWI_THRESHOLDS.moderate) return 'text-yellow-400'
  return 'text-safe-green'
}

const TopBar = () => {
  const location = useLocation()
  const [now, setNow] = useState(new Date())
  const [fwi, setFwi] = useState(null)
  const [alertCount, setAlertCount] = useState(0)

  // Clock tick
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(id)
  }, [])

  // Poll alert agent status
  useEffect(() => {
    const fetchStatus = async () => {
      try {
        const data = await getAlertAgentStatus()
        setFwi(data?.current_conditions?.fwi ?? null)
        setAlertCount(data?.alerts?.length ?? 0)
      } catch {
        // silently ignore — backend may not be running
      }
    }
    fetchStatus()
    const id = setInterval(fetchStatus, POLLING_INTERVALS.topBar)
    return () => clearInterval(id)
  }, [])

  const title = PAGE_TITLES[location.pathname] || 'Dashboard'
  const fwiColor = getFwiColor(fwi)

  return (
    <header className="sticky top-0 z-30 flex items-center justify-between px-6 py-3 bg-forest-dark/80 backdrop-blur border-b border-white/10">
      {/* Left: page title */}
      <h1 className="text-white font-semibold text-base md:text-lg truncate">{title}</h1>

      {/* Center: Live FWI badge */}
      <div className="flex items-center gap-2 px-3 py-1 rounded-full bg-white/5 border border-white/10">
        <span className="text-smoke-gray text-xs font-medium">FWI</span>
        <span className={`text-sm font-bold ${fwiColor}`}>
          {fwi !== null ? fwi.toFixed(1) : '—'}
        </span>
        <span className="w-2 h-2 rounded-full bg-safe-green animate-pulse" />
      </div>

      {/* Right: date/time + alert bell */}
      <div className="flex items-center gap-4">
        <span className="text-smoke-gray text-xs hidden sm:block">
          {now.toLocaleDateString()} {now.toLocaleTimeString()}
        </span>
        <div className="relative">
          <Bell size={18} className="text-smoke-gray hover:text-white cursor-pointer transition-colors" />
          {alertCount > 0 && (
            <span className="absolute -top-1.5 -right-1.5 flex items-center justify-center w-4 h-4 rounded-full bg-ember-red text-white text-[10px] font-bold">
              {alertCount > 9 ? '9+' : alertCount}
            </span>
          )}
        </div>
      </div>
    </header>
  )
}

export default TopBar
