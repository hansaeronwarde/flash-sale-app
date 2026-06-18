import type Redis from 'ioredis'
import { readFileSync } from 'node:fs'
import { config } from '../config/index.js'
import { redis } from '../db/redis.js'

export type PurchaseResult = 'success' | 'already_purchased' | 'sold_out' | 'not_active'

const SCRIPT = readFileSync(new URL('../lua/purchase.lua', import.meta.url), 'utf8')

export const keys = (saleId: string) => ({
  stock: `sale:${saleId}:stock`,
  buyers: `sale:${saleId}:buyers`,
  start: `sale:${saleId}:start`,
  end: `sale:${saleId}:end`,
})

function mapResult(raw: unknown): PurchaseResult {
  switch (raw) {
    case 'SUCCESS': return 'success'
    case 'ALREADY': return 'already_purchased'
    case 'SOLD_OUT': return 'sold_out'
    case 'NOT_ACTIVE': return 'not_active'
    default: throw new Error(`unexpected lua result: ${JSON.stringify(raw)}`)
  }
}

let sha: string | null = null
export async function loadPurchaseScript(client: Redis = redis): Promise<string> {
  sha = (await client.script('LOAD', SCRIPT)) as string
  return sha
}

export async function purchase(
  userId: string,
  nowMs: number,
  client: Redis = redis,
  saleId: string = config.saleId,
): Promise<PurchaseResult> {
  const k = keys(saleId)
  const args = [4, k.stock, k.buyers, k.start, k.end, userId, String(nowMs)] as const
  try {
    if (!sha) await loadPurchaseScript(client)
    return mapResult(await client.evalsha(sha!, ...args))
  } catch (err) {
    if (String(err).includes('NOSCRIPT')) {
      await loadPurchaseScript(client)
      return mapResult(await client.evalsha(sha!, ...args))
    }
    throw err
  }
}

// preserve stock when the API restarts during an active sale
export async function seedSale(client: Redis = redis, saleId: string = config.saleId): Promise<boolean> {
  const k = keys(saleId)
  const created = await client.set(k.stock, config.stock, 'NX')
  if (!created) return false
  await client.set(k.start, config.startMs)
  await client.set(k.end, config.endMs)
  return true
}
