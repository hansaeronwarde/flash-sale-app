import 'dotenv/config'

export interface SaleConfig {
  saleId: string
  startMs: number
  endMs: number
  stock: number
  redisUrl: string
  databaseUrl: string
  port: number
}

function parseTime(name: string, raw: string | undefined): number {
  const ms = Date.parse(raw ?? '')
  if (Number.isNaN(ms)) throw new Error(`${name} must be a valid ISO date`)
  return ms
}

export function loadConfig(): SaleConfig {
  const saleId = process.env.SALE_ID ?? '1'
  const startMs = parseTime('SALE_START', process.env.SALE_START)
  const endMs = parseTime('SALE_END', process.env.SALE_END)
  const stock = Number(process.env.SALE_STOCK)

  if (startMs >= endMs) throw new Error('SALE_START must be before SALE_END')
  if (!Number.isInteger(stock) || stock <= 0) throw new Error('SALE_STOCK must be a positive integer')

  return {
    saleId,
    startMs,
    endMs,
    stock,
    redisUrl: process.env.REDIS_URL ?? 'redis://localhost:6379',
    databaseUrl: process.env.DATABASE_URL ?? 'postgres://flash:flash@localhost:5432/flashsale',
    port: Number(process.env.PORT ?? 3000),
  }
}

export const config = loadConfig()
