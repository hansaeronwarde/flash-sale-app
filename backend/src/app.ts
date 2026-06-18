import express, { type NextFunction, type Request, type Response } from 'express'
import { redis } from './db/redis.js'
import { router as sale } from './routes/sale.js'

// redis is required for the app to function, so we return 503 if it's not available or if it throws a connection error
const isRedisDown = (err: Error) =>
  /ECONNREFUSED|Connection is closed|isn't writeable/i.test(err.message ?? '')

export function createApp() {
  const app = express()
  app.use(express.json())
  app.use('/sale', sale)

  app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
    if (redis.status !== 'ready' || isRedisDown(err)) {
      return res.status(503).json({ error: 'service unavailable' })
    }
    console.error('[error]', err)
    res.status(500).json({ error: 'internal error' })
  })

  return app
}
