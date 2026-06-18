import { Router, type Request, type Response } from 'express'
import { config } from '../config/index.js'
import { recordOrder } from '../db/postgres.js'
import { redis } from '../db/redis.js'
import { keys, purchase, type PurchaseResult } from '../services/purchase.js'

export const router = Router()
const k = keys(config.saleId)

export type SaleStatus = 'upcoming' | 'active' | 'ended'
export function saleStatus(now: number, start: number, end: number): SaleStatus {
  if (now < start) return 'upcoming'
  if (now > end) return 'ended'
  return 'active'
}

export function validUserId(raw: unknown): string | null {
  if (typeof raw !== 'string') return null
  const id = raw.trim()
  return id.length >= 1 && id.length <= 100 ? id : null
}

export const HTTP: Record<PurchaseResult, number> = {
  success: 200,
  already_purchased: 200,
  sold_out: 409,
  not_active: 409,
}

router.get('/status', async (_req: Request, res: Response) => {
  const remaining = Number(await redis.get(k.stock)) || 0
  res.json({
    status: saleStatus(Date.now(), config.startMs, config.endMs),
    remaining,
    startsAt: config.startMs,
    endsAt: config.endMs,
  })
})

router.post('/purchase', async (req: Request, res: Response) => {
  const userId = validUserId(req.body?.userId)
  if (!userId) return res.status(400).json({ error: 'userId is required' })
  const result = await purchase(userId, Date.now())

  // postgres is used for reporting only while redis holds the purchase result
  if (result === 'success') {
    recordOrder(config.saleId, userId).catch((err) =>
      console.error(`[orders] write failed for ${userId} (recoverable from buyers SET):`, err),
    )
  }

  res.status(HTTP[result]).json({ result })
})

router.get('/result', async (req: Request, res: Response) => {
  const userId = validUserId(req.query.userId)
  if (!userId) return res.status(400).json({ error: 'userId is required' })
  const secured = (await redis.sismember(k.buyers, userId)) === 1
  res.json({ secured })
})
