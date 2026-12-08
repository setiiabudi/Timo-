import 'dotenv/config'
import { Buffer } from 'node:buffer'
import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import { extractScheduleClasses, ScheduleApiError } from './server/schedule-ai.mjs'
import { askLearningAssistant, generateLearningMaterial, generateLearningRoadmap, generateStudyPlan, LearningApiError } from './server/learning-ai.mjs'

const requestWindows = new Map<string, number[]>()
const learningWindows = new Map<string, number[]>()
const limit = 8
const learningLimit = 40
const windowMs = 15 * 60 * 1000

function isRateLimited(store: Map<string, number[]>, address: string, maximum: number, now: number) {
  const recent = (store.get(address) ?? []).filter((time) => now - time < windowMs)
  if (recent.length >= maximum) return true
  recent.push(now)
  store.set(address, recent)
  return false
}

function jsonResponse(response: import('node:http').ServerResponse, status: number, data: unknown) {
  response.statusCode = status
  response.setHeader('Content-Type', 'application/json; charset=utf-8')
  response.setHeader('Cache-Control', 'no-store')
  response.end(JSON.stringify(data))
}

function learningError(response: import('node:http').ServerResponse, error: unknown) {
  if (error instanceof LearningApiError) return jsonResponse(response, error.statusCode, { error: error.message })
  if (error instanceof SyntaxError) return jsonResponse(response, 400, { error: 'The request could not be read.' })
  return jsonResponse(response, 502, { error: 'The AI service could not complete this request. Please try again.' })
}

function scheduleApi() {
  return {
    name: 'timo-schedule-api',
    configureServer(server: import('vite').ViteDevServer) {
      server.middlewares.use(async (request, response, next) => {
        const path = request.url?.split('?')[0]
        if (path === '/api/health' && request.method === 'GET') return jsonResponse(response, 200, { status: 'ok' })
        const learningRoute = path === '/api/learning/roadmap' || path === '/api/learning/material' || path === '/api/learning/chat' || path === '/api/learning/plan'
        if (path !== '/api/schedule/extract' && !learningRoute) return next()
        if (request.method !== 'POST') {
          response.setHeader('Allow', 'POST')
          return jsonResponse(response, 405, { error: 'Use POST for this AI request.' })
        }
        const address = request.socket.remoteAddress ?? 'local'
        if (isRateLimited(learningRoute ? learningWindows : requestWindows, address, learningRoute ? learningLimit : limit, Date.now())) {
          return jsonResponse(response, 429, { error: learningRoute ? 'Too many AI requests. Please wait a little and try again.' : 'Too many schedule scans. Please wait a little and try again.' })
        }
        try {
          const chunks: Buffer[] = []
          let size = 0
          for await (const chunk of request) {
            const bytes = Buffer.from(chunk)
            size += bytes.length
            if (size > 6 * 1024 * 1024) return jsonResponse(response, 413, { error: 'The request is too large.' })
            chunks.push(bytes)
          }
          const input: unknown = JSON.parse(Buffer.concat(chunks).toString('utf8'))
          if (learningRoute) {
            if (path === '/api/learning/roadmap') return jsonResponse(response, 200, await generateLearningRoadmap(input))
            if (path === '/api/learning/material') return jsonResponse(response, 200, await generateLearningMaterial(input))
            if (path === '/api/learning/plan') return jsonResponse(response, 200, await generateStudyPlan(input))
            return jsonResponse(response, 200, await askLearningAssistant(input))
          }
          return jsonResponse(response, 200, await extractScheduleClasses(input))
        } catch (error) {
          if (learningRoute) return learningError(response, error)
          if (error instanceof ScheduleApiError) return jsonResponse(response, error.statusCode, { error: error.message })
          if (error instanceof SyntaxError) return jsonResponse(response, 400, { error: 'The upload request could not be read.' })
          return jsonResponse(response, 502, { error: 'Could not read this schedule right now. You can add classes manually.' })
        }
      })
    },
  }
}


export default defineConfig({
  plugins: [react(), scheduleApi()],
  test: { environment: 'jsdom', globals: true, include: ['src/**/*.test.ts', 'src/**/*.test.tsx', 'server/**/*.test.mjs'] },
})
