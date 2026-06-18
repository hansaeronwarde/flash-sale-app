import { useEffect, useState } from 'react'

type Status = {
  status: 'upcoming' | 'active' | 'ended'
  remaining: number
  startsAt: number
  endsAt: number
}
type Result = 'success' | 'already_purchased' | 'sold_out' | 'not_active'
type Tone = 'good' | 'bad' | 'info'

const OUTCOME: Record<Result, { text: string, tone: Tone }> = {
  success: { text: 'Done. Your item is secured.', tone: 'good' },
  already_purchased: { text: 'You already bought one. Limit is one per customer.', tone: 'info' },
  sold_out: { text: 'Sold out.', tone: 'bad' },
  not_active: { text: 'The sale is not active right now.', tone: 'info' },
}

const TONE: Record<Tone, string> = {
  good: 'text-emerald-700',
  bad: 'text-red-600',
  info: 'text-neutral-500',
}

function countdown(ms: number): string {
  if (ms <= 0) return '00:00:00'
  const s = Math.floor(ms / 1000)
  const pad = (n: number) => String(n).padStart(2, '0')
  const days = Math.floor(s / 86400)
  const time = `${pad(Math.floor((s % 86400) / 3600))}:${pad(Math.floor((s % 3600) / 60))}:${pad(s % 60)}`
  return days > 0 ? `${days}d ${time}` : time
}

export function App() {
  const [status, setStatus] = useState<Status | null>(null)
  const [userId, setUserId] = useState('')
  const [message, setMessage] = useState<{ text: string, tone: Tone } | null>(null)
  const [busy, setBusy] = useState(false)
  const [now, setNow] = useState(Date.now())

  function loadStatus() {
    fetch('/sale/status')
      .then((r) => r.json())
      .then(setStatus)
      .catch(() => setStatus(null))
  }

  // poll for stock changes from other buyers; tick locally for a smooth countdown
  useEffect(() => {
    loadStatus()
    const poll = setInterval(loadStatus, 2000)
    const tick = setInterval(() => setNow(Date.now()), 1000)
    return () => {
      clearInterval(poll)
      clearInterval(tick)
    }
  }, [])

  async function buy() {
    setBusy(true)
    setMessage(null)
    try {
      const res = await fetch('/sale/purchase', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ userId: userId.trim() }),
      })
      if (res.status === 503) {
        setMessage({ text: 'Service is unavailable. Please try again.', tone: 'bad' })
        return
      }
      const body = (await res.json()) as { result?: Result, error?: string }
      setMessage(body.result ? OUTCOME[body.result] : { text: body.error ?? 'Something went wrong.', tone: 'bad' })
      loadStatus()
    } catch {
      setMessage({ text: 'Network error. Please try again.', tone: 'bad' })
    } finally {
      setBusy(false)
    }
  }

  const active = status?.status === 'active'
  const soldOut = active && status.remaining === 0
  const low = active && status.remaining > 0 && status.remaining <= 50
  const canBuy = active && !soldOut && userId.trim() !== '' && !busy

  let buttonLabel = 'Buy now'
  if (busy) buttonLabel = 'Processing...'
  else if (soldOut) buttonLabel = 'Sold out'

  let timer = ''
  if (status?.status === 'active' && Number.isFinite(status.endsAt)) timer = `Ends in ${countdown(status.endsAt - now)}`
  else if (status?.status === 'upcoming' && Number.isFinite(status.startsAt)) timer = `Starts in ${countdown(status.startsAt - now)}`

  return (
    <div className="min-h-screen bg-neutral-50 text-neutral-900">
      <header className="border-b border-neutral-200 bg-white">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-5 py-3">
          <span className="font-semibold tracking-tight">Hans Store</span>
          <span className="text-sm text-neutral-400">Store</span>
        </div>
      </header>

      <main className="mx-auto max-w-md px-5 py-10">
        <p className="text-sm font-medium text-red-600">Flash sale</p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight">Hans Air Headphones</h1>
        {timer && <p className="mt-1 text-sm text-neutral-500">{timer}</p>}

        <div className="mt-5 rounded-lg border border-neutral-200 bg-white">
          <div className="flex gap-4 p-5">
            <div className="grid h-20 w-20 shrink-0 place-items-center rounded-md bg-neutral-900 text-lg font-semibold text-white">
              AW
            </div>
            <div className="min-w-0">
              <div className="flex items-baseline gap-2">
                <span className="text-xl font-semibold">$129</span>
                <span className="text-sm text-neutral-400 line-through">$199</span>
              </div>
              <p className="mt-0.5 text-sm text-neutral-500">Over-ear, 40h battery</p>
              <span className="mt-2 inline-block rounded border border-neutral-200 px-2 py-0.5 text-xs text-neutral-600">
                Limit 1 per customer
              </span>
            </div>
          </div>

          <div className="flex items-center justify-between border-t border-neutral-200 px-5 py-3 text-sm">
            <span className="text-neutral-500">{soldOut ? 'Sold out' : 'Availability'}</span>
            <span className={low ? 'font-medium text-red-600' : 'font-medium text-neutral-900'}>
              {status?.status === 'active' ? `${status.remaining} left` : '—'}
            </span>
          </div>

          <div className="border-t border-neutral-200 p-5">
            <label htmlFor="userId" className="block text-sm font-medium text-neutral-700">
              User ID
            </label>
            <input
              id="userId"
              value={userId}
              onChange={(e) => setUserId(e.target.value)}
              placeholder="e.g. user-123"
              autoComplete="off"
              className="mt-1.5 w-full rounded-md border border-neutral-300 px-3 py-2 text-sm shadow-sm transition focus:border-neutral-900 focus:outline-none focus:ring-1 focus:ring-neutral-900"
            />

            <button
              onClick={buy}
              disabled={!canBuy}
              className="mt-4 w-full rounded-md bg-neutral-900 px-4 py-2.5 text-sm font-medium text-white shadow-sm transition hover:bg-neutral-700 focus:outline-none focus:ring-2 focus:ring-neutral-900 focus:ring-offset-2 disabled:cursor-not-allowed disabled:bg-neutral-200 disabled:text-neutral-400 disabled:shadow-none"
            >
              {buttonLabel}
            </button>

            {message && <p className={`mt-3 text-sm ${TONE[message.tone]}`}>{message.text}</p>}
          </div>
        </div>

      </main>
    </div>
  )
}
