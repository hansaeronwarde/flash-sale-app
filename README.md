# Flash Sale System

A small flash-sale application for one product with limited stock. Each user may
purchase one item during the configured sale window.

## Architecture

```mermaid
flowchart LR
    UI[React client] --> API[Express API]
    API --> Redis[(Redis)]
    API -. reporting .-> Postgres[(Postgres)]
```

Redis stores the sale window, remaining stock, and successful buyers. Purchases
run through a Lua script so checking the window, checking the buyer, decrementing
stock, and recording the buyer happen atomically.

Postgres receives a best-effort copy of successful orders for reporting. It is
not part of the purchase decision, so Redis remains the source of truth during
the sale.

The local setup uses one Redis instance with AOF enabled. Replication and
operational monitoring would be needed for production but are outside the scope
of this exercise.

## API

| Method | Endpoint                  | Response                                  |
| ------ | ------------------------- | ----------------------------------------- |
| `GET`  | `/sale/status`            | Current status and remaining stock        |
| `POST` | `/sale/purchase`          | Purchase result for `{ "userId": "..." }` |
| `GET`  | `/sale/result?userId=...` | Whether the user secured an item          |

Purchase results are `success`, `already_purchased`, `sold_out`, and
`not_active`. Invalid user IDs return `400`; Redis failures return `503`.

## Local setup

Requirements: Docker and Node.js 20 or later.

```bash
docker compose up -d

cd backend
cp .env.example .env
npm install
npm run seed
npm start
```

In another terminal:

```bash
cd frontend
npm install
npm run dev
```

The API runs on `http://localhost:3000`. The frontend runs on
`http://localhost:5173` and proxies `/sale` requests to the API. Docker exposes
Redis on port `6380` and Postgres on port `5433`.

## Tests

Start Docker before running the backend tests:

```bash
docker compose up -d
cd backend
npm test
```

The tests cover status calculation, input validation, API responses, concurrent
purchases, duplicate attempts, sale boundaries, and Redis persistence. The
persistence test restarts the Redis container, so test files run sequentially.

Build both applications with:

```bash
cd backend && npm run build
cd ../frontend && npm run build
```

## Stress tests

The `stress` directory contains two k6 scenarios:

- `scenarioA-stock-correctness.js` sends 10,000 unique purchase attempts.
- `scenarioB-one-per-user.js` repeats user IDs to test duplicate purchases.

With the API running, execute each scenario from the repository root:

```bash
(cd backend && npm run seed-sale)
k6 run stress/scenarioA-stock-correctness.js
(cd backend && npm run reconcile)

(cd backend && npm run seed-sale)
k6 run stress/scenarioB-one-per-user.js
(cd backend && npm run reconcile)
```

The included result files show 1,000 successful purchases from an initial stock
of 1,000, without negative stock or duplicate allocation. Throughput and latency
will vary by machine.

## Trade-offs

- Redis is required for purchase decisions. The API returns `503` when it is
  unavailable instead of using an unsafe fallback.
- Postgres writes happen after the purchase decision and may require
  reconciliation.
- Authentication, rate limiting, Redis clustering, and multiple products are
  not included in this implementation.
