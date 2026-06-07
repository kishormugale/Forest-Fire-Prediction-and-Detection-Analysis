import React, { useState, useRef } from 'react'
import { Upload, FileText, X } from 'lucide-react'

const ACCEPTED_TYPES = ['application/pdf', 'text/plain']
const ACCEPTED_EXT = '.pdf, .txt'

const formatBytes = (bytes) => {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

const DocumentUploader = ({ onFileSelect, onUpload, isLoading = false }) => {
  const [file, setFile] = useState(null)
  const [error, setError] = useState('')
  const [dragging, setDragging] = useState(false)
  const inputRef = useRef(null)

  const handleFile = (f) => {
    setError('')
    if (!f) return
    if (!ACCEPTED_TYPES.includes(f.type) && !f.name.match(/\.(pdf|txt)$/i)) {
      setError('Only PDF and TXT files are accepted.')
      return
    }
    setFile(f)
    onFileSelect && onFileSelect(f)
  }

  const handleDrop = (e) => {
    e.preventDefault()
    setDragging(false)
    handleFile(e.dataTransfer.files[0])
  }

  const handleChange = (e) => {
    handleFile(e.target.files[0])
  }

  const clearFile = () => {
    setFile(null)
    setError('')
    if (inputRef.current) inputRef.current.value = ''
  }

  return (
    <div className="w-full">
      {/* Drop zone */}
      <div
        className={`relative border-2 border-dashed rounded-xl p-6 text-center cursor-pointer transition-colors ${
          dragging
            ? 'border-fire-orange bg-fire-orange/10'
            : 'border-white/20 hover:border-fire-orange/50 hover:bg-white/5'
        }`}
        onDragOver={(e) => { e.preventDefault(); setDragging(true) }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        onClick={() => !file && inputRef.current?.click()}
      >
        <input
          ref={inputRef}
          type="file"
          accept={ACCEPTED_EXT}
          className="hidden"
          onChange={handleChange}
        />

        {file ? (
          <div className="flex items-center justify-between gap-3 text-left">
            <div className="flex items-center gap-3">
              <FileText size={28} className="text-fire-orange shrink-0" />
              <div>
                <p className="text-white text-sm font-medium truncate max-w-[200px]">{file.name}</p>
                <p className="text-smoke-gray text-xs">{formatBytes(file.size)}</p>
              </div>
            </div>
            <button
              className="p-1 rounded-full bg-ember-red text-white hover:bg-red-700 transition-colors shrink-0"
              onClick={(e) => { e.stopPropagation(); clearFile() }}
              aria-label="Remove file"
            >
              <X size={12} />
            </button>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-2 text-smoke-gray">
            <FileText size={32} className="opacity-50" />
            <p className="text-sm">Drag & drop a document here, or click to browse</p>
            <p className="text-xs opacity-60">PDF, TXT accepted</p>
          </div>
        )}
      </div>

      {/* Error */}
      {error && (
        <p className="mt-2 text-ember-red text-xs">{error}</p>
      )}

      {/* Loading indicator */}
      {isLoading && (
        <div className="mt-3 flex items-center gap-2 text-smoke-gray text-xs">
          <div className="w-3 h-3 border-2 border-fire-orange border-t-transparent rounded-full animate-spin" />
          <span>Analyzing document…</span>
        </div>
      )}

      {/* Upload button */}
      {file && !isLoading && (
        <button
          className="mt-3 w-full flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-fire-orange hover:bg-fire-orange/80 text-white text-sm font-medium transition-colors"
          onClick={() => onUpload && onUpload(file)}
        >
          <Upload size={16} />
          Analyze Document
        </button>
      )}
    </div>
  )
}

export default DocumentUploader
