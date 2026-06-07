import React, { useState, useEffect, useCallback } from 'react'
import GlassCard from '../components/GlassCard'
import LeafletMap from '../components/LeafletMap'
import LoadingSpinner from '../components/LoadingSpinner'
import { clusterHotspots } from '../utils/api'

const ALGORITHMS = ['kmeans', 'dbscan', 'hierarchical']

// Fixed-seed deterministic sample coordinates (3 realistic California fire clusters)
const generateSampleCoords = () => {
  const coords = []
  const centers = [
    { lat: 36.5, lon: -119.5 },
    { lat: 37.2, lon: -118.8 },
    { lat: 36.0, lon: -120.2 },
  ]
  let seed = 42
  const rand = () => { seed = (seed * 1664525 + 1013904223) & 0xffffffff; return (seed >>> 0) / 0xffffffff }
  centers.forEach(c => {
    for (let i = 0; i < 25; i++) {
      coords.push({
        lat: parseFloat((c.lat + (rand() - 0.5) * 0.4).toFixed(4)),
        lon: parseFloat((c.lon + (rand() - 0.5) * 0.4).toFixed(4)),
        brightness: parseFloat((300 + rand() * 200).toFixed(1)),
      })
    }
  })
  return coords
}

const SAMPLE_COORDS = generateSampleCoords()

const MOCK_CLUSTERS = [
  { cluster_id: 0, center: { lat: 36.3, lon: -120.1 }, points: 22, avg_brightness: 342, risk_level: 'Low' },
  { cluster_id: 1, center: { lat: 36.8, lon: -119.6 }, points: 35, avg_brightness: 378, risk_level: 'Moderate' },
  { cluster_id: 2, center: { lat: 37.1, lon: -119.2 }, points: 18, avg_brightness: 415, risk_level: 'High' },
  { cluster_id: 3, center: { lat: 36.5, lon: -118.9 }, points: 28, avg_brightness: 460, risk_level: 'High' },
  { cluster_id: 4, center: { lat: 37.4, lon: -120.3 }, points: 12, avg_brightness: 495, risk_level: 'Extreme' },
]

const RISK_COLORS = {
  'No Risk': '#52B788', Low: '#A8D8A8', Moderate: '#FF9F1C', High: '#FF6B35', Extreme: '#E63946',
}

const ClusterRow = ({ cluster, selected, onClick }) => (
  <div
    className={`p-3 rounded-xl cursor-pointer transition-all border ${
      selected ? 'border-fire-orange bg-fire-orange/10' : 'border-white/5 bg-white/5 hover:bg-white/10'
    }`}
    onClick={onClick}
  >
    <div className="flex items-center justify-between mb-1">
      <span className="text-white text-xs font-semibold">Zone {cluster.cluster_id}</span>
      <span
        className="text-[10px] font-bold px-2 py-0.5 rounded-full"
        style={{ backgroundColor: (RISK_COLORS[cluster.risk_level] || '#A8B5A2') + '33', color: RISK_COLORS[cluster.risk_level] || '#A8B5A2' }}
      >
        {cluster.risk_level}
      </span>
    </div>
    <div className="grid grid-cols-2 gap-1 text-[10px] text-smoke-gray">
      <span>Points: {cluster.points}</span>
      <span>Brightness: {cluster.avg_brightness?.toFixed(0)}</span>
      <span>Lat: {cluster.center?.lat?.toFixed(3)}</span>
      <span>Lon: {cluster.center?.lon?.toFixed(3)}</span>
    </div>
  </div>
)

