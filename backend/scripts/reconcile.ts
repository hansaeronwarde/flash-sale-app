import { redis, connectRedis } from '../src/db/redis.js'
import { pool } from '../src/db/postgres.js'
import { config } from '../src/config/index.js'
import { keys } from '../src/services/purchase.js'

const k = keys(config.saleId)
await connectRedis()

const remaining = Number(await redis.get(k.stock)) || 0
const buyers = await redis.scard(k.buyers)
const sold = config.stock - remaining
const orders = Number(
  (await pool.query('SELECT count(*) FROM orders WHERE sale_id = $1', [config.saleId])).rows[0].count,
)

console.table({ initial: config.stock, remaining, sold, buyers, orders })
const ok = buyers === sold && orders === sold
console.log(ok ? 'reconciled' : 'MISMATCH')

await redis.quit()
await pool.end()
process.exit(ok ? 0 : 1)
