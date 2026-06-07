import React, { useState } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { Bot } from 'lucide-react'

const ChatbotButton = () => {
  const navigate = useNavigate()
  const location = useLocation()
  const [tooltip, setTooltip] = useState(false)

  // Don't show on the chatbot page itself
  if (location.pathname === '/chatbot') return null

  return (
    <div className="fixed bottom-6 right-6 z-50 flex flex-col items-end gap-2">
      <AnimatePresence>
        {tooltip && (
          <motion.div
            initial={{ opacity: 0, y: 4, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 4, scale: 0.95 }}
            className="bg-forest-dark border border-white/10 text-white text-xs px-3 py-2 rounded-xl shadow-lg whitespace-nowrap"
          >
            Chat with FireGuard AI
          </motion.div>
        )}
      </AnimatePresence>

      <motion.button
        whileHover={{ scale: 1.08 }}
        whileTap={{ scale: 0.95 }}
        onClick={() => navigate('/chatbot')}
        onMouseEnter={() => setTooltip(true)}
        onMouseLeave={() => setTooltip(false)}
        className="w-14 h-14 rounded-full bg-safe-green hover:bg-safe-green/80 shadow-lg shadow-safe-green/30 flex items-center justify-center transition-colors relative"
        aria-label="Open FireGuard AI chat"
      >
        <Bot size={24} className="text-white" />
        {/* Pulse ring */}
        <span className="absolute inset-0 rounded-full bg-safe-green/30 animate-ping" />
      </motion.button>
    </div>
  )
}

export default ChatbotButton
