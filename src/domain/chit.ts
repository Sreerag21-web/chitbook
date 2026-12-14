import { addMonths, format } from 'date-fns'
import type {
  Auction,
  AuctionMath,
  Fund,
  Member,
  MonthCellStatus,
  Payment,
} from './types'

export const round2 = (n: number): number =>
  Math.round((n + Number.EPSILON) * 100) / 100

/** Monthly subscription derived from the chit value and bidding months. */
export function emiFor(chitValue: number, tenureMonths: number): number {
  if (!chitValue || !tenureMonths) return 0
  return round2(chitValue / tenureMonths)
}

export function donationMonthsOf(
  fund: Pick<Fund, 'donationMonths' | 'fundType'>,
): number {
  if (fund.fundType === 'temple') return Math.max(1, fund.donationMonths ?? 1)
  return Math.max(0, fund.donationMonths ?? 0)
}

/**
 * The 1-based month whose collection goes to the temple, or null for a
 * standard fund. Older temple funds default to month 1.
 */
export function donationMonthOf(
  fund: Pick<Fund, 'donationMonth' | 'fundType' | 'tenureMonths'>,
): number | null {
  if (fund.fundType !== 'temple') return null
  const last = Math.max(1, fund.tenureMonths)
  return Math.min(Math.max(1, fund.donationMonth ?? 1), last)
}

export function isDonationMonth(
  fund: Pick<Fund, 'donationMonth' | 'fundType' | 'tenureMonths'>,
  monthIndex: number,
): boolean {
  return donationMonthOf(fund) === monthIndex
}

export function bidMonthsOf(
  fund: Pick<Fund, 'bidMonths' | 'tenureMonths' | 'donationMonths' | 'fundType'>,
): number {
  if (fund.bidMonths) return fund.bidMonths
  return Math.max(1, fund.tenureMonths - donationMonthsOf(fund))
}

/** First month where bidding can happen. */
export function firstBidMonth(
  fund: Pick<Fund, 'donationMonth' | 'donationMonths' | 'fundType' | 'tenureMonths'>,
): number {
  return donationMonthOf(fund) === 1 ? 2 : 1
}

/** Collection handed to the temple in the donation month. */
export function templeDonationAmount(
  fund: Pick<Fund, 'memberCount' | 'emi' | 'fundType'>,
  memberCount: number = fund.memberCount,
): number {
  if (fund.fundType !== 'temple') return 0
  return round2(memberCount * fund.emi)
}

export function auctionDate(
  startDate: string,
  monthIndex: number,
  biddingDay: number,
): string {
  const base = new Date(`${startDate}T00:00:00`)
  const target = addMonths(base, monthIndex - 1)
  const lastDay = new Date(
    target.getFullYear(),
    target.getMonth() + 1,
    0,
  ).getDate()
  target.setDate(Math.min(Math.max(biddingDay, 1), lastDay))
  return format(target, 'yyyy-MM-dd')
}

/**
 * Core chit calculation for one month.
 *
 * pool       = EMIs actually collected this month
 * commission = organizer's percentage of the pool (optional, default 0)
 * payout     = pool - commission - winningBid
 * organizer  = winningBid + commission
 */
export function auctionMath(
  fund: Pick<
    Fund,
    | 'memberCount'
    | 'emi'
    | 'commissionPercent'
    | 'winnerPaysInWinningMonth'
  >,
  bid: number,
): AuctionMath {
  const contributors =
    fund.memberCount - (fund.winnerPaysInWinningMonth ? 0 : 1)
  const pool = round2(contributors * fund.emi)
  const commission = round2((pool * fund.commissionPercent) / 100)
  const safeBid = Math.max(0, round2(bid))
  const payout = round2(pool - commission - safeBid)
  return {
    contributors,
    pool,
    commission,
    bid: safeBid,
    payout,
    organizerIncome: round2(safeBid + commission),
  }
}

