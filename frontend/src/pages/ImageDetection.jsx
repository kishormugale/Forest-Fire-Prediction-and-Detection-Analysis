import React, { useState, useRef, useEffect } from 'react'
import { motion } from 'framer-motion'
import { Flame, Wind, CheckCircle } from 'lucide-react'
import GlassCard from '../components/GlassCard'
import ImageUploader from '../components/ImageUploader'
import LoadingSpinner from '../components/LoadingSpinner'
import { detectFire } from '../utils/api'

const MOCK_RESULT = {
  fire_detected: true,
  smoke_detected: true,
  confidence: 0.92,
  detections: [
    { type: 'fire', bbox: [120, 80, 250, 200], confidence: 0.94 },
    { type: 'smoke', bbox: [100, 50, 300, 180], confidence: 0.89 },
  ],
  processed_image_url: null,
  timestamp: new Date().toISOString(),
}

const MOCK_LOG = [
  { id: 1, timestamp: '10:22:05', type: 'fire', confidence: 0.94, file: 'fire_sample_1.jpg' },
  { id: 2, timestamp: '10:18:33', type: 'smoke', confidence: 0.87, file: 'smoke_sample_1.jpg' },
  { id: 3, timestamp: '10:11:12', type: 'none', confidence: 0.96, file: 'no_fire_sample.jpg' },
]

const ConfidenceBar = ({ label, value, color }) => (
  <div>
    <div className="flex justify-between text-xs mb-1">
      <span className="text-smoke-gray">{label}</span>
      <span className="font-semibold" style={{ color }}>{(value * 100).toFixed(0)}%</span>
    </div>
    <div className="w-full h-2 bg-white/10 rounded-full overflow-hidden">
      <motion.div
        className="h-full rounded-full"
        style={{ backgroundColor: color }}
        initial={{ width: 0 }}
        animate={{ width: `${value * 100}%` }}
        transition={{ duration: 0.8, ease: 'easeOut' }}
      />
    </div>
  </div>
)

const BBoxOverlay = ({ detections, imgWidth, imgHeight, displayWidth, displayHeight }) => {
  if (!detections?.length || !imgWidth || !imgHeight) return null
  const scaleX = displayWidth / imgWidth
  const scaleY = displayHeight / imgHeight
  return (
    <svg
      className="absolute inset-0 pointer-events-none"
      width={displayWidth}
      height={displayHeight}
    >
      {detections.map((d, i) => {
        const [x1, y1, x2, y2] = d.bbox
        const color = d.type === 'fire' ? '#E63946' : '#FF9F1C'
        return (
          <g key={i}>
            <rect
              x={x1 * scaleX} y={y1 * scaleY}
              width={(x2 - x1) * scaleX} height={(y2 - y1) * scaleY}
              fill="none" stroke={color} strokeWidth={2}
              strokeDasharray={d.type === 'smoke' ? '4 2' : 'none'}
            />
            <rect x={x1 * scaleX} y={y1 * scaleY - 18} width={60} height={16} fill={color} rx={3} />
            <text x={x1 * scaleX + 4} y={y1 * scaleY - 6} fill="white" fontSize={10} fontWeight="bold">
              {d.type} {(d.confidence * 100).toFixed(0)}%
            </text>
          </g>
        )
      })}
    </svg>
  )
}

