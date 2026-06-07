import React, { useEffect, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'

const TIMEOUT_MS = 30000

const LoadingSpinner = ({ isLoading = false, overlay = false, message = 'Loading…' }) => {
  const [timedOut, setTimedOut] = useState(false)

  useEffect(() => {
    if (!isLoading) {
      setTimedOut(false)
      return
    }
    const id = setTimeout(() => setTimedOut(true), TIMEOUT_MS)
    return () => clearTimeout(id)
  }, [isLoading])

  if (!isLoading) return null

  const spinner = (
    <div className="flex flex-col items-center gap-3">
      {timedOut ? (
        <p className="text-ember-red text-sm font-medium">Request timed out. Please try again.</p>
      ) : (
        <>
          <motion.div
            className="w-10 h-10 border-4 border-white/10 border-t-fire-orange rounded-full"
            animate={{ rotate: 360 }}
            transition={{ duration: 0.8, repeat: Infinity, ease: 'linear' }}
          />
          {message && (
            <p className="text-smoke-gray text-sm">{message}</p>
          )}
        </>
      )}
    </div>
  )

  if (overlay) {
    return (
      <AnimatePresence>
        <motion.div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
        >
          <div className="glass-card p-8">
            {spinner}
          </div>
        </motion.div>
      </AnimatePresence>
    )
  }

  return (
    <div className="flex items-center justify-center py-8">
      {spinner}
    </div>
  )
}

export default LoadingSpinner
