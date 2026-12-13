import { useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { AlertTriangle, Sparkles, Trophy, Users } from 'lucide-react'
import { Chip, Field, Stat } from '../components/ui'
import { db } from '../db/db'
import { completeAuction } from '../db/repo'
import {
  auctionDate,
  auctionMath,
  eligibleMembers,
  nextMonthIndex,
  pickLuckyDraw,
  sortMembers,
} from '../domain/chit'
import { inr, inr2, inrExact, prettyDate } from '../lib/format'

export default function RunAuction() {
  const { id, month } = useParams<{ id: string; month: string }>()
  const navigate = useNavigate()
  const monthIndex = Number(month)
  const [bids, setBids] = useState<Record<string, string>>({})
  const [chosen, setChosen] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const fund = useLiveQuery(() => db.funds.get(id ?? ''), [id])
  const members =
    useLiveQuery(
      () => db.members.where('fundId').equals(id ?? '').toArray(),
      [id],
    ) ?? []
  const auctions =
    useLiveQuery(
      () => db.auctions.where('fundId').equals(id ?? '').toArray(),
      [id],
    ) ?? []

  const active = sortMembers(members.filter((m) => m.active))

  const eligible = useMemo(
    () => eligibleMembers(active, auctions),
    [active, auctions],
  )

  const entered = useMemo(
    () =>
      eligible
        .map((m) => ({ memberId: m.id, amount: Number(bids[m.id] || 0) }))
        .filter((b) => b.amount > 0)
        .sort((a, b) => b.amount - a.amount),
    [eligible, bids],
  )

  if (!fund) {
    return <div className="py-10 text-center text-sm text-slate-500">Loading…</div>
  }

  const f = fund

  const next = nextMonthIndex(fund, auctions)
  const isCorrectMonth =
    Number.isFinite(monthIndex) &&
    monthIndex >= 1 &&
    monthIndex <= fund.tenureMonths
  const canRun = isCorrectMonth && monthIndex === next && next <= fund.tenureMonths
  const calcFund = { ...fund, memberCount: active.length }
  const winnerId =
    chosen && entered.some((b) => b.memberId === chosen)
      ? chosen
      : entered[0]?.memberId ?? ''
  const winner = eligible.find((m) => m.id === winnerId)
  const winnerBid = entered.find((b) => b.memberId === winnerId)?.amount ?? 0
  const math = auctionMath(calcFund, winnerBid)

  async function finish(winnerMemberId: string, bid: number, lucky: boolean) {
    const member = eligible.find((m) => m.id === winnerMemberId)
    if (!member) return
    setBusy(true)
    try {
      await completeAuction({
        fund: calcFund,
        monthIndex,
        winner: member,
        bid,
        bids: lucky ? [] : entered,
        isLuckyDraw: lucky,
      })
      navigate(`/fund/${f.id}`)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save the auction.')
      setBusy(false)
    }
  }

  async function onConfirm() {
    setError('')
    if (!winner) return setError('Enter at least one bid and pick a winner.')
    if (winnerBid < f.minBid)
      return setError(`Bid must be at least ${inr(f.minBid)}.`)
    if (math.payout <= 0)
      return setError('Bid is too high — payout would be zero or negative.')
    if (
      !window.confirm(
        `${winner.name} wins month ${monthIndex} with a bid of ${inr(winnerBid)}. Payout ${inr2(math.payout)}. Continue?`,
      )
    )
      return
    await finish(winner.id, winnerBid, false)
  }

  async function onLuckyDraw() {
    setError('')
    const picked = pickLuckyDraw(eligible)
    if (!picked) return setError('No eligible members for a lucky draw.')
    const bid = f.luckyDrawDiscount
    const m = auctionMath(calcFund, bid)
    if (
      !window.confirm(
        `Nobody bid? Lucky draw winner: ${picked.name}. Payout ${inr2(m.payout)}. Continue?`,
      )
    )
      return
    await finish(picked.id, bid, true)
  }

  if (!canRun) {
    return (
      <div className="card space-y-3 p-5 text-center">
        <AlertTriangle className="mx-auto text-amber-500" size={26} />
        <p className="text-sm font-bold text-slate-800">
          This month cannot be run yet
        </p>
        <p className="text-xs text-slate-500">
          Auctions must be completed in order. The next month is{' '}
          {next <= fund.tenureMonths ? `month ${next}` : 'not available — tenure complete'}.
        </p>
        <Link to={`/fund/${fund.id}`} className="btn-secondary w-full">
          Back to fund
        </Link>
      </div>
    )
  }

  if (eligible.length === 0) {
    return (
      <div className="card space-y-3 p-5 text-center">
        <Trophy className="mx-auto text-amber-500" size={26} />
        <p className="text-sm font-bold text-slate-800">
          Everyone has already won
        </p>
        <p className="text-xs text-slate-500">
          There are no members left to bid for month {monthIndex}.
        </p>
        <Link to={`/fund/${fund.id}`} className="btn-secondary w-full">
          Back to fund
        </Link>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <div>
        <div className="flex items-center gap-2">
          <h1 className="text-xl font-black tracking-tight text-slate-900">
            Bidding · Month {monthIndex}
          </h1>
          <Chip tone="amber">Live</Chip>
        </div>
        <p className="text-xs text-slate-500">
          {fund.name} · {prettyDate(auctionDate(fund.startDate, monthIndex, fund.biddingDay))}
        </p>
      </div>

      <div className="grid grid-cols-3 gap-2">
        <Stat label="Members" value={String(active.length)} />
        <Stat label="EMI" value={inrExact(fund.emi)} />
        <Stat label="Pool" value={inr(math.pool)} />
      </div>

      <div className="card space-y-3 p-4">
        <div className="flex items-center gap-2">
          <Users size={16} className="text-brand-700" />
          <h2 className="text-sm font-bold text-slate-800">Enter bids (₹)</h2>
        </div>
        <p className="text-[11px] text-slate-500">
          The bid is the discount the winner gives up. Highest bid wins. Minimum
          bid: {inr(fund.minBid)}.
        </p>
        <div className="space-y-2">
          {eligible.map((m) => {
            const isTop = entered[0]?.memberId === m.id
            return (
              <div
                key={m.id}
                className={`flex items-center gap-3 rounded-xl p-2 ring-1 ${
                  isTop ? 'bg-brand-50 ring-brand-200' : 'ring-slate-100'
                }`}
              >
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white text-xs font-bold text-slate-700 ring-1 ring-slate-200">
                  {m.name.slice(0, 1).toUpperCase()}
                </span>
                <span className="min-w-0 flex-1 truncate text-sm font-semibold text-slate-800">
                  {m.name}
                  {isTop ? (
                    <span className="ml-1.5 text-[10px] font-bold uppercase text-brand-700">
                      highest
                    </span>
                  ) : null}
                </span>
                <input
                  className="input w-28 px-2 py-1.5 text-right text-sm"
                  inputMode="numeric"
                  placeholder="0"
                  value={bids[m.id] ?? ''}
                  onChange={(e) =>
                    setBids((prev) => ({ ...prev, [m.id]: e.target.value }))
                  }
                />
              </div>
            )
          })}
        </div>
      </div>

      <div className="card space-y-3 p-4">
        <h2 className="text-sm font-bold text-slate-800">Winner</h2>
        {entered.length === 0 ? (
          <p className="text-xs text-slate-500">
            Enter bids above. If nobody bids, use the lucky draw below.
          </p>
        ) : (
          <>
            <Field label="Declare winner">
              <select
                className="input"
                value={winnerId}
                onChange={(e) => setChosen(e.target.value)}
              >
                {entered.map((b) => {
                  const m = eligible.find((x) => x.id === b.memberId)
                  return (
                    <option key={b.memberId} value={b.memberId}>
                      {m?.name ?? 'Member'} — {inr(b.amount)}
                    </option>
                  )
                })}
              </select>
            </Field>

            <div className="rounded-xl bg-slate-50 p-3">
              <Row label="Pool collected" value={inrExact(math.pool)} />
              <Row label="Commission" value={inrExact(math.commission)} />
              <Row label="Winning bid" value={inrExact(math.bid)} />
              <div className="my-2 border-t border-slate-200" />
              <Row
                label="Payout to winner"
                value={inrExact(math.payout)}
                strong
              />
              <Row
                label="Your income"
                value={inrExact(math.organizerIncome)}
                strong
              />
            </div>
            {!fund.winnerPaysInWinningMonth ? (
              <p className="text-[11px] text-amber-700">
                Winner&apos;s EMI is excluded from this month&apos;s pool.
              </p>
            ) : null}
          </>
        )}

        {error ? (
          <p className="rounded-xl bg-red-50 px-3 py-2 text-sm font-medium text-red-700">
            {error}
          </p>
        ) : null}

        <button
          type="button"
          className="btn-primary w-full"
          onClick={onConfirm}
          disabled={busy || entered.length === 0}
        >
          <Trophy size={16} /> Confirm auction
        </button>

        <button
          type="button"
          className="btn-secondary w-full"
          onClick={onLuckyDraw}
          disabled={busy}
        >
          <Sparkles size={16} /> Nobody bid — lucky draw
        </button>
      </div>
    </div>
  )
}

function Row({
  label,
  value,
  strong,
}: {
  label: string
  value: string
  strong?: boolean
}) {
  return (
    <div className="flex items-center justify-between py-0.5 text-xs">
      <span className={strong ? 'font-bold text-slate-800' : 'text-slate-500'}>
        {label}
      </span>
      <span className={strong ? 'font-bold text-slate-900' : 'font-medium text-slate-700'}>
        {value}
      </span>
    </div>
  )
}
