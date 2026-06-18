// Scenario B: one per user.
// 1000 stock, ~5000 unique users, with the same ids hammering repeatedly.
// Expect: no user holds two units, repeats return already_purchased, success
// count still equals stock (1000).
// Run: npm run seed-sale (stock=1000) then `k6 run scenarioB-one-per-user.js`,
// then `npm run reconcile` to assert buyers + remaining == initial and orders == buyers.
import http from 'k6/http'
import exec from 'k6/execution'
import { Counter } from 'k6/metrics'

const success = new Counter('result_success')
const already = new Counter('result_already_purchased')
const sold_out = new Counter('result_sold_out')
const other = new Counter('result_other')

const POOL = 5000 // unique users; 15000 iterations => each id hammers ~3x

export const options = {
  summaryTrendStats: ['avg', 'min', 'med', 'p(95)', 'p(99)', 'max'],
  scenarios: {
    b: {
      executor: 'shared-iterations',
      vus: 200,
      iterations: 15000,
      maxDuration: '120s'
    }
  }
}

export default function () {
  const userId = `B-${exec.scenario.iterationInTest % POOL}`
  const res = http.post(
    'http://localhost:3000/sale/purchase',
    JSON.stringify({ userId }),
    { headers: { 'Content-Type': 'application/json' } }
  )
  const r = res.json('result')
  if (r === 'success') success.add(1)
  else if (r === 'already_purchased') already.add(1)
  else if (r === 'sold_out') sold_out.add(1)
  else other.add(1)
}