const ImageDetection = () => {
  const [result, setResult] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [log, setLog] = useState(MOCK_LOG)
  const [sliderPos, setSliderPos] = useState(50)
  const [imgDims, setImgDims] = useState({ w: 400, h: 300 })
  const imgRef = useRef(null)

  // Update dimensions when the uploaded image actually loads
  const handleImgLoad = () => {
    if (imgRef.current) {
      setImgDims({
        w: imgRef.current.naturalWidth || imgRef.current.offsetWidth,
        h: imgRef.current.naturalHeight || imgRef.current.offsetHeight,
      })
    }
  }

  const handleUpload = async (file) => {
    setLoading(true)
    setError('')
    try {
      const data = await detectFire(file)
      setResult(data)
      setLog(prev => [{
        id: Date.now(),
        timestamp: new Date().toLocaleTimeString(),
        type: data.fire_detected ? 'fire' : data.smoke_detected ? 'smoke' : 'none',
        confidence: data.confidence,
        file: file.name,
      }, ...prev.slice(0, 9)])
    } catch (e) {
      setError(e.message)
      setResult(MOCK_RESULT)
    } finally {
      setLoading(false)
    }
  }

  const displayW = imgRef.current?.offsetWidth || 400
  const displayH = imgRef.current?.offsetHeight || 300

  return (
    <div className="p-6 space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Upload panel */}
        <GlassCard padding="p-5">
          <p className="text-white font-semibold text-sm mb-4">Upload Satellite / Aerial Image</p>
          <ImageUploader onUpload={handleUpload} isLoading={loading} />
          {error && <p className="mt-2 text-ember-red text-xs">{error} (mock result shown)</p>}
        </GlassCard>

        {/* Detection results */}
        <GlassCard padding="p-5">
          <p className="text-white font-semibold text-sm mb-4">Detection Results</p>
          {loading ? (
            <LoadingSpinner isLoading={true} message="Analyzing image…" />
          ) : result ? (
            <div className="space-y-4">
              {/* Status badges */}
              <div className="flex gap-3">
                <div className={`flex items-center gap-2 px-3 py-2 rounded-xl text-sm font-semibold ${
                  result.fire_detected ? 'bg-ember-red/20 text-ember-red' : 'bg-safe-green/20 text-safe-green'
                }`}>
                  <Flame size={16} />
                  {result.fire_detected ? 'Fire Detected' : 'No Fire'}
                </div>
                <div className={`flex items-center gap-2 px-3 py-2 rounded-xl text-sm font-semibold ${
                  result.smoke_detected ? 'bg-fire-orange/20 text-fire-orange' : 'bg-safe-green/20 text-safe-green'
                }`}>
                  <Wind size={16} />
                  {result.smoke_detected ? 'Smoke Detected' : 'No Smoke'}
                </div>
              </div>

              {/* Confidence bars */}
              <div className="space-y-3">
                <ConfidenceBar label="Overall Confidence" value={result.confidence} color="#FF6B35" />
                {result.detections?.map((d, i) => (
                  <ConfidenceBar
                    key={i}
                    label={`${d.type.charAt(0).toUpperCase() + d.type.slice(1)} Detection`}
                    value={d.confidence}
                    color={d.type === 'fire' ? '#E63946' : '#FF9F1C'}
                  />
                ))}
              </div>

              {/* Bounding box info */}
              {result.detections?.length > 0 && (
                <div className="space-y-2">
                  <p className="text-smoke-gray text-xs font-medium">Detected Regions</p>
                  {result.detections.map((d, i) => (
                    <div key={i} className="flex items-center justify-between p-2 rounded-lg bg-white/5 text-xs">
                      <span className="text-white capitalize">{d.type}</span>
                      <span className="text-smoke-gray">bbox: [{d.bbox.join(', ')}]</span>
                      <span className="font-semibold" style={{ color: d.type === 'fire' ? '#E63946' : '#FF9F1C' }}>
                        {(d.confidence * 100).toFixed(0)}%
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {/* Processed image with bounding box overlay */}
              {result.processed_image_url && (
                <div className="relative inline-block w-full">
                  <img
                    ref={imgRef}
                    src={result.processed_image_url}
                    alt="Processed"
                    className="w-full rounded-xl object-contain"
                    onLoad={handleImgLoad}
                  />
                  <BBoxOverlay
                    detections={result.detections}
                    imgWidth={imgDims.w}
                    imgHeight={imgDims.h}
                    displayWidth={displayW}
                    displayHeight={displayH}
                  />
                </div>
              )}
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center h-40 text-smoke-gray text-sm gap-2">
              <CheckCircle size={32} className="opacity-30" />
              <span>Upload an image to analyze</span>
            </div>
          )}
        </GlassCard>
      </div>

      {/* Before/After slider */}
      <GlassCard padding="p-5">
        <p className="text-white font-semibold text-sm mb-4">Before / After Comparison</p>
        <div className="relative overflow-hidden rounded-xl bg-black/30" style={{ height: 240 }}>
          {/* "Before" image */}
          <img
            src="/api/images/no_fire_sample.jpg"
            alt="Before"
            className="absolute inset-0 w-full h-full object-cover"
            onError={e => { e.target.style.display = 'none' }}
          />
          {/* "After" image clipped */}
          <div
            className="absolute inset-0 overflow-hidden"
            style={{ clipPath: `inset(0 ${100 - sliderPos}% 0 0)` }}
          >
            <img
              src="/api/images/fire_sample_1.jpg"
              alt="After"
              className="w-full h-full object-cover"
              onError={e => { e.target.style.display = 'none' }}
            />
          </div>
          {/* Divider line */}
          <div
            className="absolute top-0 bottom-0 w-0.5 bg-white/80 shadow-lg"
            style={{ left: `${sliderPos}%` }}
          >
            <div className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-6 h-6 rounded-full bg-white shadow-lg flex items-center justify-center">
              <div className="w-0.5 h-3 bg-gray-400 mx-0.5" />
              <div className="w-0.5 h-3 bg-gray-400 mx-0.5" />
            </div>
          </div>
          {/* Labels */}
          <span className="absolute top-2 left-3 text-white text-xs font-semibold bg-black/50 px-2 py-0.5 rounded">Before</span>
          <span className="absolute top-2 right-3 text-white text-xs font-semibold bg-black/50 px-2 py-0.5 rounded">After</span>
          {/* Slider input */}
          <input
            type="range" min={0} max={100} value={sliderPos}
            onChange={e => setSliderPos(parseInt(e.target.value))}
            className="absolute inset-0 w-full h-full opacity-0 cursor-ew-resize"
          />
        </div>
      </GlassCard>

      {/* Detection log */}
      <GlassCard padding="p-5">
        <p className="text-white font-semibold text-sm mb-4">Detection Log</p>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="text-smoke-gray border-b border-white/10">
                <th className="text-left pb-2 font-medium">Time</th>
                <th className="text-left pb-2 font-medium">File</th>
                <th className="text-left pb-2 font-medium">Detection</th>
                <th className="text-left pb-2 font-medium">Confidence</th>
              </tr>
            </thead>
            <tbody>
              {log.map((entry, i) => (
                <motion.tr
                  key={entry.id}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: i * 0.05 }}
                  className="border-b border-white/5"
                >
                  <td className="py-2 text-smoke-gray">{entry.timestamp}</td>
                  <td className="py-2 text-white truncate max-w-[120px]">{entry.file}</td>
                  <td className="py-2">
                    <span className={`px-2 py-0.5 rounded-full font-semibold ${
                      entry.type === 'fire' ? 'bg-ember-red/20 text-ember-red' :
                      entry.type === 'smoke' ? 'bg-fire-orange/20 text-fire-orange' :
                      'bg-safe-green/20 text-safe-green'
                    }`}>
                      {entry.type}
                    </span>
                  </td>
                  <td className="py-2 text-white">{(entry.confidence * 100).toFixed(0)}%</td>
                </motion.tr>
              ))}
            </tbody>
          </table>
        </div>
      </GlassCard>
    </div>
  )
}

export default ImageDetection
