import 'dotenv/config'
import express from 'express'
import { rateLimit } from 'express-rate-limit'
import { existsSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { extractScheduleClasses, ScheduleApiError } from './schedule-ai.mjs'
import { askLearningAssistant, generateLearningMaterial, generateLearningRoadmap, generateStudyPlan, LearningApiError } from './learning-ai.mjs'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const dist = resolve(root, 'dist')
const app = express()
const port = Number(process.env.PORT) || 8787
const host = process.env.NODE_ENV === 'production' ? '0.0.0.0' : '127.0.0.1'

app.disable('x-powered-by')
app.use('/api/schedule/extract', rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 8,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'Too many schedule scans. Please wait a little and try again.' },
}))
app.use('/api/learning/', rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 40,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'Too many AI requests. Please wait a little and try again.' },
}))
app.use(express.json({ limit: '6mb', strict: true }))

app.get('/api/health', (_request, response) => response.json({ status: 'ok' }))

app.post('/api/schedule/extract', async (request, response) => {
  response.set('Cache-Control', 'no-store')
  try {
    return response.json(await extractScheduleClasses(request.body))
  } catch (error) {
    if (error instanceof ScheduleApiError) return response.status(error.statusCode).json({ error: error.message })
    return response.status(502).json({ error: 'Could not read this schedule right now. You can add classes manually.' })
  }
})

function learningRoute(handler) {
  return async (request, response) => {
    response.set('Cache-Control', 'no-store')
    try {
      return response.json(await handler(request.body))
    } catch (error) {
      if (error instanceof LearningApiError) return response.status(error.statusCode).json({ error: error.message })
      return response.status(502).json({ error: 'The AI service could not complete this request. Please try again.' })
    }
  }
}

app.post('/api/learning/roadmap', learningRoute((body) => generateLearningRoadmap(body)))
app.post('/api/learning/material', learningRoute((body) => generateLearningMaterial(body)))
app.post('/api/learning/chat', learningRoute((body) => askLearningAssistant(body)))
app.post('/api/learning/plan', learningRoute((body) => generateStudyPlan(body)))

if (existsSync(resolve(dist, 'index.html'))) {
  app.use(express.static(dist, { index: false, maxAge: '1h' }))
  app.get(/^(?!\/api(?:\/|$)).*/, (_request, response) => response.sendFile(resolve(dist, 'index.html')))
}

app.use((error, _request, response, _next) => {
  if (error?.type === 'entity.too.large') return response.status(413).json({ error: 'Schedule files must be 4 MB or smaller.' })
  if (error instanceof SyntaxError) return response.status(400).json({ error: 'The upload request could not be read.' })
  return response.status(500).json({ error: 'Timo could not complete that request.' })
})

app.listen(port, host, () => {
  console.log(`Timo server ready on http://localhost:${port}`)
})
