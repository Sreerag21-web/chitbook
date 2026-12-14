import { useState, type ReactNode } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  ArrowRight,
  CalendarDays,
  Check,
  Download,
  FileText,
  Info,
  Trash2,
  Trophy,
  UserPlus,
  Wallet,
} from 'lucide-react'
import { Chip, Field, Progress, SectionTitle, Stat, Tabs } from '../components/ui'
import { db } from '../db/db'
import { addMember, deleteFund, removeMember, togglePayment } from '../db/repo'
import {
  auctionDate,
  auctionMath,
  bidMonthsOf,
  completedAuctions,
  donationMonthOf,
  isDonationMonth,
  fundCollected,
  memberSummary,
  monthCellStatus,
  nextMonthIndex,
  organizerEarnings,
  sortMembers,
  templeDonationAmount,
  winnerForMonth,
} from '../domain/chit'
import { inr, inrExact, prettyDate } from '../lib/format'
import {
  pdfFundLedger,
  pdfFundSummary,
  pdfMemberPassbook,
  pdfMonthlyStatement,
  pdfOrganizerReport,
} from '../lib/pdf'

type Tab = 'overview' | 'members' | 'auctions' | 'ledger' | 'reports'

const TABS: { id: Tab; label: string }[] = [
  { id: 'overview', label: 'Overview' },
  { id: 'members', label: 'Members' },
  { id: 'auctions', label: 'Auctions' },
  { id: 'ledger', label: 'Payments' },
  { id: 'reports', label: 'Reports' },
]

