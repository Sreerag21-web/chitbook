import { describe, expect, it } from 'vitest'
import {
  auctionDate,
  auctionMath,
  bidMonthsOf,
  eligibleMembers,
  emiFor,
  firstBidMonth,
  isDonationMonth,
  memberSummary,
  nextMonthIndex,
  pickLuckyDraw,
  round2,
  templeDonationAmount,
} from './chit'
import type { Auction, Fund, Member, Payment } from './types'

const member = (id: string, active = true): Member => ({
  id,
  fundId: 'f1',
  name: id,
  phone: '',
  isOrganizer: false,
  active,
  createdAt: '2026-01-01',
})

const baseFund: Fund = {
  id: 'f1',
  name: 'Test',
  chitValue: 500000,
  tenureMonths: 12,
  memberCount: 12,
  emi: emiFor(500000, 12),
  startDate: '2026-01-01',
  biddingDay: 10,
  minBid: 0,
  commissionPercent: 0,
  winnerPaysInWinningMonth: true,
  luckyDrawDiscount: 0,
  organizerIsMember: false,
  status: 'active',
  createdAt: '2026-01-01',
}

describe('emiFor', () => {
  it('splits 5 lakh over 12 months', () => {
    expect(emiFor(500000, 12)).toBe(41666.67)
  })
  it('handles zero tenure', () => {
    expect(emiFor(500000, 0)).toBe(0)
  })
})

describe('auctionMath', () => {
  it('subtracts the winning bid from the pool', () => {
    const m = auctionMath(baseFund, 40000)
    expect(m.pool).toBe(500000.04)
    expect(m.payout).toBe(460000.04)
    expect(m.organizerIncome).toBe(40000)
  })

  it('excludes the winner EMI when the winner does not pay that month', () => {
    const m = auctionMath(
      { ...baseFund, winnerPaysInWinningMonth: false },
      40000,
    )
    expect(m.contributors).toBe(11)
    expect(m.pool).toBe(round2(11 * 41666.67))
    expect(m.payout).toBe(round2(11 * 41666.67 - 40000))
  })

  it('adds the organizer commission percentage', () => {
    const m = auctionMath({ ...baseFund, commissionPercent: 2 }, 10000)
    expect(m.commission).toBe(round2(500000.04 * 0.02))
    expect(m.payout).toBe(round2(500000.04 - 10000 - m.commission))
    expect(m.organizerIncome).toBe(round2(10000 + m.commission))
  })

  it('never lets the payout go negative', () => {
    const m = auctionMath(baseFund, 900000)
    expect(m.payout).toBeLessThan(0)
  })
})

describe('auctionDate', () => {
  it('uses the bidding day each month', () => {
    expect(auctionDate('2026-01-15', 1, 10)).toBe('2026-01-10')
    expect(auctionDate('2026-01-15', 2, 10)).toBe('2026-02-10')
  })
  it('clamps day 31 to the month length', () => {
    expect(auctionDate('2026-01-01', 2, 31)).toBe('2026-02-28')
  })
})

describe('eligibleMembers', () => {
  const members = [member('a'), member('b'), member('c')]
  const auctions: Auction[] = [
    {
      id: 'x',
      fundId: 'f1',
      monthIndex: 1,
      scheduledDate: '2026-01-10',
      status: 'completed',
      winnerMemberId: 'b',
    },
  ]

  it('drops past winners and inactive members', () => {
    const list = eligibleMembers([...members, member('d', false)], auctions)
    expect(list.map((m) => m.id).sort()).toEqual(['a', 'c'])
  })
})

describe('pickLuckyDraw', () => {
  it('returns a member deterministically with a fixed rng', () => {
    const picked = pickLuckyDraw(['a', 'b', 'c'], () => 0.5)
    expect(picked).toBe('b')
  })
  it('returns null when nobody is eligible', () => {
    expect(pickLuckyDraw([])).toBeNull()
  })
})

