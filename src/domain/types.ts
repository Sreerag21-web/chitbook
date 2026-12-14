export type FundStatus = 'active' | 'completed'
export type AuctionStatus = 'pending' | 'completed'
export type PaymentMode = 'cash' | 'upi' | 'bank' | 'other'
/**
 * standard - bidding every month
 * temple   - one donation month first, then bidding
 */
export type FundType = 'standard' | 'temple'

export interface Fund {
  id: string
  name: string
  fundType?: FundType
  chitValue: number
  /** Total months the fund runs, including the donation month. */
  tenureMonths: number
  /** Number of donation months (1 for a temple fund). */
  donationMonths?: number
  /** Which month (1-based) is donated to the temple. Defaults to 1. */
  donationMonth?: number
  /** Months available for bidding (tenure minus donation months). */
  bidMonths?: number
  memberCount: number
  /** Monthly subscription each member pays. */
  emi: number
  /** yyyy-MM-dd */
  startDate: string
  /** Day of month the bidding happens (1-31, clamped to month length). */
  biddingDay: number
  /** Minimum acceptable bid (discount), in rupees. */
  minBid: number
  /** Optional organizer commission on the monthly pool, in percent. */
  commissionPercent: number
  /** If false, the winner skips their own EMI in the month they win. */
  winnerPaysInWinningMonth: boolean
  /** Discount applied when nobody bids and the pot goes to a lucky draw. */
  luckyDrawDiscount: number
  organizerIsMember: boolean
  status: FundStatus
  createdAt: string
  notes?: string
}

export interface Member {
  id: string
  fundId: string
  name: string
  phone: string
  isOrganizer: boolean
  active: boolean
  createdAt: string
}

export interface Auction {
  id: string
  fundId: string
  /** 1-based month of the tenure. */
  monthIndex: number
  scheduledDate: string
  status: AuctionStatus
  winnerMemberId?: string
  winningBid?: number
  isLuckyDraw?: boolean
  pool?: number
  commission?: number
  payout?: number
  organizerIncome?: number
  completedAt?: string
  notes?: string
}

export interface Bid {
  id: string
  fundId: string
  auctionId: string
  memberId: string
  amount: number
  createdAt: string
}

export interface Payment {
  id: string
  fundId: string
  memberId: string
  monthIndex: number
  amount: number
  paidAt: string
  mode: PaymentMode
  note?: string
}

export interface AuctionMath {
  contributors: number
  pool: number
  commission: number
  bid: number
  payout: number
  organizerIncome: number
}

export type MonthCellStatus = 'paid' | 'due' | 'exempt'
