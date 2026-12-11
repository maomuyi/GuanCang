import Foundation

@main struct Verify {
  static func main() {
    func instant(_ text: String) -> Date { ISO8601DateFormatter().date(from: text)! }
    let closed = instant("2026-12-05T00:00:00Z")
    let monthlyReview = MonthlyReview(now: closed)
    precondition(monthlyReview.date == "2026-12-15" && monthlyReview.days == 10)
    precondition(monthlyReview.qualified && monthlyReview.probability == Double(441) / 558 * 100)
    precondition(monthlyReview.positions.map(\.buy) == [1_000_000, 0, 0, 0])
    precondition(monthlyReview.positions[0].delta > 0 && monthlyReview.positions[1].delta < 0)
    precondition(MonthlyReview(now: closed, close: MonthlyReview.line).qualified)
    precondition(!MonthlyReview(now: closed, close: MonthlyReview.line + 0.01).qualified)
    precondition(!MonthlyReview(now: closed, close: .nan).usable)
    precondition(!MonthlyReview(now: closed, completed: false).usable)
    precondition(!MonthlyReview(now: closed.addingTimeInterval(-1)).usable)
    precondition(MonthlyReview(now: closed.addingTimeInterval(172_799)).usable)
    let expired = MonthlyReview(now: closed.addingTimeInterval(172_800))
    precondition(!expired.usable && expired.probability == nil && expired.positions.allSatisfy { $0.buy == 0 })
    precondition(MonthlyReview(now: instant("2026-12-15T15:59:59Z")).days == 0)
    let rollover = MonthlyReview(now: instant("2026-12-15T16:00:00Z"))
    precondition(rollover.date == "2027-01-15" && rollover.days == 30)

    precondition(Book.homeGroups.map(\.asset) == [.sp, .btc, .gold, .mainland])
    precondition(Book.homeGroups[0].positions[0].value == 34516.80)
    var contract = Book.lots[0]
    contract.symbol = "IC2612"
    precondition(HomeAsset(contract) == .futures)
    precondition(Book.holdingContribution(days: 7)?.total == 524.34)
    let month = Book.holdingContribution(days: 30)!
    precondition(month.total == 275.59 && month.rows.first?.name == "比特币")
    precondition(!month.rows.contains { $0.name == "账户费用" })
    let year = Book.holdingContribution(days: 360)!
    precondition(year.total == 3223.85)
    precondition(year.rows.first { $0.name == "纳斯达克 ETF" }?.amount == -121)
    precondition(year.rows.first { $0.name == "账户费用" }?.amount == -70)
    precondition(Book.holdingContribution(days: 0) == nil)
    let missing = Lot(name: "缺价", account: "", category: 0, bought: -7, cost: 1, marks: [], sale: nil)
    precondition(Book.holdingContribution(days: 7, lots: [missing], ledger: []) == nil)

    let outcomes = HoldingOutcomes([-2, 0, 6, 2])!
    precondition(outcomes.median == 1 && outcomes.positiveShare == 50 && outcomes.worst == -2 && outcomes.best == 6)
    let pathCheck = Trial.Result(values: [100,120,120,90,130], cash: 0, fees: 0)
    precondition(pathCheck.newHighMonths == 2 && abs(pathCheck.annualReturn! - 119.7) < 0.001)
    precondition(abs(pathCheck.calmar! - 119.7 / 25) < 0.001)
    precondition(Trial.Result(values: [100,110], cash: 0, fees: 0).calmar == nil)
    let alternating = Trial.Result(values: (0...12).map { $0.isMultiple(of: 2) ? 100 : 110 }, cash: 0, fees: 0)
    precondition(abs(alternating.sharpe! - sqrt(11.0) / 21) < 1e-8)
    precondition(Trial.Result(values: Array(repeating: 100, count: 13), cash: 0, fees: 0).sharpe == nil)
    precondition(Trial(start: 119, end: 120, feeBP: 5).run(true).sharpe == nil)
    precondition(RecoverySpan([1,2,3]) == nil)
    let recovery = RecoverySpan([100,100,80,90,100,99])!
    precondition(recovery.peak == 1 && recovery.low == 2 && recovery.recovery == 4)
    precondition(abs(recovery.depth + 20) < 0.0001)
    precondition(RecoverySpan([100,70,90])!.recovery == nil)
    let fullTrial = Trial(start: 0, end: 120, feeBP: 5)
    for months in [12,36,60] {
      let windows = fullTrial.rolling(months: months)
      precondition(windows.count == 121 - months)
      precondition(windows.last!.own == Trial(start: 120-months,end: 120,feeBP: 5).run(true).rate)
    }
    precondition(Set([-1.0, 0, 1].map(Marginalia.close)).count == 3)
    precondition(Marginalia.history(Book.start).contains("开卷"))
    precondition(!Marginalia.history(-1).contains("分红"))
    for plan in LadderRules.presets {
      let bytes = try! JSONEncoder().encode(plan)
      precondition(plan.valid && LadderRules.read(bytes) == plan)
      let gate = Gate(rules: plan)
      precondition(gate.required == Double(plan.lots * plan.reserve * 11600))
      precondition(gate.reviewForHoldings(plan.cap).contains("暂停加仓"))
    }
    precondition(!LadderRules(lots: 5, tiers: 3).valid)
    precondition(!LadderRules(entry: .nan).valid && !LadderRules(btc: 0).valid)
    precondition(LadderRules.read(Data([1])) == LadderRules())
    let custom = Gate(rules: LadderRules(entry: 4, btc: 99000, lots: 2))
    precondition(!custom.priceMet && custom.gap == 0)
    precondition(ExecutionReview(gate: custom, btc: 98000, receipt: nil).btcReached)
    var signal = Gate()
    precondition(signal.decision == "今天不用动" && signal.reason.contains("470"))
    signal.available = signal.required
    precondition(signal.decision.contains("人工复核"))
    signal.quote = 5.11
    precondition(signal.decision == "今天不用动" && signal.reason.contains("下跌"))
    signal.evaluated = false
    precondition(signal.decision.contains("收盘"))
    signal.quote = nil
    precondition(signal.decision.contains("报价"))
    signal.full = true
    precondition(signal.decision.contains("上限"))
    var ic = Gate()
    func review(_ price: Double, _ receipt: OrderReceipt? = nil) -> ExecutionReview {
      ExecutionReview(gate: ic, btc: price, receipt: receipt)
    }
    precondition(!review(72000).leadsWithBTC && review(72000).decision.contains("跳过") && review(72000).reason.contains("470,400"))
    precondition(review(60000).leadsWithBTC && review(60000).decision.contains("复核"))
    precondition(!review(59999, .partial).leadsWithBTC)
    ic.quote = 5.2
    precondition(review(90000).decision.contains("接近首档"))
    ic.quote = 6
    precondition(review(61000).decision == "接近观察价")
    precondition(review(61000).leadsWithBTC && !review(90000).leadsWithBTC)
    ic.quote = 5.10
    ic.available = ic.required
    precondition(!review(60000).leadsWithBTC && review(60000).btcReached)
    precondition(ic.reviewForHoldings(0).contains("人工复核"))
    precondition(ic.additionalBudgetNote.contains("预算已足"))
    precondition(Gate().additionalBudgetNote.contains("470"))
    precondition(ic.reviewForHoldings(4).contains("第 2 档"))
    precondition(ic.reviewForHoldings(8).contains("第 3 档"))
    precondition(ic.reviewForHoldings(12).contains("暂停加仓"))
    precondition(!review(.nan).leadsWithBTC)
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
    precondition(Posting.manual(date: Date(), kind: "入金", name: "", amount: "1.20")?.cents == 120)
    precondition(Posting.manual(date: Date(), kind: "买入", name: " ", amount: "1") == nil)
    precondition(Posting.manual(date: Date(), kind: "买入", name: "A,B", amount: "1")?.name == "A,B")
    precondition(Posting.money("0") == nil && Posting.money("1.234") == nil)
    precondition(archive.additions(to: archive).pages.isEmpty && archive.additions(to: archive).trades.isEmpty)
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
    precondition(dips[0].repairLabel == "未收复" && dips[1].repairLabel == "1 天")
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
    precondition(Comparison.episodes(sample).first?.recovery == 3)
    precondition(Comparison.episodes([0, 25, 0]).first?.repairLabel == "未收复")
    precondition(Comparison.episodes([0, 1, 2]).isEmpty)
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
    precondition(Comparison(days: 30).weakestMonth(against: 1).start == 0)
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