export default function FundDetail() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const [tab, setTab] = useState<Tab>('overview')
  const [month, setMonth] = useState<number | null>(null)
  const [newName, setNewName] = useState('')
  const [newPhone, setNewPhone] = useState('')
  const [newOrganizer, setNewOrganizer] = useState(false)
  const [busy, setBusy] = useState(false)
  const [passbookMember, setPassbookMember] = useState('')
  const [statementMonth, setStatementMonth] = useState(1)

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
  const payments =
    useLiveQuery(
      () => db.payments.where('fundId').equals(id ?? '').toArray(),
      [id],
    ) ?? []
  const bids =
    useLiveQuery(
      () => db.bids.where('fundId').equals(id ?? '').toArray(),
      [id],
    ) ?? []

  if (!fund) {
    return (
      <div className="py-10 text-center text-sm text-slate-500">
        Loading fund…
      </div>
    )
  }

  const fundData = fund

  const active = sortMembers(members.filter((m) => m.active))
  const done = completedAuctions(auctions)
  const next = nextMonthIndex(fund, auctions)
  const nextPending = next <= fund.tenureMonths ? next : null
  const collected = fundCollected(fund, payments)
  const paidOut = done.reduce((s, a) => s + (a.payout ?? 0), 0)
  const earnings = organizerEarnings(auctions)
  const bidMonthCount = bidMonthsOf(fund)
  const progress = (done.length / bidMonthCount) * 100
  const donation = templeDonationAmount(fund, active.length)
  const donationAt = donationMonthOf(fund)
  const donationCollected = payments
    .filter((p) => p.monthIndex === donationAt)
    .reduce((s, p) => s + p.amount, 0)
  const reportData = { fund, members: sortMembers(members), auctions, payments }
  const selectedMonth = month ?? nextPending ?? 1
  const monthAuction = winnerForMonth(auctions, selectedMonth)
  const monthWinner = members.find((m) => m.id === monthAuction?.winnerMemberId)
  const monthPaid = members.filter(
    (m) => monthCellStatus(fund, auctions, payments, m.id, selectedMonth) === 'paid',
  )
  const monthDue = members.filter(
    (m) => monthCellStatus(fund, auctions, payments, m.id, selectedMonth) === 'due',
  )
  const monthCollected = payments
    .filter(
      (p) =>
        p.monthIndex === selectedMonth &&
        active.some((m) => m.id === p.memberId),
    )
    .reduce((s, p) => s + p.amount, 0)

  async function onAddMember() {
    if (!newName.trim()) return
    setBusy(true)
    try {
      await addMember(fundData.id, {
        name: newName,
        phone: newPhone,
        isOrganizer: newOrganizer,
      })
      setNewName('')
      setNewPhone('')
      setNewOrganizer(false)
    } finally {
      setBusy(false)
    }
  }

  async function onRemoveMember(memberId: string) {
    const m = members.find((x) => x.id === memberId)
    if (!m) return
    if (!window.confirm(`Remove ${m.name} from this fund?`)) return
    try {
      await removeMember(m)
    } catch (err) {
      window.alert(err instanceof Error ? err.message : 'Could not remove member.')
    }
  }

  async function onDeleteFund() {
    if (
      !window.confirm(
        `Delete "${fundData.name}" and all its members, auctions and payments? This cannot be undone.`,
      )
    )
      return
    await deleteFund(fundData.id)
    navigate('/')
  }

  async function onMarkAllPaid() {
    setBusy(true)
    try {
      for (const m of monthDue) {
        await togglePayment(fundData, m.id, selectedMonth)
      }
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-4">
      <div>
        <div className="flex items-center gap-2">
          <h1 className="text-xl font-black tracking-tight text-slate-900">
            {fund.name}
          </h1>
          <Chip tone={fund.status === 'active' ? 'green' : 'slate'}>
            {fund.status === 'active' ? 'Active' : 'Done'}
          </Chip>
          {fund.fundType === 'temple' ? (
            <Chip tone="amber">Temple</Chip>
          ) : null}
        </div>
        <p className="text-xs text-slate-500">
          {inr(fund.chitValue)} · {fund.tenureMonths} months
          {fund.fundType === 'temple'
            ? ` (1 donation + ${bidMonthCount} bidding)`
            : ''}{' '}
          · EMI {inrExact(fund.emi)} · started {prettyDate(fund.startDate)}
        </p>
      </div>

      <Tabs tabs={TABS} active={tab} onChange={setTab} />

      {tab === 'overview' ? (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-2.5">
            <Stat label="Collected" value={inrExact(collected)} tone="brand" />
            <Stat label="Paid to winners" value={inrExact(paidOut)} />
            <Stat label="Your earnings" value={inrExact(earnings)} tone="amber" />
            <Stat
              label="In hand"
              value={inrExact(collected - paidOut - donationCollected)}
              hint={donation > 0 ? 'After payouts & temple' : 'Collected − paid out'}
            />
          </div>

          {donation > 0 ? (
            <div className="rounded-xl bg-amber-50 p-3 ring-1 ring-amber-100">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-amber-700">
                Temple donation · month {donationAt}
              </p>
              <p className="mt-0.5 text-lg font-black text-amber-800">
                {inrExact(donation)}
              </p>
              <p className="text-[11px] text-amber-700">
                The full month {donationAt} collection goes to the temple. No
                bidding happens that month.
              </p>
            </div>
          ) : null}

          <div className="card p-4">
            <div className="mb-1 flex items-center justify-between text-xs font-semibold text-slate-500">
              <span>
                {done.length} of {bidMonthCount} auctions completed
              </span>
              <span>{Math.round(progress)}%</span>
            </div>
            <Progress value={progress} />
            <div className="mt-3 grid grid-cols-2 gap-3 text-xs text-slate-600">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  Members
                </p>
                <p className="font-bold text-slate-800">
                  {active.length} / {fund.memberCount}
                </p>
              </div>
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  Bidding day
                </p>
                <p className="font-bold text-slate-800">Day {fund.biddingDay}</p>
              </div>
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  Minimum bid
                </p>
                <p className="font-bold text-slate-800">{inr(fund.minBid)}</p>
              </div>
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  Commission
                </p>
                <p className="font-bold text-slate-800">
                  {fund.commissionPercent}%
                </p>
              </div>
            </div>
          </div>

          {nextPending ? (
            <div className="rounded-2xl bg-brand-900 p-4 text-white shadow-card">
              <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-brand-200">
                <CalendarDays size={13} /> Next bidding · month {nextPending}
              </p>
              <p className="mt-1 text-lg font-bold">
                {prettyDate(auctionDate(fund.startDate, nextPending, fund.biddingDay))}
              </p>
              <p className="text-xs text-brand-100">
                {active.length} members · pool{' '}
                {inr(
                  auctionMath(
                    { ...fund, memberCount: active.length },
                    0,
                  ).pool,
                )}
              </p>
              <Link
                to={`/fund/${fund.id}/auction/${nextPending}`}
                className="btn mt-3 w-full bg-white text-brand-900 hover:bg-brand-50"
              >
                Open bidding <ArrowRight size={16} />
              </Link>
            </div>
          ) : (
            <div className="card p-4 text-center">
              <Trophy className="mx-auto mb-2 text-amber-500" size={24} />
              <p className="text-sm font-bold text-slate-800">
                All {bidMonthCount} bidding months completed
              </p>
              <p className="text-xs text-slate-500">
                Total earned as organizer: {inrExact(earnings)}
              </p>
            </div>
          )}

          <div className="card flex gap-2 p-3 text-[11px] leading-relaxed text-slate-500">
            <Info size={14} className="mt-0.5 shrink-0 text-brand-700" />
            <span>
              {fund.fundType === 'temple'
                ? `Month ${donationAt} collection is donated to the temple; no bidding that month. `
                : ''}
              The winning bid is your income. Winner payout = pool − commission −
              bid.{' '}
              {fund.winnerPaysInWinningMonth
                ? 'The winner also pays their EMI in the winning month.'
                : "The winner's EMI is deducted from the payout."}{' '}
              They keep paying every later month. If nobody bids, a lucky draw
              picks a member who has not won yet.
            </span>
          </div>

          <button type="button" onClick={onDeleteFund} className="btn-danger w-full">
            <Trash2 size={16} /> Delete this fund
          </button>
        </div>
      ) : null}

      {tab === 'members' ? (
        <div className="space-y-4">
          <div className="card space-y-3 p-4">
            <SectionTitle title="Add member" />
            <div className="grid grid-cols-2 gap-3">
              <Field label="Name">
                <input
                  className="input"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Member name"
                />
              </Field>
              <Field label="Phone">
                <input
                  className="input"
                  inputMode="tel"
                  value={newPhone}
                  onChange={(e) => setNewPhone(e.target.value)}
                  placeholder="Optional"
                />
              </Field>
            </div>
            <label className="flex items-center gap-2 text-xs font-medium text-slate-600">
              <input
                type="checkbox"
                checked={newOrganizer}
                onChange={(e) => setNewOrganizer(e.target.checked)}
                className="h-4 w-4 accent-brand-700"
              />
              This member is the organizer
            </label>
            <button
              type="button"
              className="btn-secondary w-full"
              onClick={onAddMember}
              disabled={busy || !newName.trim()}
            >
              <UserPlus size={16} /> Add member
            </button>
            {active.length !== fund.memberCount ? (
              <p className="text-[11px] font-medium text-amber-700">
                {active.length} members added, {fund.memberCount} expected.
              </p>
            ) : null}
          </div>

          <div className="space-y-2">
            {active.map((m) => {
              const s = memberSummary(fund, m, auctions, payments)
              return (
                <div key={m.id} className="card flex items-center gap-3 p-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-50 text-sm font-bold text-brand-800">
                    {m.name.slice(0, 1).toUpperCase()}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <p className="truncate text-sm font-bold text-slate-900">
                        {m.name}
                      </p>
                      {m.isOrganizer ? <Chip tone="blue">You</Chip> : null}
                      {s.wonMonth ? (
                        <Chip tone="amber">Won M{s.wonMonth}</Chip>
                      ) : null}
                    </div>
                    <p className="truncate text-[11px] text-slate-500">
                      {m.phone || 'No phone'} · {s.monthsPaid} paid · net{' '}
                      {inrExact(s.net)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onRemoveMember(m.id)}
                    className="rounded-lg p-2 text-slate-400 hover:bg-red-50 hover:text-red-600"
                    aria-label={`Remove ${m.name}`}
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              )
            })}
          </div>
        </div>
      ) : null}

      {tab === 'auctions' ? (
        <div className="space-y-2">
          {Array.from({ length: fund.tenureMonths }, (_, i) => i + 1).map((m) => {
            if (isDonationMonth(fund, m)) {
              return (
                <div key={m} className="card p-3">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <p className="text-sm font-bold text-slate-900">
                        Month {m} · Temple donation
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {prettyDate(auctionDate(fund.startDate, m, fund.biddingDay))}
                      </p>
                    </div>
                    <Chip tone="amber">Donation</Chip>
                  </div>
                  <div className="mt-2 rounded-lg bg-amber-50 p-2 text-xs text-amber-800">
                    {inrExact(donation)} goes to the temple. No bidding this
                    month.
                  </div>
                </div>
              )
            }
            const a = auctions.find(
              (x) => x.monthIndex === m && x.status === 'completed',
            )
            const winner = members.find((x) => x.id === a?.winnerMemberId)
            const monthBids = a
              ? bids
                  .filter((b) => b.auctionId === a.id)
                  .sort((x, y) => y.amount - x.amount)
              : []
            const canRun = m === nextPending
            return (
              <div key={m} className="card p-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-bold text-slate-900">
                      Month {m}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      {prettyDate(auctionDate(fund.startDate, m, fund.biddingDay))}
                    </p>
                  </div>
                  {a ? (
                    <Chip tone="green">Completed</Chip>
                  ) : canRun ? (
                    <Link
                      to={`/fund/${fund.id}/auction/${m}`}
                      className="btn-primary px-3 py-1.5 text-xs"
                    >
                      Run bidding
                    </Link>
                  ) : (
                    <Chip tone="slate">Pending</Chip>
                  )}
                </div>
                {a ? (
                  <div className="mt-2 grid grid-cols-3 gap-2 rounded-lg bg-slate-50 p-2 text-center">
                    <div>
                      <p className="text-[10px] uppercase tracking-wider text-slate-400">
                        Winner
                      </p>
                      <p className="truncate text-xs font-bold text-slate-800">
                        {winner?.name ?? '—'}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] uppercase tracking-wider text-slate-400">
                        Bid
                      </p>
                      <p className="text-xs font-bold text-slate-800">
                        {inr(a.winningBid)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] uppercase tracking-wider text-slate-400">
                        Payout
                      </p>
                      <p className="text-xs font-bold text-brand-700">
                        {inr(a.payout)}
                      </p>
                    </div>
                  </div>
                ) : null}
                {a?.isLuckyDraw ? (
                  <p className="mt-1.5 text-[11px] font-medium text-amber-700">
                    Lucky draw — nobody bid this month
                  </p>
                ) : null}
                {monthBids.length > 0 ? (
                  <p className="mt-1.5 text-[11px] text-slate-500">
                    Bids:{' '}
                    {monthBids
                      .map(
                        (b) =>
                          `${members.find((x) => x.id === b.memberId)?.name ?? 'Member'} ${inr(b.amount)}`,
                      )
                      .join(' · ')}
                  </p>
                ) : null}
              </div>
            )
          })}
        </div>
      ) : null}

      {tab === 'ledger' ? (
        <div className="space-y-4">
          <div className="no-scrollbar -mx-4 flex gap-1.5 overflow-x-auto px-4">
            {Array.from({ length: fund.tenureMonths }, (_, i) => i + 1).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setMonth(m)}
                className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-bold ${
                  selectedMonth === m
                    ? 'bg-brand-800 text-white'
                    : 'bg-white text-slate-600 ring-1 ring-slate-200'
                }`}
              >
                M{m}
              </button>
            ))}
          </div>

          {monthWinner ? (
            <div className="rounded-xl bg-amber-50 px-3 py-2 text-xs font-medium text-amber-800 ring-1 ring-amber-100">
              Month {selectedMonth} winner: <b>{monthWinner.name}</b> · payout{' '}
              {inr(monthAuction?.payout)}
            </div>
          ) : null}

          {isDonationMonth(fund, selectedMonth) ? (
            <div className="rounded-xl bg-amber-50 px-3 py-2 text-xs font-medium text-amber-800 ring-1 ring-amber-100">
              Donation month: the full collection goes to the temple. Mark each
              member paid as they contribute.
            </div>
          ) : null}

          <div className="card divide-y divide-slate-100">
            {active.map((m) => {
              const status = monthCellStatus(
                fund,
                auctions,
                payments,
                m.id,
                selectedMonth,
              )
              const exempt = status === 'exempt'
              return (
                <button
                  key={m.id}
                  type="button"
                  disabled={exempt || busy}
                  onClick={() => togglePayment(fund, m.id, selectedMonth)}
                  className="flex w-full items-center gap-3 px-3 py-2.5 text-left disabled:opacity-60"
                >
                  <span
                    className={`flex h-7 w-7 items-center justify-center rounded-lg ring-1 ${
                      status === 'paid'
                        ? 'bg-brand-600 text-white ring-brand-600'
                        : exempt
                          ? 'bg-amber-100 text-amber-700 ring-amber-200'
                          : 'bg-white text-transparent ring-slate-300'
                    }`}
                  >
                    {status === 'paid' ? (
                      <Check size={16} />
                    ) : exempt ? (
                      <Trophy size={14} />
                    ) : (
                      <Check size={16} />
                    )}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-slate-800">
                      {m.name}
                    </span>
                    <span className="block text-[11px] text-slate-500">
                      {exempt
                        ? 'Winner — EMI deducted from payout'
                        : `${inrExact(fund.emi)} monthly`}
                    </span>
                  </span>
                  <span
                    className={`text-[11px] font-bold ${
                      status === 'paid'
                        ? 'text-brand-700'
                        : exempt
                          ? 'text-amber-700'
                          : 'text-slate-400'
                    }`}
                  >
                    {status === 'paid' ? 'PAID' : exempt ? 'EXEMPT' : 'DUE'}
                  </span>
                </button>
              )
            })}
          </div>

          <div className="card flex items-center justify-between gap-3 p-3">
            <div className="text-xs text-slate-500">
              <b className="text-slate-800">
                {monthPaid.length}/{active.length}
              </b>{' '}
              paid · {inrExact(monthCollected)} collected
            </div>
            <button
              type="button"
              className="btn-secondary px-3 py-1.5 text-xs"
              onClick={onMarkAllPaid}
              disabled={busy || monthDue.length === 0}
            >
              Mark all paid
            </button>
          </div>

          <p className="text-center text-[11px] text-slate-400">
            Tap a member to mark paid or unpaid. Winner-exempt months are skipped.
          </p>
        </div>
      ) : null}

      {tab === 'reports' ? (
        <div className="space-y-3">
          <ReportButton
            icon={<FileText size={18} />}
            title="Fund summary"
            subtitle="Members, collections, earnings"
            onClick={() => pdfFundSummary(reportData)}
          />
          <ReportButton
            icon={<Wallet size={18} />}
            title="Organizer earnings"
            subtitle="Month-wise bids and income"
            onClick={() => pdfOrganizerReport(reportData)}
          />
          <ReportButton
            icon={<Download size={18} />}
            title="Collection ledger"
            subtitle="Who paid which month"
            onClick={() => pdfFundLedger(reportData)}
          />

          <div className="card space-y-3 p-4">
            <SectionTitle title="Monthly statement" />
            <div className="flex gap-2">
              <select
                className="input"
                value={statementMonth}
                onChange={(e) => setStatementMonth(Number(e.target.value))}
              >
                {Array.from({ length: fund.tenureMonths }, (_, i) => i + 1).map(
                  (m) => (
                    <option key={m} value={m}>
                      Month {m}
                    </option>
                  ),
                )}
              </select>
              <button
                type="button"
                className="btn-primary shrink-0 px-3"
                onClick={() => pdfMonthlyStatement(reportData, statementMonth)}
              >
                PDF
              </button>
            </div>
          </div>

          <div className="card space-y-3 p-4">
            <SectionTitle title="Member passbook" />
            <div className="flex gap-2">
              <select
                className="input"
                value={passbookMember}
                onChange={(e) => setPassbookMember(e.target.value)}
              >
                <option value="">Select member</option>
                {active.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </select>
              <button
                type="button"
                className="btn-primary shrink-0 px-3"
                disabled={!passbookMember}
                onClick={() => pdfMemberPassbook(reportData, passbookMember)}
              >
                PDF
              </button>
            </div>
          </div>

          <p className="text-center text-[11px] text-slate-400">
            PDFs download to your phone&apos;s Downloads folder.
          </p>
        </div>
      ) : null}
    </div>
  )
}

function ReportButton({
  icon,
  title,
  subtitle,
  onClick,
}: {
  icon: ReactNode
  title: string
  subtitle: string
  onClick: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="card flex w-full items-center gap-3 p-3.5 text-left transition hover:ring-brand-200"
    >
      <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-bold text-slate-900">{title}</span>
        <span className="block text-[11px] text-slate-500">{subtitle}</span>
      </span>
      <Download size={16} className="text-slate-400" />
    </button>
  )
}
