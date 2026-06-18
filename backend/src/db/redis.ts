import Redis from 'ioredis'
import { config } from '../config/index.js'

export const redis = new Redis(config.redisUrl, {
  lazyConnect: true,
  maxRetriesPerRequest: 1,
  enableOfflineQueue: false,
})

export async function connectRedis(): Promise<void> {
  await redis.connect()
  await redis.ping()
}