/** Members who have not won a completed auction yet. */
export function eligibleMembers(
  members: Member[],
  auctions: Auction[],
): Member[] {
  const winners = new Set(
    auctions
      .filter((a) => a.status === 'completed' && a.winnerMemberId)
      .map((a) => a.winnerMemberId as string),
  )
  return members.filter((m) => m.active && !winners.has(m.id))
}

export function pickLuckyDraw<T>(items: T[], rng: () => number = Math.random): T | null {
  if (items.length === 0) return null
  return items[Math.floor(rng() * items.length)] ?? null
}

/** Organizer first, then alphabetical — stable order for lists and forms. */
export function sortMembers(list: Member[]): Member[] {
  return [...list].sort((a, b) => {
    if (a.isOrganizer !== b.isOrganizer) return a.isOrganizer ? -1 : 1
    return a.name.localeCompare(b.name)
  })
}

export function completedAuctions(auctions: Auction[]): Auction[] {
  return auctions
    .filter((a) => a.status === 'completed')
    .sort((a, b) => a.monthIndex - b.monthIndex)
}

export function nextMonthIndex(fund: Fund, auctions: Auction[]): number {
  const done = new Set(completedAuctions(auctions).map((a) => a.monthIndex))
  for (let m = 1; m <= fund.tenureMonths; m += 1) {
    if (isDonationMonth(fund, m)) continue
    if (!done.has(m)) return m
  }
  return fund.tenureMonths + 1
}

export function organizerEarnings(auctions: Auction[]): number {
  return round2(
    completedAuctions(auctions).reduce(
      (sum, a) => sum + (a.organizerIncome ?? 0),
      0,
    ),
  )
}

export function winnerForMonth(
  auctions: Auction[],
  monthIndex: number,
): Auction | undefined {
  return auctions.find(
    (a) => a.monthIndex === monthIndex && a.status === 'completed',
  )
}

export function isMonthExempt(
  fund: Fund,
  auctions: Auction[],
  memberId: string,
  monthIndex: number,
): boolean {
  if (fund.winnerPaysInWinningMonth) return false
  const auction = winnerForMonth(auctions, monthIndex)
  return auction?.winnerMemberId === memberId
}

export function monthCellStatus(
  fund: Fund,
  auctions: Auction[],
  payments: Payment[],
  memberId: string,
  monthIndex: number,
): MonthCellStatus {
  if (isMonthExempt(fund, auctions, memberId, monthIndex)) return 'exempt'
  const paid = payments.some(
    (p) =>
      p.memberId === memberId &&
      p.monthIndex === monthIndex &&
      p.fundId === fund.id,
  )
  return paid ? 'paid' : 'due'
}

export interface MemberSummary {
  member: Member
  monthsPaid: number
  monthsDue: number
  totalPaid: number
  payoutReceived: number
  net: number
  wonMonth: number | null
}

export function memberSummary(
  fund: Fund,
  member: Member,
  auctions: Auction[],
  payments: Payment[],
): MemberSummary {
  const own = payments.filter(
    (p) => p.memberId === member.id && p.fundId === fund.id,
  )
  const totalPaid = round2(own.reduce((s, p) => s + p.amount, 0))
  const won = auctions.find(
    (a) => a.status === 'completed' && a.winnerMemberId === member.id,
  )
  const payoutReceived = round2(won?.payout ?? 0)
  let monthsPaid = 0
  let monthsDue = 0
  for (let m = 1; m <= fund.tenureMonths; m += 1) {
    if (isMonthExempt(fund, auctions, member.id, m)) continue
    const status = monthCellStatus(fund, auctions, payments, member.id, m)
    if (status === 'paid') monthsPaid += 1
    else monthsDue += 1
  }
  return {
    member,
    monthsPaid,
    monthsDue,
    totalPaid,
    payoutReceived,
    net: round2(payoutReceived - totalPaid),
    wonMonth: won?.monthIndex ?? null,
  }
}

export function fundCollected(fund: Fund, payments: Payment[]): number {
  return round2(
    payments
      .filter((p) => p.fundId === fund.id)
      .reduce((s, p) => s + p.amount, 0),
  )
}

export function uid(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID()
  }
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`
}
