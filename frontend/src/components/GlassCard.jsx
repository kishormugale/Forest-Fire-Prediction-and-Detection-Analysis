import React from 'react'

const GlassCard = ({ children, className = '', padding = 'p-6', onClick, style }) => {
  return (
    <div
      className={`glass-card ${padding} ${className} ${onClick ? 'cursor-pointer' : ''}`}
      onClick={onClick}
      style={style}
    >
      {children}
    </div>
  )
}

export default GlassCard
