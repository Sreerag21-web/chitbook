import Dexie, { type Table } from 'dexie'
import type { Auction, Bid, Fund, Member, Payment } from '../domain/types'

export class ChitDB extends Dexie {
  funds!: Table<Fund, string>
  members!: Table<Member, string>
  auctions!: Table<Auction, string>
  bids!: Table<Bid, string>
  payments!: Table<Payment, string>

  constructor() {
    super('chitbook')
    this.version(1).stores({
      funds: 'id, status, createdAt',
      members: 'id, fundId, name, [fundId+active]',
      auctions: 'id, fundId, monthIndex, [fundId+monthIndex]',
      bids: 'id, fundId, auctionId, memberId',
      payments: 'id, fundId, memberId, monthIndex, [fundId+monthIndex]',
    })
  }
}

export const db = new ChitDB()
