import { useLiveQuery } from 'dexie-react-hooks'
import { Link } from 'react-router-dom'
import { ArrowRight, Plus, Sparkles, TrendingUp, Users, Wallet } from 'lucide-react'
import { EmptyState, Progress } from '../components/ui'
import { db } from '../db/db'
import {
  auctionDate,
  bidMonthsOf,
  completedAuctions,
  nextMonthIndex,
  organizerEarnings,
} from '../domain/chit'
import { inr, inrExact, prettyDate } from '../lib/format'

export default function Dashboard() {
  const funds = useLiveQuery(
    () => db.funds.orderBy('createdAt').reverse().toArray(),
    [],
  )
  const auctions = useLiveQuery(() => db.auctions.toArray(), [])
  const payments = useLiveQuery(() => db.payments.toArray(), [])
  const members = useLiveQuery(() => db.members.toArray(), [])

  if (!funds || !auctions || !payments || !members) {
    return (
      <div className="space-y-3">
        <div className="h-36 animate-pulse rounded-2xl bg-slate-200" />
        <div className="h-24 animate-pulse rounded-2xl bg-slate-200" />
        <div className="h-24 animate-pulse rounded-2xl bg-slate-200" />
      </div>
    )
  }

  const active = funds.filter((f) => f.status === 'active')
  const collected = payments.reduce((s, p) => s + p.amount, 0)
  const earned = organizerEarnings(auctions)

  return (
    <div className="space-y-4">
      <section className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-brand-900 via-brand-800 to-brand-600 p-4 text-white shadow-card">
        <div className="absolute -right-8 -top-10 h-32 w-32 rounded-full bg-white/10" />
        <div className="absolute -bottom-12 right-10 h-28 w-28 rounded-full bg-white/5" />
        <p className="text-[11px] font-semibold uppercase tracking-widest text-brand-100">
          Organizer dashboard
        </p>
        <p className="mt-1 text-2xl font-black tracking-tight">
          {inr(collected)}
        </p>
        <p className="text-xs text-brand-100">collected across all funds</p>
        <div className="mt-4 grid grid-cols-3 gap-2 text-center">
          <div className="rounded-xl bg-white/10 px-2 py-2">
            <p className="text-lg font-bold">{active.length}</p>
            <p className="text-[10px] uppercase tracking-wider text-brand-100">
              Active funds
            </p>
          </div>
          <div className="rounded-xl bg-white/10 px-2 py-2">
            <p className="text-lg font-bold">{members.length}</p>
            <p className="text-[10px] uppercase tracking-wider text-brand-100">
              Members
            </p>
          </div>
          <div className="rounded-xl bg-white/10 px-2 py-2">
            <p className="text-lg font-bold">{inr(earned)}</p>
            <p className="text-[10px] uppercase tracking-wider text-brand-100">
              Earnings
            </p>
          </div>
        </div>
      </section>

      <div className="flex items-center justify-between">
        <h2 className="text-sm font-bold text-slate-800">Your chit funds</h2>
        <Link to="/new" className="text-xs font-bold text-brand-700">
          + New fund
        </Link>
      </div>

      {funds.length === 0 ? (
        <EmptyState
          icon={<Sparkles size={22} />}
          title="No funds yet"
          text="Create your first chit fund, add members, and start tracking monthly bids and payments."
          action={
            <Link to="/new" className="btn-primary">
              <Plus size={18} /> Create fund
            </Link>
          }
        />
      ) : (
        <div className="space-y-3">
          {funds.map((fund) => {
            const fundAuctions = auctions.filter((a) => a.fundId === fund.id)
            const done = completedAuctions(fundAuctions)
            const memberCount = members.filter(
              (m) => m.fundId === fund.id && m.active,
            ).length
            const next = nextMonthIndex(fund, fundAuctions)
            const nextDate =
              next <= fund.tenureMonths
                ? auctionDate(fund.startDate, next, fund.biddingDay)
                : null
            const progress = (done.length / bidMonthsOf(fund)) * 100
            return (
              <Link
                key={fund.id}
                to={`/fund/${fund.id}`}
                className="card block p-4 transition hover:ring-brand-200"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="text-[15px] font-bold text-slate-900">
                      {fund.name}
                    </h3>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {inr(fund.chitValue)} chit · {fund.tenureMonths} months
                      {fund.fundType === 'temple' ? ' · Temple' : ''}
                    </p>
                  </div>
                  <span
                    className={`chip ${
                      fund.status === 'active'
                        ? 'bg-brand-50 text-brand-700'
                        : 'bg-slate-100 text-slate-500'
                    }`}
                  >
                    {fund.status === 'active' ? 'Active' : 'Completed'}
                  </span>
                </div>

                <div className="mt-3 grid grid-cols-3 gap-2 text-center">
                  <div className="rounded-lg bg-slate-50 py-1.5">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                      EMI
                    </p>
                    <p className="text-[13px] font-bold text-slate-800">
                      {inrExact(fund.emi)}
                    </p>
                  </div>
                  <div className="rounded-lg bg-slate-50 py-1.5">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                      Members
                    </p>
                    <p className="text-[13px] font-bold text-slate-800">
                      {memberCount}/{fund.memberCount}
                    </p>
                  </div>
                  <div className="rounded-lg bg-slate-50 py-1.5">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                      Earned
                    </p>
                    <p className="text-[13px] font-bold text-brand-700">
                      {inr(fundAuctions.reduce((s, a) => s + (a.organizerIncome ?? 0), 0))}
                    </p>
                  </div>
                </div>

                <div className="mt-3">
                  <div className="mb-1 flex items-center justify-between text-[11px] font-semibold text-slate-500">
                    <span>
                      {done.length} of {bidMonthsOf(fund)} auctions done
                    </span>
                    <span>{Math.round(progress)}%</span>
                  </div>
                  <Progress value={progress} />
                </div>

                <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5 text-xs">
                  <span className="flex items-center gap-1.5 text-slate-500">
                    {nextDate ? (
                      <>
                        <Wallet size={13} /> Next bid {prettyDate(nextDate)}
                      </>
                    ) : (
                      <>
                        <TrendingUp size={13} /> Tenure complete
                      </>
                    )}
                  </span>
                  <span className="flex items-center gap-1 font-bold text-brand-700">
                    Open <ArrowRight size={14} />
                  </span>
                </div>
              </Link>
            )
          })}
        </div>
      )}

      {funds.length > 0 ? (
        <p className="flex items-center justify-center gap-1.5 pt-2 text-[11px] text-slate-400">
          <Users size={12} /> Data stays on this device. Back it up regularly.
        </p>
      ) : null}
    </div>
  )
}
