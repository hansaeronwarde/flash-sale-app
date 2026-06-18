import { redis, connectRedis } from '../src/db/redis.js'
import { config } from '../src/config/index.js'
import { keys } from '../src/services/purchase.js'

const k = keys(config.saleId)
await connectRedis()
await redis.del(k.stock, k.buyers, k.start, k.end)
await redis.mset(k.stock, config.stock, k.start, config.startMs, k.end, config.endMs)
console.log(`[seed] sale ${config.saleId}: stock ${config.stock}, window ${config.startMs}..${config.endMs}`)
await redis.quit()
