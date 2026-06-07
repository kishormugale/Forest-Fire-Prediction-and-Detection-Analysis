import React, { Suspense, lazy } from 'react'
import { Routes, Route, Navigate, useLocation } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'

import Sidebar from './components/Sidebar'
import TopBar from './components/TopBar'
import ChatbotButton from './components/ChatbotButton'

const Overview = lazy(() => import('./pages/Overview'))
const Classification = lazy(() => import('./pages/Classification'))
const Clustering = lazy(() => import('./pages/Clustering'))
const Forecasting = lazy(() => import('./pages/Forecasting'))
const ImageDetection = lazy(() => import('./pages/ImageDetection'))
const GAN = lazy(() => import('./pages/GAN'))
const PolicyAI = lazy(() => import('./pages/PolicyAI'))
const AgenticMonitor = lazy(() => import('./pages/AgenticMonitor'))
const Chatbot = lazy(() => import('./pages/Chatbot'))

const pageVariants = {
  initial: { opacity: 0, y: 12 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: -12 },
}

const pageTransition = {
  duration: 0.25,
  ease: 'easeInOut',
}

const AnimatedPage = ({ children }) => (
  <motion.div
    variants={pageVariants}
    initial="initial"
    animate="animate"
    exit="exit"
    transition={pageTransition}
    className="flex-1 overflow-y-auto"
  >
    {children}
  </motion.div>
)

const PageFallback = () => (
  <div className="flex-1 p-6 text-sm text-smoke-gray">
    Loading...
  </div>
)

const App = () => {
  const location = useLocation()

  return (
    <div className="flex h-screen bg-forest-dark text-white overflow-hidden">
      <Sidebar />

      <div className="flex flex-col flex-1 min-w-0 overflow-hidden">
        <TopBar />

        <AnimatePresence mode="wait">
          <Suspense fallback={<PageFallback />}>
            <Routes location={location} key={location.pathname}>
              <Route path="/" element={<Navigate to="/overview" replace />} />
              <Route
                path="/overview"
                element={<AnimatedPage><Overview /></AnimatedPage>}
              />
              <Route
                path="/classification"
                element={<AnimatedPage><Classification /></AnimatedPage>}
              />
              <Route
                path="/clustering"
                element={<AnimatedPage><Clustering /></AnimatedPage>}
              />
              <Route
                path="/forecasting"
                element={<AnimatedPage><Forecasting /></AnimatedPage>}
              />
              <Route
                path="/image-detection"
                element={<AnimatedPage><ImageDetection /></AnimatedPage>}
              />
              <Route
                path="/gan"
                element={<AnimatedPage><GAN /></AnimatedPage>}
              />
              <Route
                path="/policy-ai"
                element={<AnimatedPage><PolicyAI /></AnimatedPage>}
              />
              <Route
                path="/agentic-monitor"
                element={<AnimatedPage><AgenticMonitor /></AnimatedPage>}
              />
              <Route
                path="/chatbot"
                element={<AnimatedPage><Chatbot /></AnimatedPage>}
              />
            </Routes>
          </Suspense>
        </AnimatePresence>
      </div>

      <ChatbotButton />
    </div>
  )
}

export default App
