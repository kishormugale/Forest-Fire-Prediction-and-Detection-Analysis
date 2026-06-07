import React, { useState } from 'react'
import { NavLink } from 'react-router-dom'
import {
  Flame,
  BarChart2,
  Map,
  TrendingUp,
  Satellite,
  Zap,
  FileText,
  Activity,
  Menu,
  X,
  Bot,
} from 'lucide-react'

const navItems = [
  { label: 'Home', path: '/overview', icon: Flame },
  { label: 'Classification', path: '/classification', icon: BarChart2 },
  { label: 'Clustering', path: '/clustering', icon: Map },
  { label: 'Forecasting', path: '/forecasting', icon: TrendingUp },
  { label: 'Image Detection', path: '/image-detection', icon: Satellite },
  { label: 'GAN', path: '/gan', icon: Zap },
  { label: 'Policy AI', path: '/policy-ai', icon: FileText },
  { label: 'Agentic Monitor', path: '/agentic-monitor', icon: Activity },
  { label: 'FireGuard AI', path: '/chatbot', icon: Bot },
]

const Sidebar = () => {
  const [mobileOpen, setMobileOpen] = useState(false)

  const sidebarContent = (
    <div className="flex flex-col h-full">
      {/* Logo */}
      <div className="flex items-center gap-3 px-4 py-5 border-b border-white/10">
        <span className="text-2xl">🔥</span>
        <span className="text-white font-semibold text-sm leading-tight">
          Forest Fire AI
        </span>
      </div>

      {/* Nav items */}
      <nav className="flex-1 overflow-y-auto py-4 px-2">
        {navItems.map(({ label, path, icon: Icon }) => (
          <NavLink
            key={path}
            to={path}
            onClick={() => setMobileOpen(false)}
            className={({ isActive }) =>
              `flex items-center gap-3 px-3 py-2.5 rounded-xl mb-1 text-sm font-medium transition-all duration-150 ${
                isActive
                  ? 'bg-fire-orange text-white'
                  : 'text-smoke-gray hover:bg-fire-orange/20 hover:text-white'
              }`
            }
          >
            <Icon size={18} className="shrink-0" />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  )

  return (
    <>
      {/* Desktop sidebar */}
      <aside
        className="hidden md:flex flex-col w-60 shrink-0 h-screen sticky top-0 bg-white/5 backdrop-blur border-r border-white/10"
      >
        {sidebarContent}
      </aside>

      {/* Mobile hamburger button */}
      <button
        className="md:hidden fixed top-4 left-4 z-50 p-2 rounded-lg bg-white/10 backdrop-blur border border-white/10 text-white"
        onClick={() => setMobileOpen(!mobileOpen)}
        aria-label="Toggle menu"
      >
        {mobileOpen ? <X size={20} /> : <Menu size={20} />}
      </button>

      {/* Mobile sidebar overlay */}
      {mobileOpen && (
        <div
          className="md:hidden fixed inset-0 z-40 bg-black/60"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Mobile sidebar drawer */}
      <aside
        className={`md:hidden fixed top-0 left-0 z-40 h-full w-60 bg-forest-dark/95 backdrop-blur border-r border-white/10 transform transition-transform duration-200 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {sidebarContent}
      </aside>
    </>
  )
}

export default Sidebar