const Clustering = () => {
  const [algorithm, setAlgorithm] = useState('kmeans')
  const [nClusters, setNClusters] = useState(5)
  const [clusters, setClusters] = useState(MOCK_CLUSTERS)
  const [stats, setStats] = useState({ total_hotspots: 75, high_risk_zones: 2, moderate_risk_zones: 1 })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [selectedCluster, setSelectedCluster] = useState(null)

  const runClustering = useCallback(async (algo = algorithm, k = nClusters) => {
    setLoading(true)
    setError('')
    try {
      console.log('Running clustering with:', { algorithm: algo, n_clusters: k, coordinates: SAMPLE_COORDS.length })
      const data = await clusterHotspots({ coordinates: SAMPLE_COORDS, algorithm: algo, n_clusters: k })
      console.log('Clustering result:', data)
      
      if (data.clusters && data.clusters.length > 0) {
        setClusters(data.clusters)
        setStats(data.statistics || {})
      } else {
        console.warn('No clusters returned, using mock data')
        setClusters(MOCK_CLUSTERS)
      }
    } catch (e) {
      console.error('Clustering error:', e)
      setError(e.message || 'Clustering failed')
      setClusters(MOCK_CLUSTERS)
    } finally {
      setLoading(false)
    }
  }, [algorithm, nClusters])

  // Auto-run on mount — intentionally omitting runClustering from deps to
  // avoid re-running on every algorithm/nClusters change (handled by the
  // explicit handleAlgoChange / handleKChange callbacks instead).
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { runClustering() }, [])

  const handleAlgoChange = (a) => {
    setAlgorithm(a)
    runClustering(a, nClusters)
  }

  const handleKChange = (k) => {
    setNClusters(k)
    runClustering(algorithm, k)
  }

  return (
    <div className="p-6 space-y-6">
      {/* Controls */}
      <GlassCard padding="p-4">
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex items-center gap-2">
            <span className="text-smoke-gray text-xs">Algorithm:</span>
            <div className="flex gap-1">
              {ALGORITHMS.map(a => (
                <button
                  key={a}
                  onClick={() => handleAlgoChange(a)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                    algorithm === a ? 'bg-fire-orange text-white' : 'bg-white/10 text-smoke-gray hover:bg-white/20'
                  }`}
                >
                  {a.charAt(0).toUpperCase() + a.slice(1)}
                </button>
              ))}
            </div>
          </div>

          {algorithm !== 'dbscan' && (
            <div className="flex items-center gap-2">
              <span className="text-smoke-gray text-xs">Clusters: {nClusters}</span>
              <input
                type="range" min={2} max={10} value={nClusters}
                onChange={e => handleKChange(parseInt(e.target.value))}
                className="w-24 h-1.5 rounded-full appearance-none cursor-pointer"
                style={{ background: `linear-gradient(to right, #FF6B35 0%, #FF6B35 ${((nClusters - 2) / 8) * 100}%, rgba(255,255,255,0.1) ${((nClusters - 2) / 8) * 100}%, rgba(255,255,255,0.1) 100%)` }}
              />
            </div>
          )}

          <button
            onClick={() => runClustering()}
            disabled={loading}
            className="px-4 py-1.5 rounded-xl bg-fire-orange hover:bg-fire-orange/80 disabled:opacity-50 text-white text-xs font-semibold transition-colors"
          >
            {loading ? 'Running…' : 'Re-run Clustering'}
          </button>

          {error && <span className="text-ember-red text-xs bg-ember-red/10 px-2 py-1 rounded-lg">{error}</span>}
        </div>
      </GlassCard>

      {/* Stats row */}
      <div className="grid grid-cols-3 gap-4">
        {[
          { label: 'Total Hotspots', value: stats.total_hotspots ?? 0, color: 'text-white' },
          { label: 'High Risk Zones', value: stats.high_risk_zones ?? 0, color: 'text-ember-red' },
          { label: 'Moderate Risk Zones', value: stats.moderate_risk_zones ?? 0, color: 'text-fire-orange' },
        ].map(({ label, value, color }) => (
          <GlassCard key={label} padding="p-4" className="text-center">
            <p className={`text-2xl font-bold ${color}`}>{value}</p>
            <p className="text-smoke-gray text-xs mt-1">{label}</p>
          </GlassCard>
        ))}
      </div>

      {/* Map + sidebar */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        <GlassCard padding="p-0" className="lg:col-span-3 overflow-hidden" style={{ height: 420 }}>
          {loading ? (
            <div className="flex items-center justify-center h-full">
              <LoadingSpinner isLoading={true} message="Running clustering…" />
            </div>
          ) : (
            <div style={{ height: 420 }}>
              <LeafletMap
                center={[36.8, -119.5]}
                zoom={8}
                clusters={clusters}
                hotspots={SAMPLE_COORDS}
                onClusterClick={setSelectedCluster}
              />
            </div>
          )}
        </GlassCard>

        <GlassCard padding="p-4" className="overflow-y-auto" style={{ maxHeight: 420 }}>
          <p className="text-white font-semibold text-sm mb-3">Cluster Zones</p>
          {selectedCluster && (
            <div className="mb-3 p-3 rounded-xl bg-fire-orange/10 border border-fire-orange/30">
              <p className="text-fire-orange text-xs font-semibold mb-1">Selected: Zone {selectedCluster.cluster_id}</p>
              <p className="text-smoke-gray text-[10px]">Risk: {selectedCluster.risk_level}</p>
              <p className="text-smoke-gray text-[10px]">Points: {selectedCluster.points}</p>
              <p className="text-smoke-gray text-[10px]">Avg Brightness: {selectedCluster.avg_brightness?.toFixed(0)}</p>
            </div>
          )}
          <div className="space-y-2">
            {clusters.map(c => (
              <ClusterRow
                key={c.cluster_id}
                cluster={c}
                selected={selectedCluster?.cluster_id === c.cluster_id}
                onClick={() => setSelectedCluster(c)}
              />
            ))}
          </div>
        </GlassCard>
      </div>
    </div>
  )
}

export default Clustering
