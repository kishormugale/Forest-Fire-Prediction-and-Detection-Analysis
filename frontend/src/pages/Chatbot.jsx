import React, { useState, useRef, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Send, Bot, User, Flame, RefreshCw } from 'lucide-react'
import GlassCard from '../components/GlassCard'
import { sendChatMessage } from '../utils/api'

const WELCOME_MESSAGE = {
  role: 'model',
  content: `👋 Hi! I'm **FireGuard AI**, your forest fire risk assistant.

I have access to live dashboard data including current FWI, weather conditions, and active alerts.

Ask me anything about:
- 🔥 Current fire risk conditions
- 📊 What the FWI score means
- 🌡️ How weather affects fire spread
- 🚁 Containment strategies
- 📋 Fire weather index components (FFMC, DMC, DC, ISI, BUI)`,
}

const SUGGESTED_QUESTIONS = [
  "What is the current fire risk level?",
  "Explain the Fire Weather Index",
  "What conditions cause extreme fire risk?",
  "How is burn area predicted?",
]

const formatMessage = (text) => {
  return text
    .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.*?)\*/g, '<em>$1</em>')
    .replace(/\n/g, '<br/>')
}

const MessageBubble = ({ message }) => {
  const isUser = message.role === 'user'
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className={`flex gap-3 ${isUser ? 'flex-row-reverse' : 'flex-row'}`}
    >
      {/* Avatar */}
      <div className={`flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center ${
        isUser ? 'bg-fire-orange/20 border border-fire-orange/40' : 'bg-safe-green/20 border border-safe-green/40'
      }`}>
        {isUser
          ? <User size={14} className="text-fire-orange" />
          : <Bot size={14} className="text-safe-green" />
        }
      </div>

      {/* Bubble */}
      <div className={`max-w-[80%] px-4 py-3 rounded-2xl text-sm leading-relaxed ${
        isUser
          ? 'bg-fire-orange/20 border border-fire-orange/20 text-white rounded-tr-sm'
          : 'bg-white/5 border border-white/10 text-smoke-gray rounded-tl-sm'
      }`}>
        <p
          dangerouslySetInnerHTML={{ __html: formatMessage(message.content) }}
          className="whitespace-pre-wrap"
        />
      </div>
    </motion.div>
  )
}

const TypingIndicator = () => (
  <motion.div
    initial={{ opacity: 0 }}
    animate={{ opacity: 1 }}
    className="flex gap-3"
  >
    <div className="w-8 h-8 rounded-full bg-safe-green/20 border border-safe-green/40 flex items-center justify-center flex-shrink-0">
      <Bot size={14} className="text-safe-green" />
    </div>
    <div className="bg-white/5 border border-white/10 px-4 py-3 rounded-2xl rounded-tl-sm">
      <div className="flex gap-1 items-center h-4">
        {[0, 1, 2].map(i => (
          <motion.div
            key={i}
            className="w-1.5 h-1.5 rounded-full bg-smoke-gray"
            animate={{ y: [0, -4, 0] }}
            transition={{ duration: 0.6, repeat: Infinity, delay: i * 0.15 }}
          />
        ))}
      </div>
    </div>
  </motion.div>
)

const Chatbot = () => {
  const [messages, setMessages] = useState([WELCOME_MESSAGE])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const bottomRef = useRef(null)
  const inputRef = useRef(null)

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, loading])

  const sendMessage = async (text) => {
    const userText = text || input.trim()
    if (!userText || loading) return

    setInput('')
    setError('')

    const userMsg = { role: 'user', content: userText }
    const updatedMessages = [...messages, userMsg]
    setMessages(updatedMessages)
    setLoading(true)

    try {
      // Build history excluding the welcome message
      const history = updatedMessages
        .filter((_, i) => i > 0)
        .slice(-10)
        .map(m => ({ role: m.role, content: m.content }))

      const data = await sendChatMessage(userText, history.slice(0, -1))
      setMessages(prev => [...prev, { role: 'model', content: data.reply }])
    } catch (e) {
      setError('Failed to get response. Please try again.')
      setMessages(prev => [...prev, {
        role: 'model',
        content: '⚠️ Sorry, I encountered an error. Please try again.',
      }])
    } finally {
      setLoading(false)
      inputRef.current?.focus()
    }
  }

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      sendMessage()
    }
  }

  const clearChat = () => {
    setMessages([WELCOME_MESSAGE])
    setError('')
    inputRef.current?.focus()
  }

  return (
    <div className="p-6 h-full flex flex-col" style={{ maxHeight: 'calc(100vh - 64px)' }}>
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-safe-green/20 border border-safe-green/40 flex items-center justify-center">
            <Bot size={20} className="text-safe-green" />
          </div>
          <div>
            <p className="text-white font-semibold text-sm">FireGuard AI</p>
            <div className="flex items-center gap-1.5">
              <div className="w-1.5 h-1.5 rounded-full bg-safe-green animate-pulse" />
              <p className="text-smoke-gray text-xs">Online · Powered by Gemini</p>
            </div>
          </div>
        </div>
        <button
          onClick={clearChat}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-smoke-gray text-xs transition-colors"
        >
          <RefreshCw size={12} />
          Clear chat
        </button>
      </div>

      {/* Messages */}
      <GlassCard padding="p-4" className="flex-1 overflow-y-auto mb-4 min-h-0">
        <div className="space-y-4">
          <AnimatePresence>
            {messages.map((msg, i) => (
              <MessageBubble key={i} message={msg} />
            ))}
          </AnimatePresence>
          {loading && <TypingIndicator />}
          <div ref={bottomRef} />
        </div>
      </GlassCard>

      {/* Suggested questions — show only at start */}
      {messages.length === 1 && !loading && (
        <div className="flex flex-wrap gap-2 mb-3">
          {SUGGESTED_QUESTIONS.map((q, i) => (
            <button
              key={i}
              onClick={() => sendMessage(q)}
              className="px-3 py-1.5 rounded-full bg-white/5 border border-white/10 text-smoke-gray text-xs hover:bg-fire-orange/10 hover:border-fire-orange/30 hover:text-fire-orange transition-all"
            >
              {q}
            </button>
          ))}
        </div>
      )}

      {error && (
        <p className="text-ember-red text-xs mb-2 bg-ember-red/10 px-3 py-1.5 rounded-lg">{error}</p>
      )}

      {/* Input */}
      <GlassCard padding="p-3">
        <div className="flex gap-3 items-end">
          <textarea
            ref={inputRef}
            value={input}
            onChange={e => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Ask about fire risk, FWI, weather conditions..."
            rows={1}
            className="flex-1 bg-transparent text-white text-sm placeholder-smoke-gray resize-none outline-none leading-relaxed"
            style={{ maxHeight: '120px' }}
            onInput={e => {
              e.target.style.height = 'auto'
              e.target.style.height = Math.min(e.target.scrollHeight, 120) + 'px'
            }}
          />
          <button
            onClick={() => sendMessage()}
            disabled={!input.trim() || loading}
            className="flex-shrink-0 w-9 h-9 rounded-xl bg-fire-orange hover:bg-fire-orange/80 disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center transition-colors"
          >
            <Send size={15} className="text-white" />
          </button>
        </div>
        <p className="text-smoke-gray text-[10px] mt-2">Press Enter to send · Shift+Enter for new line</p>
      </GlassCard>
    </div>
  )
}

export default Chatbot
