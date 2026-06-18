import Redis from 'ioredis'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { keys, loadPurchaseScript, purchase } from '../src/services/purchase.js'

const SALE = 'test'
const k = keys(SALE)
const client = new Redis('redis://localhost:6380/15')

const START = 1_000_000
const END = 2_000_000
const MID = 1_500_000

async function setupSale(stock: number, start = START, end = END) {
  await client.del(k.stock, k.buyers, k.start, k.end)
  await client.mset(k.stock, stock, k.start, start, k.end, end)
}

const buy = (userId: string, now = MID) => purchase(userId, now, client, SALE)

beforeAll(async () => {
  await loadPurchaseScript(client)
})
afterAll(async () => {
  await client.del(k.stock, k.buyers, k.start, k.end)
  await client.quit()
})
beforeEach(() => setupSale(10))

describe('no oversell', () => {
  it('grants exactly the stock under concurrency, never negative', async () => {
    await setupSale(3)
    const results = await Promise.all(
      Array.from({ length: 50 }, (_, i) => buy(`user-${i}`)),
    )
    const wins = results.filter((r) => r === 'success').length
    expect(wins).toBe(3)
    expect(results.filter((r) => r === 'sold_out').length).toBe(47)
    expect(Number(await client.get(k.stock))).toBe(0)
    expect(await client.scard(k.buyers)).toBe(3)
  })
})

describe('one per user', () => {
  it('repeats return already_purchased, never a second unit', async () => {
    const results = await Promise.all(Array.from({ length: 5 }, () => buy('dup')))
    expect(results.filter((r) => r === 'success').length).toBe(1)
    expect(results.filter((r) => r === 'already_purchased').length).toBe(4)
    expect(await client.scard(k.buyers)).toBe(1)
    expect(Number(await client.get(k.stock))).toBe(9)
  })

  it('tells a prior winner ALREADY even after sold out', async () => {
    await setupSale(1)
    expect(await buy('winner')).toBe('success')
    expect(await buy('latecomer')).toBe('sold_out')
    expect(await buy('winner')).toBe('already_purchased')
  })
})

describe('empty stock', () => {
  it('returns sold_out at zero and when the key is missing', async () => {
    await setupSale(0)
    expect(await buy('a')).toBe('sold_out')
    await client.del(k.stock)
    expect(await buy('b')).toBe('sold_out')
  })
})

describe('time window (inclusive [start, end])', () => {
  it('start - 1ms is not_active', async () => expect(await buy('u', START - 1)).toBe('not_active'))
  it('exactly start is eligible', async () => expect(await buy('u1', START)).toBe('success'))
  it('start + 1ms is eligible', async () => expect(await buy('u2', START + 1)).toBe('success'))
  it('exactly end is eligible', async () => expect(await buy('u3', END)).toBe('success'))
  it('end + 1ms is not_active', async () => expect(await buy('u4', END + 1)).toBe('not_active'))
})

describe('conservation', () => {
  it('buyers + remaining == initial stock', async () => {
    await setupSale(20)
    await Promise.all(Array.from({ length: 100 }, (_, i) => buy(`c-${i}`)))
    const remaining = Number(await client.get(k.stock))
    const buyers = await client.scard(k.buyers)
    expect(buyers + remaining).toBe(20)
    expect(buyers).toBe(20)
  })
})
