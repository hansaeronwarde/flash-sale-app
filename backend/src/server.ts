import { createApp } from './app.js'
import { config } from './config/index.js'
import { checkPostgres } from './db/postgres.js'
import { connectRedis } from './db/redis.js'
import { loadPurchaseScript, seedSale } from './services/purchase.js'

async function main() {
  console.log(`[boot] sale ${config.saleId}, stock ${config.stock}`)

  await connectRedis()
  console.log('[boot] redis connected')

  await loadPurchaseScript()
  console.log('[boot] purchase script loaded')

  console.log(`[boot] sale ${(await seedSale()) ? 'seeded' : 'already seeded, left as-is'}`)

  if (await checkPostgres()) console.log('[boot] postgres connected')

  createApp().listen(config.port, () => console.log(`[boot] api up on :${config.port}`))
}

try {
  await main()
} catch (err) {
  console.error('[boot] failed:', err)
  process.exit(1)
}
