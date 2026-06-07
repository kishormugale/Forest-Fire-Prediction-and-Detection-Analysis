import React, { useEffect } from 'react'
import { MapContainer, TileLayer, CircleMarker, Popup, useMap } from 'react-leaflet'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'

// Fix Leaflet default icon URLs broken by bundlers
delete L.Icon.Default.prototype._getIconUrl
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
})

const RISK_COLORS = {
  'No Risk': '#52B788',
  'Low': '#A8D8A8',
  'Moderate': '#FF9F1C',
  'High': '#FF6B35',
  'Extreme': '#E63946',
}

const getRiskColor = (riskLevel) => RISK_COLORS[riskLevel] || '#A8B5A2'

// Component to update map center/zoom when props change
const MapUpdater = ({ center, zoom }) => {
  const map = useMap()
  useEffect(() => {
    map.setView(center, zoom)
  }, [center, zoom, map])
  return null
}

const LeafletMap = ({
  center = [36.5, -119.5],
  zoom = 8,
  clusters = [],
  hotspots = [],
  heatmapData = [],
  showHeatmap = false,
  onClusterClick,
}) => {
  // Auto-calculate map center based on clusters if available
  const mapCenter = React.useMemo(() => {
    if (clusters && clusters.length > 0) {
      const validClusters = clusters.filter(c => c.center?.lat && c.center?.lon)
      if (validClusters.length > 0) {
        const avgLat = validClusters.reduce((sum, c) => sum + c.center.lat, 0) / validClusters.length
        const avgLon = validClusters.reduce((sum, c) => sum + c.center.lon, 0) / validClusters.length
        return [avgLat, avgLon]
      }
    }
    return center
  }, [clusters, center])

  return (
    <div className="relative w-full h-full rounded-xl overflow-hidden">
      <MapContainer
        center={mapCenter}
        zoom={zoom}
        style={{ height: '100%', width: '100%', background: '#1a2e1e' }}
        className="rounded-xl"
      >
        <MapUpdater center={mapCenter} zoom={zoom} />

        <TileLayer
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        />

        {/* Hotspot markers - render first so clusters appear on top */}
        {hotspots.map((spot, i) => {
          if (!spot.lat || !spot.lon) return null
          return (
            <CircleMarker
              key={`hotspot-${i}`}
              center={[spot.lat, spot.lon]}
              radius={4}
              pathOptions={{
                color: '#FFD700',
                fillColor: '#E63946',
                fillOpacity: 0.7,
                weight: 1,
              }}
            >
              <Popup>
                <div className="text-xs">
                  <div className="font-bold">Hotspot {i + 1}</div>
                  <div>Lat: {spot.lat?.toFixed(4)}</div>
                  <div>Lon: {spot.lon?.toFixed(4)}</div>
                  {spot.brightness && <div>Brightness: {spot.brightness}</div>}
                </div>
              </Popup>
            </CircleMarker>
          )
        })}

        {/* Cluster zones - render on top */}
        {clusters.map((cluster, i) => {
          const lat = cluster.center?.lat ?? cluster.lat
          const lon = cluster.center?.lon ?? cluster.lon
          if (lat == null || lon == null) return null
          const color = getRiskColor(cluster.risk_level)
          const radius = Math.max(12, Math.min(35, (cluster.points || 10) / 2.5))
          return (
            <CircleMarker
              key={`cluster-${cluster.cluster_id ?? i}`}
              center={[lat, lon]}
              radius={radius}
              pathOptions={{
                color: color,
                fillColor: color,
                fillOpacity: 0.3,
                weight: 3,
                opacity: 0.8,
              }}
              eventHandlers={{
                click: () => onClusterClick && onClusterClick(cluster),
                mouseover: (e) => {
                  e.target.setStyle({ fillOpacity: 0.6, weight: 4 })
                },
                mouseout: (e) => {
                  e.target.setStyle({ fillOpacity: 0.3, weight: 3 })
                },
              }}
            >
              <Popup>
                <div className="text-xs">
                  <div className="font-bold text-base mb-1">Cluster {cluster.cluster_id ?? i}</div>
                  <div className="mb-1">
                    <span className="font-semibold">Risk:</span>{' '}
                    <span style={{ color }}>{cluster.risk_level || 'Unknown'}</span>
                  </div>
                  <div><span className="font-semibold">Points:</span> {cluster.points || 0}</div>
                  {cluster.avg_brightness && (
                    <div><span className="font-semibold">Avg Brightness:</span> {cluster.avg_brightness.toFixed(1)}</div>
                  )}
                  <div className="text-[10px] text-gray-500 mt-1">
                    {lat.toFixed(4)}, {lon.toFixed(4)}
                  </div>
                </div>
              </Popup>
            </CircleMarker>
          )
        })}
      </MapContainer>

      {/* Legend */}
      <div className="absolute bottom-4 right-4 z-[1000] bg-forest-dark/90 backdrop-blur border border-white/10 rounded-xl p-3">
        <p className="text-white text-xs font-semibold mb-2">Risk Level</p>
        {Object.entries(RISK_COLORS).map(([level, color]) => (
          <div key={level} className="flex items-center gap-2 mb-1">
            <div className="w-3 h-3 rounded-full" style={{ backgroundColor: color }} />
            <span className="text-smoke-gray text-[10px]">{level}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

export default LeafletMap
