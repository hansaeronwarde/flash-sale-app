import Redis from 'ioredis'
import { execSync } from 'node:child_process'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

const client = new Redis('redis://localhost:6380/0')
const SALE = 'persist'
const stockKey = `sale:${SALE}:stock`
const buyersKey = `sale:${SALE}:buyers`

async function waitReady() {
  for (let i = 0; i < 60; i++) {
    try {
      if ((await client.ping()) === 'PONG') return
    } catch {
      /* still coming back up */
    }
    await new Promise((r) => setTimeout(r, 500))
  }
  throw new Error('redis did not come back after restart')
}

beforeAll(() => waitReady())
afterAll(async () => {
  await client.del(stockKey, buyersKey)
  client.disconnect()
})

describe('AOF persistence', () => {
  it('stock and buyers survive a Redis restart', async () => {
    await client.del(stockKey, buyersKey)
    await client.set(stockKey, 42)
    await client.sadd(buyersKey, 'a', 'b', 'c')

    execSync('docker compose -f ../docker-compose.yml restart redis', { stdio: 'ignore' })
    await waitReady()

    expect(await client.get(stockKey)).toBe('42')
    expect((await client.smembers(buyersKey)).sort((a, b) => a.localeCompare(b))).toEqual(['a', 'b', 'c'])
  })
})
