import axios from 'axios'

const apiClient = axios.create({
  baseURL: '',
  timeout: 30000,
})

// Response interceptor for error extraction
apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    const message = error.response?.data?.message || error.message || 'An error occurred'
    return Promise.reject(new Error(message))
  }
)

// Export API functions
export const classifyFireRisk = (params) => apiClient.post('/api/classify', params).then(r => r.data)

export const clusterHotspots = (data) => apiClient.post('/api/cluster', data).then(r => r.data)

export const predictBurnArea = (params) => apiClient.post('/api/predict-area', params).then(r => r.data)

export const getForecast = (days = 7) => apiClient.get(`/api/forecast?days=${days}`).then(r => r.data)

export const detectFire = (imageFile) => {
  const formData = new FormData()
  formData.append('file', imageFile)
  return apiClient.post('/api/detect-fire', formData, {
    headers: { 'Content-Type': 'multipart/form-data' }
  }).then(r => r.data)
}

export const generateScenario = (payload = {}) => apiClient.post('/api/generate-scenario', payload).then(r => r.data)

export const analyzePolicy = (documentFile) => {
  const formData = new FormData()
  formData.append('file', documentFile)
  return apiClient.post('/api/analyze-policy', formData, {
    headers: { 'Content-Type': 'multipart/form-data' }
  }).then(r => r.data)
}

export const getAlertAgentStatus = () => apiClient.get('/api/agents/alert/status').then(r => r.data)

export const getDroneDetections = () => apiClient.get('/api/agents/drone/detections').then(r => r.data)

export const getStrategyRecommendations = () => apiClient.get('/api/agents/strategy/recommendations').then(r => r.data)

export const sendChatMessage = (message, history = []) =>
  apiClient.post('/api/chat', { message, history }).then(r => r.data)
