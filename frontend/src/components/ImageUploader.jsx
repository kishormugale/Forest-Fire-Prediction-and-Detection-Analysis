import React, { useState, useRef } from 'react'
import { Upload, Image, X } from 'lucide-react'

const ACCEPTED_TYPES = ['image/jpeg', 'image/png']
const ACCEPTED_EXT = '.jpg, .jpeg, .png'

const ImageUploader = ({ onFileSelect, onUpload, isLoading = false, progress = 0 }) => {
  const [file, setFile] = useState(null)
  const [preview, setPreview] = useState(null)
  const [error, setError] = useState('')
  const [dragging, setDragging] = useState(false)
  const inputRef = useRef(null)

  const handleFile = (f) => {
    setError('')
    if (!f) return
    if (!ACCEPTED_TYPES.includes(f.type)) {
      setError('Only JPG and PNG files are accepted.')
      return
    }
    setFile(f)
    setPreview(URL.createObjectURL(f))
    onFileSelect && onFileSelect(f)
  }

  const handleDrop = (e) => {
    e.preventDefault()
    setDragging(false)
    const f = e.dataTransfer.files[0]
    handleFile(f)
  }

  const handleChange = (e) => {
    handleFile(e.target.files[0])
  }

  const clearFile = () => {
    setFile(null)
    setPreview(null)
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

        {preview ? (
          <div className="relative inline-block">
            <img
              src={preview}
              alt="Preview"
              className="max-h-40 max-w-full rounded-lg object-contain mx-auto"
            />
            <button
              className="absolute -top-2 -right-2 p-1 rounded-full bg-ember-red text-white hover:bg-red-700 transition-colors"
              onClick={(e) => { e.stopPropagation(); clearFile() }}
              aria-label="Remove file"
            >
              <X size={12} />
            </button>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-2 text-smoke-gray">
            <Image size={32} className="opacity-50" />
            <p className="text-sm">Drag & drop an image here, or click to browse</p>
            <p className="text-xs opacity-60">JPG, PNG accepted</p>
          </div>
        )}
      </div>

      {/* Error */}
      {error && (
        <p className="mt-2 text-ember-red text-xs">{error}</p>
      )}

      {/* File name */}
      {file && (
        <p className="mt-2 text-smoke-gray text-xs truncate">{file.name}</p>
      )}

      {/* Progress bar */}
      {isLoading && (
        <div className="mt-3">
          <div className="flex justify-between text-xs text-smoke-gray mb-1">
            <span>Uploading…</span>
            <span>{progress}%</span>
          </div>
          <div className="w-full h-1.5 bg-white/10 rounded-full overflow-hidden">
            <div
              className="h-full bg-fire-orange rounded-full transition-all duration-300"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>
      )}

      {/* Upload button */}
      {file && !isLoading && (
        <button
          className="mt-3 w-full flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-fire-orange hover:bg-fire-orange/80 text-white text-sm font-medium transition-colors"
          onClick={() => onUpload && onUpload(file)}
        >
          <Upload size={16} />
          Analyze Image
        </button>
      )}
    </div>
  )
}

export default ImageUploader
