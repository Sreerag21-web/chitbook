import { auctionDate, auctionMath, bidMonthsOf, emiFor, uid } from '../domain/chit'
import type {
  Auction,
  Bid,
  Fund,
  FundType,
  Member,
  Payment,
  PaymentMode,
} from '../domain/types'
import { db } from './db'

export interface MemberInput {
  name: string
  phone: string
  isOrganizer: boolean
}

export interface NewFundInput {
  name: string
  fundType: FundType
  chitValue: number
  tenureMonths: number
  donationMonths: number
  donationMonth: number
  bidMonths: number
  memberCount: number
  startDate: string
  biddingDay: number
  minBid: number
  commissionPercent: number
  winnerPaysInWinningMonth: boolean
  luckyDrawDiscount: number
  members: MemberInput[]
}

export async function createFund(input: NewFundInput): Promise<Fund> {
  const fund: Fund = {
    id: uid(),
    name: input.name.trim(),
    fundType: input.fundType,
    chitValue: input.chitValue,
    tenureMonths: input.tenureMonths,
    donationMonths: input.donationMonths,
    donationMonth: input.donationMonth,
    bidMonths: input.bidMonths,
    memberCount: input.memberCount,
    emi: emiFor(input.chitValue, input.bidMonths),
    startDate: input.startDate,
    biddingDay: input.biddingDay,
    minBid: input.minBid,
    commissionPercent: input.commissionPercent,
    winnerPaysInWinningMonth: input.winnerPaysInWinningMonth,
    luckyDrawDiscount: input.luckyDrawDiscount,
    organizerIsMember: input.members.some((m) => m.isOrganizer),
    status: 'active',
    createdAt: new Date().toISOString(),
  }

  await db.transaction('rw', db.funds, db.members, async () => {
    await db.funds.add(fund)
    const members: Member[] = input.members
      .filter((m) => m.name.trim())
      .map((m) => ({
        id: uid(),
        fundId: fund.id,
        name: m.name.trim(),
        phone: m.phone.trim(),
        isOrganizer: m.isOrganizer,
        active: true,
        createdAt: new Date().toISOString(),
      }))
    if (members.length) await db.members.bulkAdd(members)
  })

  return fund
}

export async function deleteFund(fundId: string): Promise<void> {
  await db.transaction(
    'rw',
    [db.funds, db.members, db.auctions, db.bids, db.payments],
    async () => {
      await db.payments.where('fundId').equals(fundId).delete()
      await db.bids.where('fundId').equals(fundId).delete()
      await db.auctions.where('fundId').equals(fundId).delete()
      await db.members.where('fundId').equals(fundId).delete()
      await db.funds.delete(fundId)
    },
  )
}

export async function addMember(
  fundId: string,
  input: MemberInput,
): Promise<void> {
  const member: Member = {
    id: uid(),
    fundId,
    name: input.name.trim(),
    phone: input.phone.trim(),
    isOrganizer: input.isOrganizer,
    active: true,
    createdAt: new Date().toISOString(),
  }
  await db.members.add(member)
}

export async function removeMember(member: Member): Promise<void> {
  const won = await db.auctions
    .where('fundId')
    .equals(member.fundId)
    .filter((a) => a.winnerMemberId === member.id)
    .count()
  if (won > 0) {
    throw new Error('This member has already won an auction and cannot be removed.')
  }
  await db.transaction('rw', db.members, db.payments, async () => {
    await db.payments.where('memberId').equals(member.id).delete()
    await db.members.delete(member.id)
  })
}

export async function togglePayment(
  fund: Fund,
  memberId: string,
  monthIndex: number,
  mode: PaymentMode = 'cash',
): Promise<boolean> {
  const existing = await db.payments
    .filter(
      (p) =>
        p.fundId === fund.id &&
        p.memberId === memberId &&
        p.monthIndex === monthIndex,
    )
    .first()

  if (existing) {
    await db.payments.delete(existing.id)
    return false
  }

  const payment: Payment = {
    id: uid(),
    fundId: fund.id,
    memberId,
    monthIndex,
    amount: fund.emi,
    paidAt: new Date().toISOString(),
    mode,
  }
  await db.payments.add(payment)
  return true
}

export interface AuctionInput {
  fund: Fund
  monthIndex: number
  winner: Member
  bid: number
  bids: { memberId: string; amount: number }[]
  isLuckyDraw: boolean
  notes?: string
}

export async function completeAuction(input: AuctionInput): Promise<Auction> {
  const { fund, monthIndex, winner, bid, bids, isLuckyDraw } = input
  const math = auctionMath(fund, bid)
  const auction: Auction = {
    id: uid(),
    fundId: fund.id,
    monthIndex,
    scheduledDate: auctionDate(fund.startDate, monthIndex, fund.biddingDay),
    status: 'completed',
    winnerMemberId: winner.id,
    winningBid: math.bid,
    isLuckyDraw,
    pool: math.pool,
    commission: math.commission,
    payout: math.payout,
    organizerIncome: math.organizerIncome,
    completedAt: new Date().toISOString(),
    notes: input.notes,
  }

  await db.transaction('rw', db.auctions, db.bids, db.funds, async () => {
    await db.auctions.add(auction)
    const rows: Bid[] = bids
      .filter((b) => b.amount > 0)
      .map((b) => ({
        id: uid(),
        fundId: fund.id,
        auctionId: auction.id,
        memberId: b.memberId,
        amount: b.amount,
        createdAt: new Date().toISOString(),
      }))
    if (rows.length) await db.bids.bulkAdd(rows)
    const completed = await db.auctions
      .where('fundId')
      .equals(fund.id)
      .filter((a) => a.status === 'completed')
      .count()
    if (completed >= bidMonthsOf(fund)) {
      await db.funds.update(fund.id, { status: 'completed' })
    }
  })

  return auction
}

export interface BackupFile {
  app: 'chitbook'
  version: 1
  exportedAt: string
  funds: Fund[]
  members: Member[]
  auctions: Auction[]
  bids: Bid[]
  payments: Payment[]
}

export async function exportBackup(): Promise<BackupFile> {
  return {
    app: 'chitbook',
    version: 1,
    exportedAt: new Date().toISOString(),
    funds: await db.funds.toArray(),
    members: await db.members.toArray(),
    auctions: await db.auctions.toArray(),
    bids: await db.bids.toArray(),
    payments: await db.payments.toArray(),
  }
}

export async function importBackup(data: BackupFile): Promise<void> {
  if (data.app !== 'chitbook' || !Array.isArray(data.funds)) {
    throw new Error('Not a valid ChitBook backup file.')
  }
  await db.transaction(
    'rw',
    [db.funds, db.members, db.auctions, db.bids, db.payments],
    async () => {
      await Promise.all([
        db.funds.clear(),
        db.members.clear(),
        db.auctions.clear(),
        db.bids.clear(),
        db.payments.clear(),
      ])
      await db.funds.bulkPut(data.funds ?? [])
      await db.members.bulkPut(data.members ?? [])
      await db.auctions.bulkPut(data.auctions ?? [])
      await db.bids.bulkPut(data.bids ?? [])
      await db.payments.bulkPut(data.payments ?? [])
    },
  )
}

export async function wipeAll(): Promise<void> {
  await db.transaction(
    'rw',
    [db.funds, db.members, db.auctions, db.bids, db.payments],
    async () => {
      await Promise.all([
        db.funds.clear(),
        db.members.clear(),
        db.auctions.clear(),
        db.bids.clear(),
        db.payments.clear(),
      ])
    },
  )
}