describe('memberSummary', () => {  it('computes paid months, payout and net position', () => {
    const auctions: Auction[] = [
      {
        id: 'x',
        fundId: 'f1',
        monthIndex: 1,
        scheduledDate: '2026-01-10',
        status: 'completed',
        winnerMemberId: 'a',
        payout: 460000,
      },
    ]
    const payments: Payment[] = [
      {
        id: 'p1',
        fundId: 'f1',
        memberId: 'a',
        monthIndex: 1,
        amount: 41666.67,
        paidAt: '2026-01-05',
        mode: 'cash',
      },
      {
        id: 'p2',
        fundId: 'f1',
        memberId: 'a',
        monthIndex: 2,
        amount: 41666.67,
        paidAt: '2026-02-05',
        mode: 'cash',
      },
    ]
    const summary = memberSummary(baseFund, member('a'), auctions, payments)
    expect(summary.totalPaid).toBe(83333.34)
    expect(summary.payoutReceived).toBe(460000)
    expect(summary.monthsPaid).toBe(2)
    expect(summary.monthsDue).toBe(10)
    expect(summary.wonMonth).toBe(1)
    expect(summary.net).toBe(round2(460000 - 83333.34))
  })
})

describe('temple donation fund', () => {
  const templeFund: Fund = {
    ...baseFund,
    fundType: 'temple',
    tenureMonths: 13,
    donationMonths: 1,
    bidMonths: 12,
    emi: emiFor(500000, 12),
  }

  it('keeps the EMI based on bidding months', () => {
    expect(templeFund.emi).toBe(41666.67)
  })

  it('starts bidding in month 2', () => {
    expect(firstBidMonth(templeFund)).toBe(2)
    expect(nextMonthIndex(templeFund, [])).toBe(2)
  })

  it('moves to month 3 after month 2 is completed', () => {
    const auctions: Auction[] = [
      {
        id: 'x',
        fundId: 'f1',
        monthIndex: 2,
        scheduledDate: '2026-02-10',
        status: 'completed',
        winnerMemberId: 'a',
      },
    ]
    expect(nextMonthIndex(templeFund, auctions)).toBe(3)
  })

  it('donates the full first-month collection', () => {
    expect(templeDonationAmount(templeFund, 12)).toBe(
      round2(12 * 41666.67),
    )
  })

  it('counts the donation month as a payable month', () => {
    const s = memberSummary(templeFund, member('a'), [], [])
    expect(s.monthsDue).toBe(13)
  })

  it('creates no donation for a standard fund', () => {
    expect(templeDonationAmount(baseFund, 12)).toBe(0)
  })
})

describe('temple fund with a later donation month', () => {
  const lateDonation: Fund = {
    ...baseFund,
    fundType: 'temple',
    tenureMonths: 13,
    donationMonths: 1,
    donationMonth: 2,
    bidMonths: 12,
    emi: emiFor(500000, 12),
  }

  it('bids in month 1 because month 2 is donated', () => {
    expect(firstBidMonth(lateDonation)).toBe(1)
    expect(nextMonthIndex(lateDonation, [])).toBe(1)
  })

  it('skips the donation month after month 1 is completed', () => {
    const auctions: Auction[] = [
      {
        id: 'a1',
        fundId: 'f1',
        monthIndex: 1,
        scheduledDate: '2026-01-10',
        status: 'completed',
        winnerMemberId: 'a',
      },
    ]
    expect(nextMonthIndex(lateDonation, auctions)).toBe(3)
  })

  it('marks only the chosen month as the donation month', () => {
    expect(isDonationMonth(lateDonation, 1)).toBe(false)
    expect(isDonationMonth(lateDonation, 2)).toBe(true)
    expect(isDonationMonth(lateDonation, 3)).toBe(false)
  })

  it('keeps 12 bidding months in a 13 month tenure', () => {
    expect(bidMonthsOf(lateDonation)).toBe(12)
    expect(templeDonationAmount(lateDonation, 12)).toBe(
      round2(12 * 41666.67),
    )
  })
})
