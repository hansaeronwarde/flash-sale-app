process.env.REDIS_URL = 'redis://localhost:6380/15'
process.env.SALE_ID = 'ctr'
process.env.SALE_START = '2020-01-01T00:00:00Z'
process.env.SALE_END = '2030-01-01T00:00:00Z'
process.env.SALE_STOCK = '2'

import request from 'supertest'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

const { createApp } = await import('../src/app.js')
const { connectRedis, redis } = await import('../src/db/redis.js')
const { loadPurchaseScript, seedSale, keys } = await import('../src/services/purchase.js')
const { config } = await import('../src/config/index.js')

const app = createApp()
const k = keys(config.saleId)

beforeAll(async () => {
  await connectRedis()
  await loadPurchaseScript()
  await redis.del(k.stock, k.buyers, k.start, k.end)
  await seedSale()
})
afterAll(async () => {
  try {
    if (redis.status === 'ready') await redis.del(k.stock, k.buyers, k.start, k.end)
  } catch {
    /* client was taken down by the last test */
  }
  redis.disconnect()
})

describe('GET /sale/status', () => {
  it('reports active and remaining stock', async () => {
    const res = await request(app).get('/sale/status')
    expect(res.status).toBe(200)
    expect(res.body).toMatchObject({ status: 'active', remaining: 2 })
  })
})

describe('POST /sale/purchase', () => {
  it('400 on missing/invalid userId', async () => {
    expect((await request(app).post('/sale/purchase').send({})).status).toBe(400)
    expect((await request(app).post('/sale/purchase').send({ userId: '' })).status).toBe(400)
  })

  it('200 success then 200 already_purchased on repeat', async () => {
    const first = await request(app).post('/sale/purchase').send({ userId: 'alice' })
    expect(first.status).toBe(200)
    expect(first.body).toEqual({ result: 'success' })

    const again = await request(app).post('/sale/purchase').send({ userId: 'alice' })
    expect(again.status).toBe(200)
    expect(again.body).toEqual({ result: 'already_purchased' })
  })

  it('409 sold_out once stock is exhausted', async () => {
    await request(app).post('/sale/purchase').send({ userId: 'bob' })
    const res = await request(app).post('/sale/purchase').send({ userId: 'carol' })
    expect(res.status).toBe(409)
    expect(res.body).toEqual({ result: 'sold_out' })
  })
})

describe('GET /sale/result', () => {
  it('400 without userId', async () => {
    expect((await request(app).get('/sale/result')).status).toBe(400)
  })
  it('reflects the buyers SET', async () => {
    expect((await request(app).get('/sale/result?userId=alice')).body).toEqual({ secured: true })
    expect((await request(app).get('/sale/result?userId=nobody')).body).toEqual({ secured: false })
  })
})

// must run last: it takes Redis down and does not bring it back.
describe('Redis down', () => {
  it('returns 503, no fallback', async () => {
    redis.disconnect()
    const res = await request(app).post('/sale/purchase').send({ userId: 'dave' })
    expect(res.status).toBe(503)
    expect(res.body).toEqual({ error: 'service unavailable' })
  })
})
