import { beforeEach, describe, expect, it, vi } from 'vitest'

const axiosMock = vi.hoisted(() => {
  const get = vi.fn()
  const post = vi.fn()
  const responseUse = vi.fn()
  const create = vi.fn(() => ({
    get,
    post,
    interceptors: {
      response: {
        use: responseUse,
      },
    },
  }))

  return { create, get, post, responseUse }
})

vi.mock('axios', () => ({
  default: {
    create: axiosMock.create,
  },
}))

const api = await import('./api')

describe('api client', () => {
  beforeEach(() => {
    axiosMock.get.mockReset()
    axiosMock.post.mockReset()
  })

  it('configures the localhost backend client', () => {
    expect(axiosMock.create).toHaveBeenCalledWith({
      baseURL: 'http://localhost:8000',
      timeout: 30000,
    })
    expect(axiosMock.responseUse).toHaveBeenCalledTimes(1)
  })

  it('posts fire risk classification requests', async () => {
    axiosMock.post.mockResolvedValueOnce({ data: { risk_level: 'High' } })

    await expect(api.classifyFireRisk({ fwi: 30 })).resolves.toEqual({ risk_level: 'High' })
    expect(axiosMock.post).toHaveBeenCalledWith('/api/classify', { fwi: 30 })
  })

  it('requests forecasts with the requested horizon', async () => {
    axiosMock.get.mockResolvedValueOnce({ data: { forecasts: [] } })

    await expect(api.getForecast(5)).resolves.toEqual({ forecasts: [] })
    expect(axiosMock.get).toHaveBeenCalledWith('/api/forecast?days=5')
  })

  it('uploads images using multipart form data', async () => {
    const image = new File(['image'], 'sample.png', { type: 'image/png' })
    axiosMock.post.mockResolvedValueOnce({ data: { fire_detected: true } })

    await expect(api.detectFire(image)).resolves.toEqual({ fire_detected: true })
    expect(axiosMock.post).toHaveBeenCalledWith(
      '/api/detect-fire',
      expect.any(FormData),
      { headers: { 'Content-Type': 'multipart/form-data' } },
    )
  })
})
