export const COLORS = {
  forestDark: '#0f1a12',
  fireOrange: '#FF6B35',
  emberRed: '#E63946',
  safeGreen: '#52B788',
  smokeGray: '#A8B5A2',
}

export const RISK_LEVELS = {
  'No Risk': { color: '#52B788', bg: 'bg-safe-green', text: 'text-forest-dark' },
  'Low': { color: '#A8D8A8', bg: 'bg-green-300', text: 'text-forest-dark' },
  'Moderate': { color: '#FF9F1C', bg: 'bg-orange-400', text: 'text-forest-dark' },
  'High': { color: '#FF6B35', bg: 'bg-fire-orange', text: 'text-white' },
  'Extreme': { color: '#E63946', bg: 'bg-ember-red', text: 'text-white' },
}

export const POLLING_INTERVALS = {
  alertAgent: 60000,
  droneAgent: 5000,
  strategyAgent: 300000,
  topBar: 60000,
}

export const FWI_THRESHOLDS = { low: 5, moderate: 15, high: 25, extreme: 40 }
