import { Pool } from 'pg'
import { config } from '../config/index.js'

export const pool = new Pool({ connectionString: config.databaseUrl })

export async function checkPostgres(): Promise<boolean> {
  try {
    await pool.query('SELECT 1')
    return true
  } catch (err) {
    console.warn('[postgres] unreachable at startup:', (err as Error).message)
    return false
  }
}

export async function recordOrder(saleId: string, userId: string): Promise<void> {
  await pool.query(
    'INSERT INTO orders (sale_id, user_id) VALUES ($1, $2) ON CONFLICT (sale_id, user_id) DO NOTHING',
    [saleId, userId],
  )
}
