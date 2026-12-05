import Foundation

typealias Obj = [String: Any]
func entries(_ rows: [Entry]) -> [Obj] { rows.map { ["name": $0.name, "amount": $0.amount] } }
var d = Obj()
d["quotes"] = quotes.map {
  [
    "name": $0.name, "symbol": $0.symbol, "session": $0.session, "cutoff": $0.cutoff,
    "price": $0.price, "change": $0.change,
  ] as Obj
}
d["sessions"] = quotes.enumerated().map { i, q in
  path(q.change, seed: i + 1).map { q.previous * (1 + $0 / 100) }
}
d["market"] = ReferenceMarket.history
d["daily"] = Comparison.annual
d["monthly"] = Trial.prices
d["dates"] = (Book.start...0).map(dateLabel)
d["months"] = (0...120).map(Trial.stamp)
d["history"] = Book.comparison(729)!
d["cash"] = Book.snapshots.map(\.cash)
d["equity"] = Book.snapshots.map(\.equity)
d["weights"] = Book.snapshots.map(\.weights)
d["profit"] = (Book.start...0).map(Book.rangeProfit)
d["intraday"] = path(Book.daily, seed: 3, count: 97)
d["lots"] = Book.lots.map { l in
  [
    "name": l.name, "account": l.account, "category": l.category, "start": l.bought + 729,
    "cost": l.cost, "values": (Book.start...0).map { l.value($0) ?? 0 },
    "exit": (l.exit?.day ?? 1) + 729, "net": l.netRealized ?? 0, "fee": l.exit?.fee ?? 0,
  ] as Obj
}
d["fills"] = FillRecord.all.map {
  [
    "name": $0.lot.name, "day": $0.day + 729, "sale": $0.sale, "price": $0.price ?? 0,
    "units": $0.lot.units ?? 0, "weight": $0.weight ?? 0,
  ] as Obj
}
d["ledger"] = Posting.ledger.map {
  ["name": $0.name, "date": $0.date, "kind": $0.kind, "amount": Double($0.cents) / 100] as Obj
}
d["marks"] = MemoryMark.all.map {
  ["day": $0.day + 729, "title": $0.title, "line": $0.line, "seal": $0.seal] as Obj
}
d["parts"] = Book.components.map(entries)
d["breakdown"] = entries(Book.breakdown)
d["contrib"] = entries(Book.contributions)
d["flow"] = Book.flow
d["gain"] = Book.gain
d["invested"] = Book.invested
d["today"] = Book.daily
d["rate"] = Book.dailyRate!
d["headline"] = Book.headline
print(
  "const D="
    + String(
      decoding: try JSONSerialization.data(withJSONObject: d, options: [.sortedKeys]), as: UTF8.self
    ) + ";")
