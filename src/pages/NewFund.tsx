import { useMemo, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { Info, Plus, Users } from 'lucide-react'
import { Field } from '../components/ui'
import { createFund, type MemberInput } from '../db/repo'
import { emiFor } from '../domain/chit'
import type { FundType } from '../domain/types'
import { inr, inrExact, todayISO } from '../lib/format'

const num = (s: string): number => {
  const n = Number(s.replace(/,/g, ''))
  return Number.isFinite(n) ? n : 0
}

function parseMembers(text: string): MemberInput[] {
  return text
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const [name, ...rest] = line.split(',')
      return {
        name: (name ?? '').trim(),
        phone: rest.join(',').trim(),
        isOrganizer: false,
      }
    })
    .filter((m) => m.name.length > 0)
}

export default function NewFund() {
  const navigate = useNavigate()
  const [fundType, setFundType] = useState<FundType>('standard')
  const [name, setName] = useState('')
  const [chitValue, setChitValue] = useState('500000')
  const [bidMonths, setBidMonths] = useState('12')
  const [donationMonth, setDonationMonth] = useState('1')
  const [memberCount, setMemberCount] = useState('12')
  const [startDate, setStartDate] = useState(todayISO())
  const [biddingDay, setBiddingDay] = useState('10')
  const [minBid, setMinBid] = useState('0')
  const [commission, setCommission] = useState('0')
  const [winnerPays, setWinnerPays] = useState(false)
  const [luckyDiscount, setLuckyDiscount] = useState('0')
  const [membersText, setMembersText] = useState('')
  const [includeOrganizer, setIncludeOrganizer] = useState(true)
  const [organizerName, setOrganizerName] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  const donationMonths = fundType === 'temple' ? 1 : 0
  const tenureMonths = num(bidMonths) + donationMonths
  const donationAt = Math.min(
    Math.max(1, num(donationMonth) || 1),
    Math.max(1, tenureMonths),
  )
  const emi = useMemo(
    () => emiFor(num(chitValue), num(bidMonths)),
    [chitValue, bidMonths],
  )
  const pool = useMemo(
    () => Math.round(num(memberCount) * emi * 100) / 100,
    [memberCount, emi],
  )
  const parsedMembers = useMemo(() => parseMembers(membersText), [membersText])

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setError('')

    if (!name.trim()) return setError('Give the fund a name.')
    if (num(chitValue) <= 0) return setError('Chit value must be greater than 0.')
    if (num(bidMonths) < 2) return setError('Tenure must be at least 2 months.')
    if (fundType === 'temple') {
      const dm = num(donationMonth)
      if (!Number.isInteger(dm) || dm < 1 || dm > tenureMonths)
        return setError(
          `Donation month must be between 1 and ${tenureMonths}.`,
        )
    }
    if (num(memberCount) < 2)
      return setError('There must be at least 2 members.')
    if (num(biddingDay) < 1 || num(biddingDay) > 31)
      return setError('Bidding day must be between 1 and 31.')
    if (num(commission) < 0 || num(commission) > 100)
      return setError('Commission must be between 0 and 100%.')
    if (includeOrganizer && !organizerName.trim())
      return setError('Enter your name or uncheck "I am also a member".')

    const members: MemberInput[] = [...parsedMembers]
    if (includeOrganizer) {
      members.unshift({
        name: organizerName.trim(),
        phone: '',
        isOrganizer: true,
      })
    }

    setSaving(true)
    try {
      const fund = await createFund({
        name,
        fundType,
        chitValue: num(chitValue),
        tenureMonths,
        donationMonths,
        donationMonth: fundType === 'temple' ? donationAt : 0,
        bidMonths: num(bidMonths),
        memberCount: num(memberCount),
        startDate,
        biddingDay: num(biddingDay),
        minBid: num(minBid),
        commissionPercent: num(commission),
        winnerPaysInWinningMonth: winnerPays,
        luckyDrawDiscount: num(luckyDiscount),
        members,
      })
      navigate(`/fund/${fund.id}`)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create the fund.')
      setSaving(false)
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4 pb-4">
      <div>
        <h1 className="text-xl font-black tracking-tight text-slate-900">
          New chit fund
        </h1>
        <p className="text-sm text-slate-500">
          Set the amount, tenure and bidding rules. You can change members later.
        </p>
      </div>

      <section className="card space-y-3.5 p-4">
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setFundType('standard')}
            className={`rounded-xl p-3 text-left ring-1 transition ${
              fundType === 'standard'
                ? 'bg-brand-50 ring-brand-300'
                : 'bg-white ring-slate-200'
            }`}
          >
            <span className="block text-[13px] font-bold text-slate-900">
              Standard chit
            </span>
            <span className="mt-0.5 block text-[11px] text-slate-500">
              Bidding every month
            </span>
          </button>
          <button
            type="button"
            onClick={() => setFundType('temple')}
            className={`rounded-xl p-3 text-left ring-1 transition ${
              fundType === 'temple'
                ? 'bg-brand-50 ring-brand-300'
                : 'bg-white ring-slate-200'
            }`}
          >
            <span className="block text-[13px] font-bold text-slate-900">
              Temple donation
            </span>
            <span className="mt-0.5 block text-[11px] text-slate-500">
              One month goes to temple
            </span>
          </button>
        </div>

        <Field label="Fund name">
          <input
            className="input"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Family chit 2027"
            autoFocus
          />
        </Field>

        <div className="grid grid-cols-2 gap-3">
          <Field label="Chit value (₹)">
            <input
              className="input"
              inputMode="numeric"
              value={chitValue}
              onChange={(e) => setChitValue(e.target.value)}
              placeholder="500000"
            />
          </Field>
          <Field
            label={fundType === 'temple' ? 'Bidding months' : 'Tenure (months)'}
          >
            <input
              className="input"
              inputMode="numeric"
              value={bidMonths}
              onChange={(e) => setBidMonths(e.target.value)}
              placeholder="12"
            />
          </Field>
        </div>

        {fundType === 'temple' ? (
          <>
            <Field
              label="Temple donation month"
              hint={`Between 1 and ${tenureMonths}`}
            >
              <input
                className="input"
                inputMode="numeric"
                value={donationMonth}
                onChange={(e) => setDonationMonth(e.target.value)}
                placeholder="1"
              />
            </Field>
            <p className="rounded-lg bg-amber-50 px-3 py-2 text-[11px] font-medium text-amber-800">
              Total tenure {tenureMonths} months. The month {donationAt}{' '}
              collection goes to the temple; the other {num(bidMonths)} months
              run bidding. Change this any time before creating the fund.
            </p>
          </>
        ) : null}

        <div className="grid grid-cols-2 gap-3">
          <Field label="Members" hint="Usually equals tenure">
            <input
              className="input"
              inputMode="numeric"
              value={memberCount}
              onChange={(e) => setMemberCount(e.target.value)}
              placeholder="12"
            />
          </Field>
          <Field label="Bidding day" hint="Day of every month">
            <input
              className="input"
              inputMode="numeric"
              value={biddingDay}
              onChange={(e) => setBiddingDay(e.target.value)}
              placeholder="10"
            />
          </Field>
        </div>

        <Field label="Start date">
          <input
            className="input"
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
          />
        </Field>

        <div className="rounded-xl bg-brand-50 p-3 ring-1 ring-brand-100">
          <div className="flex items-center justify-between text-sm">
            <span className="font-semibold text-brand-900">Monthly EMI</span>
            <span className="text-lg font-black text-brand-800">{inrExact(emi)}</span>
          </div>
          <div className="mt-1 flex items-center justify-between text-xs text-brand-800/80">
            <span>Pool collected each month</span>
            <span className="font-semibold">{inr(pool)}</span>
          </div>
          {fundType === 'temple' ? (
            <div className="mt-2 flex items-center justify-between border-t border-brand-200/70 pt-2 text-xs text-brand-900">
              <span>Temple donation (month {donationAt})</span>
              <span className="font-bold">{inrExact(pool)}</span>
            </div>
          ) : null}
        </div>
      </section>

      <section className="card space-y-3.5 p-4">
        <div className="flex items-center gap-2">
          <Info size={16} className="text-brand-700" />
          <h2 className="text-sm font-bold text-slate-800">Bidding rules</h2>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <Field label="Minimum bid (₹)" hint="Lowest accepted bid">
            <input
              className="input"
              inputMode="numeric"
              value={minBid}
              onChange={(e) => setMinBid(e.target.value)}
              placeholder="0"
            />
          </Field>
          <Field label="Commission (%)" hint="0 if you keep only bids">
            <input
              className="input"
              inputMode="decimal"
              value={commission}
              onChange={(e) => setCommission(e.target.value)}
              placeholder="0"
            />
          </Field>
        </div>

        <label className="flex items-start gap-3 rounded-xl bg-slate-50 p-3">
          <input
            type="checkbox"
            checked={winnerPays}
            onChange={(e) => setWinnerPays(e.target.checked)}
            className="mt-0.5 h-4 w-4 accent-brand-700"
          />
          <span className="text-xs text-slate-600">
            <span className="block text-[13px] font-semibold text-slate-800">
              Winner also pays EMI in the winning month
            </span>
            Leave off to deduct the winner&apos;s EMI from their payout.
          </span>
        </label>

        <Field
          label="Lucky draw discount (₹)"
          hint="Applied when nobody bids and the pot goes to a draw"
        >
          <input
            className="input"
            inputMode="numeric"
            value={luckyDiscount}
            onChange={(e) => setLuckyDiscount(e.target.value)}
            placeholder="0"
          />
        </Field>
      </section>

      <section className="card space-y-3.5 p-4">
        <div className="flex items-center gap-2">
          <Users size={16} className="text-brand-700" />
          <h2 className="text-sm font-bold text-slate-800">Members</h2>
        </div>

        <label className="flex items-center gap-3 rounded-xl bg-slate-50 p-3">
          <input
            type="checkbox"
            checked={includeOrganizer}
            onChange={(e) => setIncludeOrganizer(e.target.checked)}
            className="h-4 w-4 accent-brand-700"
          />
          <span className="text-[13px] font-semibold text-slate-800">
            I am also a member of this fund
          </span>
        </label>

        {includeOrganizer ? (
          <Field label="Your name">
            <input
              className="input"
              value={organizerName}
              onChange={(e) => setOrganizerName(e.target.value)}
              placeholder="Organizer name"
            />
          </Field>
        ) : null}

        <Field
          label="Other members"
          hint="One per line: Name, Phone (phone optional)"
        >
          <textarea
            className="input min-h-[110px] resize-y"
            value={membersText}
            onChange={(e) => setMembersText(e.target.value)}
            placeholder={'Ramesh, 98765 43210\nSuresh, 91234 56780\nLakshmi'}
          />
        </Field>

        {parsedMembers.length > 0 ? (
          <p className="text-[11px] font-semibold text-brand-700">
            {parsedMembers.length + (includeOrganizer ? 1 : 0)} members will be
            added now. {num(memberCount)} members expected.
          </p>
        ) : null}
      </section>

      {error ? (
        <p className="rounded-xl bg-red-50 px-3 py-2 text-sm font-medium text-red-700">
          {error}
        </p>
      ) : null}

      <button type="submit" className="btn-primary w-full" disabled={saving}>
        <Plus size={18} />
        {saving ? 'Creating…' : 'Create fund'}
      </button>
    </form>
  )
}
