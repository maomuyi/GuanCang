import Foundation

@main struct Verify {
  static func main() {
    precondition(Set([-1.0, 0, 1].map(Marginalia.close)).count == 3)
    precondition(Marginalia.history(Book.start).contains("开卷"))
    precondition(!Marginalia.history(-1).contains("分红"))
    var noteGate = Gate()
    precondition(Marginalia.plan(noteGate).contains("尚未到齐"))
    noteGate.available = noteGate.required
    precondition(Marginalia.plan(noteGate).contains("合约"))
    noteGate.quote = nil
    precondition(Marginalia.plan(noteGate).contains("确讯"))
    precondition(!AllocationItem(name: "边界", value: 0, weight: 25, target: 20).exceeds(5))
    precondition(Book.coveredCosts == Book.lots.count && FillRecord.all.count == 6)
    precondition(
      FillRecord.all.first!.sale && FillRecord.all.allSatisfy { $0.price != nil && $0.weight! > 0 })
    precondition(abs(Book.rangeProfit(-1) - Book.daily) < 0.001)
    for n in [12, 36, 60, 120] {
      let t = Trial(start: 120 - n, end: 120, feeBP: 5)
      precondition(t.windows.count == n - 11)
      for ladder in [true, false] {
        let r = t.run(ladder)
        precondition(
          r.values.count == n + 1 && r.cash >= 0 && r.fees > 0 && r.drawdown <= 0
            && r.volatility > 0)
        precondition(Trial(start: 120 - n, end: 120, feeBP: 0).run(ladder).end >= r.end)
      }
    }
    let years = Almanac.years.map(Almanac.init)
    precondition(years.reduce(0) { $0 + $1.days } == 730)
    precondition(abs(years.reduce(0) { $0 + $1.profit } - Book.gain) < 0.01)
    precondition(
      abs((years.reduce(1.0) { $0 * (1 + $1.rate / 100) } - 1) * 100 - Book.lifetimeRate!)
        < 0.000001)
    for y in years {
      let months = Almanac.months(y.key).map(Almanac.init)
      precondition(abs(months.reduce(0) { $0 + $1.profit } - y.profit) < 0.01)
      precondition(y.drawdown <= 0 && y.marks.allSatisfy { (y.first...y.last).contains($0.day) })
    }
    let csv = Posting.header + "\n2026-12-04,分红,黄金,3.20"
    let entries = try! Posting.parse(Data(csv.utf8))
    precondition(entries.first?.cents == 320)
    precondition(
      (try? Posting.parse(Data(csv.replacingOccurrences(of: "12-04", with: "02-30").utf8))) == nil)
    let archive = Archive(version: 1, pages: [Page(body: "记")], trades: entries)
    let restored = try! Archive.decode(JSONEncoder().encode(archive))
    precondition(restored.pages.first?.body == "记" && restored.trades == entries)
    let folder = FileManager.default.temporaryDirectory.appending(path: UUID().uuidString)
    defer { try? FileManager.default.removeItem(at: folder) }
    let journal = folder.appending(path: "journal")
    let file = folder.appending(path: "trades")
    _ = try! restored.merge(journal: journal, file: file)
    _ = try! restored.merge(journal: journal, file: file)
    let saved = try! LocalFiles.read(Page.self, journal)
    let trades = try! LocalFiles.read(Posting.self, file)
    precondition(saved.count == 1 && trades == entries)
    precondition((try? Archive.decode(Data("{}".utf8))) == nil)
    let dips = Comparison.episodes([0, 10, 5, 10, 11, -3, 0])
    precondition(
      dips.count == 2 && dips[0].peak == 4 && dips[0].bottom == 5 && dips[0].recovery == nil)
    precondition(dips[1].recovery == 3 && Comparison.episodes([0, 0, 1]).isEmpty)
    precondition(signed(-0.00000001) == "0.00" && signed(0.00000001) == "0.00")
    precondition(abs(Book.daily - Book.contributions.reduce(0) { $0 + $1.amount }) < 0.001)
    precondition(abs(Book.gain - 12365) < 0.001 && abs(Book.equity - 107865) < 0.001)
    precondition(dateLabel(0) == "2026.12.04")
    for day in -729...0 {
      let snapshot = Book.snapshot(day)
      let held = snapshot.positions.reduce(0) { $0 + $1.amount }
      precondition(abs(snapshot.equity - held - snapshot.cash) < 0.001)
      let cashIncomeAndFees = Book.events.filter {
        $0.day <= day && ($0.kind == .distribution || $0.kind == .fee)
      }.reduce(0) { $0 + $1.amount }
      let priceGains = Book.lots.filter { $0.bought <= day }.reduce(0.0) { total, lot in
        total + (lot.value(day) ?? lot.exit!.proceeds!) - lot.cost
      }
      precondition(abs(snapshot.equity - Book.invested - cashIncomeAndFees - priceGains) < 0.001)
      let positions = Book.weights(day)
      precondition(abs(positions.reduce(0, +) - 100) < 0.001 && positions.allSatisfy { $0 >= 0 })
    }
    for days in [30, 90, 365] {
      let curves = Comparison(days: days).curves
      precondition(
        curves.allSatisfy { $0.count == days + 1 && $0.first == 0 && Comparison.drawdown($0) <= 0 })
    }
    precondition(Book.income == 1226)
    let sample = [0.0, 25, 0, 25]
    precondition(abs(Comparison.drawdown(sample) + 20) < 0.00001)
    precondition(Comparison(days: 3).recoveryNote(sample).contains("2026.12.04 收复前高"))
    precondition(Comparison(days: 2).recoveryNote([0, 25, 0]).contains("尚未收复"))
    precondition(Comparison(days: 2).recoveryNote([0, 1, 2]).contains("没有回撤"))
    let annual = Comparison(days: 365).curves.map { $0.last! }
    precondition(number(annual[0] - annual[1]) == "4.40" && number(annual[2] - annual[0]) == "1.50")
    precondition(TriggerDistance(price: 100, limit: 95).state == "接近")
    precondition(TriggerDistance(price: 100, limit: 94).state == "尚远")
    precondition(TriggerDistance(price: 72000, limit: 60000).detail.contains("16.67"))
    var gate = Gate()
    precondition(gate.quote == 4.92 && gate.threshold == 5.10 && gate.priceState == "已到")
    precondition(gate.gap == 470400 && gate.status == "价格已到，预算不足")
    gate.quote = nil
    precondition(gate.status == "报价待核实")
    gate.quote = 5.10
    gate.evaluated = false
    precondition(gate.status == "等待收盘复核")
    gate.evaluated = true
    gate.available = gate.required
    precondition(gate.status == "待确认合约与规则")
    precondition(Book.profit(open: 100000, close: 151600, external: 50000) == 1600)
    precondition(CashEvent(day: 0, kind: .transfer, name: "账户间转入", amount: 50000).external == 0)
    precondition(abs(Book.breakdown.reduce(0) { $0 + $1.amount } - Book.gain) < 0.001)
    precondition(
      Book.snapshot(-115).positions.count == 5 && Book.snapshot(-114).positions.count == 4)
    precondition(Book.lots.last?.netRealized == -121)
    for filled in [false, true] {
      let lot = Lot(
        name: "样本", account: "样本", category: 0, bought: -1, cost: 10, marks: [10, 11],
        sale: .init(day: 0, proceeds: nil, fee: nil, filled: filled))
      if filled { precondition(Book.replay(day: 0, lots: [lot], events: []) == nil) }
      precondition((lot.exit != nil) == filled && lot.netRealized == nil)
    }
    for days in [1, 3, 5, 10, 30, 60, 360, 729] {
      let lines = Book.comparison(days)!
      precondition(lines.allSatisfy { $0.first == 0 && $0.count == days + 1 })
    }
    precondition(Book.comparison(1095) == nil && abs(Book.comparison(1)![1].last! - 0.30) < 0.0001)
    gate.full = true
    precondition(gate.status.contains("已满"))
    gate.full = false
    gate.quote = 5.30
    precondition(!gate.priceMet)
    precondition(OrderReceipt.cancelled.pending == 0 && OrderReceipt.cancelled.filled == 2)
    let fund = FundSeries(
      index: [100, 102, 104, 103], observations: [0: 1, 2: 1.05], confirmed: true)
    precondition(fund.value(at: 1) == .estimated(1.02, from: 0))
    precondition(fund.value(at: 2) == .reported(1.05))
    precondition(fund.value(at: 3) == .estimated(1.05 * 103 / 104, from: 2))
    precondition(
      FundSeries(index: [100, 102], observations: [0: 1], confirmed: false).value(at: 1) == .unknown
    )
    let deposit = CashEvent(
      day: 0, kind: .external, name: "盘后入金", amount: 50000, equityBeforeFlow: 101600)
    precondition(
      abs(Book.returnFactor(open: 100000, close: 151600, flows: [deposit])! - 1.016) < 0.00001)
    let unknown = CashEvent(day: 0, kind: .external, name: "时点不明", amount: 50000)
    precondition(Book.returnFactor(open: 100000, close: 151600, flows: [unknown]) == nil)
    precondition(abs(Book.lifetimeRate! - Book.gain / Book.invested * 100) < 0.0001)
    let missingFee = Lot(
      name: "费用未核实", account: "样本", category: 0, bought: -1, cost: 10, marks: [10],
      sale: .init(day: 0, proceeds: 11, fee: nil, filled: true))
    precondition(missingFee.realized == 1 && missingFee.netRealized == nil)
    precondition(Book.replay(day: 0, lots: [missingFee], events: []) == nil)
    let withdrawal = CashEvent(
      day: 0, kind: .external, name: "出金", amount: -500, equityBeforeFlow: 1100)
    precondition(
      abs(Book.returnFactor(open: 1000, close: 660, flows: [withdrawal])! - 1.21) < 0.00001)
    precondition(Comparison(days: 30).worstWindow(against: 1).contains(dateLabel(-30)))
    for day in Book.start...0 {
      precondition(ReplayCalendar.offset(ReplayCalendar.date(day)) == day)
      let items = Book.instruments(day)
      precondition(abs(items.reduce(0) { $0 + $1.weight } - 100) < 0.001)
      precondition(abs(items.reduce(0) { $0 + $1.value } - Book.snapshot(day).equity) < 0.001)
    }
    precondition(Book.instrumentTargets.values.reduce(0, +) == 100)
    precondition(
      Book.instrumentTargets["标普 500 ETF"]! + Book.instrumentTargets["中证 500 ETF"]!
        == Book.targets[0])
    precondition(abs(Book.cumulativeProfit(0) - Book.gain) < 0.001)
    precondition(Book.instruments(0).filter { $0.exceeds(3) }.map(\.name) == ["比特币"])
    for market in ReferenceMarket.allCases {
      precondition(market.prices.count == Book.snapshots.count)
      precondition(abs(Book.relative(market.prices, days: 1).last! - market.quote.change) < 0.00001)
      precondition(Book.relative(market.prices, days: 365).count == 366)
    }
    print("Ledger, 730 allocations, comparison windows and execution gates passed.")
  }
}
