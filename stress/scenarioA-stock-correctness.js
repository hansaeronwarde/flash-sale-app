// Scenario A: stock correctness.
// 1000 stock, ~10,000 unique users, one purchase each. Expect exactly 1000
// successes, the rest sold_out, zero oversell.
// Run: npm run seed-sale (stock=1000) then `k6 run scenarioA-stock-correctness.js`,
// then `npm run reconcile` to assert buyers + remaining == initial and orders == buyers.
import http from 'k6/http';
import exec from 'k6/execution';
import { Counter } from 'k6/metrics';

const success = new Counter('result_success');
const sold_out = new Counter('result_sold_out');
const other = new Counter('result_other');

export const options = {
  summaryTrendStats: ['avg', 'min', 'med', 'p(95)', 'p(99)', 'max'],
  scenarios: {
    a: { executor: 'shared-iterations', vus: 200, iterations: 10000, maxDuration: '120s' },
  },
};

export default function () {
  const userId = `A-${exec.scenario.iterationInTest}`; // globally unique
  const res = http.post(
    'http://localhost:3000/sale/purchase',
    JSON.stringify({ userId }),
    { headers: { 'Content-Type': 'application/json' } },
  );
  const r = res.json('result');
  if (r === 'success') success.add(1);
  else if (r === 'sold_out') sold_out.add(1);
  else other.add(1);
}
