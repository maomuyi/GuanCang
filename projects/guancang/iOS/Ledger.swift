import Foundation

func number(_ x: Double) -> String {
  x.formatted(.number.locale(Locale(identifier: "en_US")).precision(.fractionLength(2)))
}
func signed(_ x: Double, money: Bool = false) -> String {
  let magnitude = number(abs(x))
  let sign = magnitude == "0.00" ? "" : (x < 0 ? "−" : "+")
  return sign + (money ? "$" : "") + magnitude
}
func dateLabel(_ offset: Int) -> String {
  return dayFormatter.string(
    from: Date(timeIntervalSince1970: 1_796_342_400 + Double(offset * 86400)))
}
private let dayFormatter: DateFormatter = {
  let formatter = DateFormatter()
  formatter.locale = Locale(identifier: "en_US_POSIX")
  formatter.timeZone = TimeZone(secondsFromGMT: 0)
  formatter.dateFormat = "yyyy.MM.dd"
  return formatter
}()
struct Quote {
  let name, symbol, session: String
  let price, change: Double
  var cutoff: String {
    switch symbol {
    case "BTC": return "12/04 23:59 北京 · 全天交易"
    case "S&P 500": return "12/03 16:00 纽约 · 收盘"
    case "CSI 500": return "12/04 15:00 上海 · 收盘"
    default: return "12/03 17:00 纽约 · 日切"
    }
  }
  var previous: Double { price / (1 + change / 100) }
}
let quotes = [
  Quote(name: "比特币", symbol: "BTC", session: "全天 · 美元", price: 98241.60, change: 1.20),
  Quote(name: "标普 500", symbol: "S&P 500", session: "美股收盘 · 点", price: 6032.38, change: 0.30),
  Quote(name: "黄金", symbol: "XAU/USD", session: "现货 · 美元每盎司", price: 2641.52, change: -0.20),
  Quote(name: "中证 500", symbol: "CSI 500", session: "沪深收盘 · 点", price: 5863.17, change: 0.55),
]
struct Entry {
  let name: String
  let amount: Double
  init(_ name: String, _ amount: Double) {
    self.name = name
    self.amount = amount
  }
}
struct Lot {
  let name: String
  let account: String
  let category: Int
  let bought: Int
  let cost: Double
  let marks: [Double]
  let sale: Sale?
  var symbol = ""
  var market = ""
  var assetGroup = ""
  struct Sale {
    let day: Int
    let proceeds: Double?
    let fee: Double?
    let filled: Bool
  }
  var exit: Sale? { sale?.filled == true ? sale : nil }
  func value(_ day: Int) -> Double? {
    guard day >= bought, day < (exit?.day ?? 1), marks.indices.contains(day - bought),
      marks[day - bought].isFinite
    else { return nil }
    return (marks[day - bought] * 100).rounded() / 100
  }
  var realized: Double? { exit?.proceeds.map { $0 - cost } }
  var netRealized: Double? {
    guard let realized, let fee = exit?.fee else { return nil }
    return realized - fee
  }
}
struct CashEvent {
  enum Kind { case external, transfer, distribution, fee }
  let day: Int
  let kind: Kind
  let name: String
  let amount: Double
  // Same-day events are stored in execution order.
  var equityBeforeFlow: Double? = nil
  var external: Double { kind == .external ? amount : 0 }
}
struct Snapshot {
  let day: Int
  let positions: [Entry]
  let cash: Double
  let categories: [Double]
  var equity: Double { categories.reduce(0, +) }
  var weights: [Double] { categories.map { $0 / equity * 100 } }
}
enum Book {
  static let start = -729
  static let categories = ["股票", "加密资产", "黄金", "现金"]
  static let targets = [50.0, 20, 15, 15]
  static let lots: [Lot] = {
    func holding(
      _ name: String, _ account: String, _ category: Int, _ cost: Double, _ end: Double,
      _ change: Double, _ seed: Int
    ) -> Lot {
      let marks = path(end - change - cost, seed: seed, count: 729).map { cost + $0 } + [end]
      return Lot(
        name: name, account: account, category: category, bought: start, cost: cost, marks: marks,
        sale: nil)
    }
    return [
      holding("标普 500 ETF", "证券账户", 0, 30000, 34516.80, 329.18, 2),
      holding("中证 500 ETF", "证券账户", 0, 16000, 17258.40, 42.50, 4),
      holding("比特币", "数字资产账户", 1, 23000, 26966.25, 264.27, 1),
      holding("黄金", "证券账户", 2, 14521.20, 16179.75, -74.80, 3),
      Lot(
        name: "纳斯达克 ETF", account: "证券账户", category: 0, bought: -299, cost: 5000,
        marks: path(-110, seed: 7, count: 185).map { 5000 + $0 },
        sale: .init(day: -114, proceeds: 4890, fee: 11, filled: true)),
    ]
  }()
  static let events: [CashEvent] =
    [
      .init(day: start, kind: .external, name: "首次入金", amount: 95500),
      .init(day: -600, kind: .fee, name: "证券账户费用", amount: -70),
      .init(day: -338, kind: .distribution, name: "标普 500 ETF", amount: 235),
      .init(day: -248, kind: .distribution, name: "标普 500 ETF", amount: 310),
      .init(day: -157, kind: .distribution, name: "中证 500 ETF", amount: 295),
      .init(day: -65, kind: .distribution, name: "标普 500 ETF", amount: 386),
      .init(day: -30, kind: .fee, name: "账户服务费", amount: -70),
    ]
    + lots.compactMap { lot in
      guard let exit = lot.exit, let fee = exit.fee else { return nil }
      return CashEvent(day: exit.day, kind: .fee, name: lot.name + " 平仓费", amount: -fee)
    }
  static func entries(_ kind: CashEvent.Kind) -> [Entry] {
    events.filter { $0.kind == kind }.sorted { $0.day > $1.day }.map {
      Entry(dateLabel($0.day) + " · " + $0.name, $0.amount)
    }
  }
  static let distributions = entries(.distribution)
  static let income = distributions.reduce(0) { $0 + $1.amount }
  static let invested = events.reduce(0) { $0 + $1.external }
  static let snapshots: [Snapshot] = (start...0).compactMap {
    replay(day: $0, lots: lots, events: events)
  }
  static var complete: Bool { snapshots.count == 1 - start }
  static func replay(day: Int, lots: [Lot], events: [CashEvent]) -> Snapshot? {
    var cash = events.filter { $0.day <= day }.reduce(0) { $0 + $1.amount }
    var values = [Double](repeating: 0, count: categories.count)
    var positions = [Entry]()
    for lot in lots where lot.bought <= day {
      cash -= lot.cost
      if let value = lot.value(day) {
        values[lot.category] += value
        positions.append(Entry(lot.name, value))
      } else if let exit = lot.exit, exit.day <= day, exit.fee != nil, let proceeds = exit.proceeds
      {
        cash += proceeds
      } else {
        return nil
      }
    }
    values[3] = cash
    return Snapshot(day: day, positions: positions, cash: cash, categories: values)
  }
  static func snapshot(_ day: Int) -> Snapshot { snapshots[day - start] }
  static func weights(_ day: Int) -> [Double] { snapshot(day).weights }
  static let history = Dictionary(
    uniqueKeysWithValues: [30, 90, 365, 730].map { days in
      let daily = snapshots.suffix(days).map(\.weights)
      return (days, categories.indices.map { index in daily.map { $0[index] } })
    })
  static let equity = snapshot(0).equity
  static let opening = snapshot(-1).equity
  static let flow = events.filter { $0.day == 0 }.reduce(0) { $0 + $1.external }
  static func profit(open: Double, close: Double, external: Double) -> Double {
    close - open - external
  }
  static func returnFactor(open: Double, close: Double, flows: [CashEvent]) -> Double? {
    var base = open
    var factor = 1.0
    for event in flows where event.external != 0 {
      guard base > 0, let before = event.equityBeforeFlow, before >= 0 else { return nil }
      factor *= before / base
      base = before + event.external
    }
    guard base > 0, close >= 0 else { return nil }
    return factor * close / base
  }
  static let factors: [Double?] = zip(snapshots, snapshots.dropFirst()).map { prior, current in
    returnFactor(
      open: prior.equity, close: current.equity, flows: events.filter { $0.day == current.day })
  }
  static var dailyRate: Double? { factors.last.flatMap { $0 }.map { ($0 - 1) * 100 } }
  static var lifetimeRate: Double? { comparison(-start)?.first?.last }
  static let daily = profit(open: opening, close: equity, external: flow)
  static let gain = equity - invested
  static let unrealized = lots.compactMap { lot in
    lot.value(0).map { Entry(lot.name, $0 - lot.cost) }
  }
  static let realized = lots.compactMap { lot in lot.realized.map { Entry(lot.name, $0) } }
  static let components = [realized, unrealized, distributions, entries(.fee)]
  static let breakdown = ["已实现价差", "未实现盈亏", "现金收入", "费用"].enumerated().map { i, name in
    Entry(name, components[i].reduce(0) { $0 + $1.amount })
  }
  static let contributions: [Entry] = {
    var totals = [String: Double]()
    for lot in lots {
      let before = lot.value(-1) ?? 0
      let after = lot.value(0) ?? 0
      let purchase = lot.bought == 0 ? lot.cost : 0
      let proceeds = lot.exit?.day == 0 ? (lot.exit?.proceeds ?? 0) : 0
      totals[lot.name, default: 0] += after - before - purchase + proceeds
    }
    for event in events where event.day == 0 && (event.kind == .fee || event.kind == .distribution)
    {
      totals[event.name, default: 0] += event.amount
    }
    return totals.map { Entry($0.key, $0.value) }.filter { abs($0.amount) >= 0.005 }.sorted {
      abs($0.amount) > abs($1.amount)
    }
  }()
  static let residual = daily - contributions.reduce(0) { $0 + $1.amount }
  static var headline: String {
    guard abs(residual) < 0.005, let first = contributions.first else { return "归因待核实" }
    return first.name + (first.amount >= 0 ? " 贡献最大" : " 拖累最大")
  }
  static let benchmark: [Double] = {
    let prior = path(8, seed: 12, count: 365).dropLast().map { 100 + $0 }
    return Array(prior) + Comparison.annual[1].map { 108 * (1 + $0 / 100) }
  }()
  static func relative(_ values: [Double], days: Int) -> [Double] {
    let slice = values.suffix(days + 1)
    guard let first = slice.first, first > 0 else { return [] }
    return slice.map { ($0 / first - 1) * 100 }
  }
  static func comparison(_ days: Int) -> [[Double]]? {
    guard complete, days > 0, days <= factors.count, days < benchmark.count else { return nil }
    var portfolio = [0.0]
    var growth = 1.0
    for factor in factors.suffix(days) {
      guard let factor else { return nil }
      growth *= factor
      portfolio.append((growth - 1) * 100)
    }
    let reference = relative(benchmark, days: days)
    guard reference.count == portfolio.count else { return nil }
    return [portfolio, reference]
  }
}
enum HomeAsset: String, CaseIterable {
  case sp = "标普500", btc = "BTC", gold = "黄金", mainland = "A股"
  case overseas = "港美股", futures = "期货", other = "其他"

  init(_ lot: Lot) {
    let name = lot.name.precomposedStringWithCompatibilityMapping.filter { !$0.isWhitespace }
    let symbol = lot.symbol.uppercased().filter { !$0.isWhitespace }
    let market = lot.market.uppercased()
    func matches(_ value: String, _ pattern: String) -> Bool {
      value.range(of: pattern, options: .regularExpression) != nil
    }
    if lot.assetGroup == "期货" || name.contains("期货")
      || matches(symbol, #"^(IC|IF|IH|IM|AG|AU)\d{4}$"#) {
      self = .futures
    } else if matches(name.uppercased(), "标普500|S&P500")
      || matches(symbol, #"^(SPX|SP500|SPY|SPYB|VOO|IVV|SPLG|SPYM|CSPX|VUAA|513500)([.:-](US|HK|SH|USD|USDT))?$"#) {
      self = .sp
    } else if matches(name.uppercased(), "比特币|^BTC(现货|$)")
      || matches(symbol, #"^(BTC|XBT)([/_:-]?(USD|USDT|USDC))?$"#) {
      self = .btc
    } else if matches(name, "^(现货)?黄金(ETF|基金|现货|积存|$)")
      || matches(symbol, #"^(PAXG|XAUT|XAU|XAU[/_-]?USD|GLD|GLDM|IAU|518880)([.:-](US|USD|USDT|SH))?$"#) {
      self = .gold
    } else if matches(market, "^(KR|KOSPI|KOSDAQ|KRX|XKRX|JP|JPX|XTKS|SG|SGX|XSES)$")
      || matches(symbol, #"\.(KS|KQ|T|SI)$"#) || matches(name, "海力士|韩股") {
      self = .other
    } else if matches(name, "中证|沪深|上证50|深证|创业板|科创50|A股")
      || matches(symbol, #"^(CSI500(-ENH)?|JK500|(SH|SZ|BJ)\d{6}|\d{6}\.(SH|SZ|BJ|SS)|(0[023]|[3568][01]|68|92)\d{4})$"#)
      || matches(market, "^(CN|A股|SSE|SZSE|BSE|XSHG|XSHE|XBSE)$") {
      self = .mainland
    } else if matches(market, "^(HK|US|HKG|HKEX|XHKG|NYSE|NASDAQ|XNAS|XNYS|ARCA|BATS|AMEX)$")
      || matches(symbol, #"\.(HK|US)|^(HK|US)[:/]"#)
      || matches(name, "纳斯达克|纳指|恒生|港股|美股|道琼斯")
      || (lot.assetGroup == "证券" && matches(symbol, #"^(\d{4,5}|[A-Z]{1,6}([.-][A-Z])?)$"#)
          && !["USD", "USDT", "HKD", "CNY"].contains(symbol)) {
      self = .overseas
    } else {
      self = .other
    }
  }
}

struct HomePosition {
  let index: Int
  let lot: Lot
  let value: Double
  let previous: Double
}

extension Book {
  static let homeGroups: [(asset: HomeAsset, positions: [HomePosition])] = {
    let active = lots.enumerated().compactMap { index, lot -> HomePosition? in
      guard let value = lot.value(0), value != 0 else { return nil }
      return HomePosition(index: index, lot: lot, value: value, previous: lot.value(-1) ?? 0)
    }
    let groups = Dictionary(grouping: active) { HomeAsset($0.lot) }
    return HomeAsset.allCases.compactMap { asset in
      guard let positions = groups[asset] else { return nil }
      return (asset, positions.sorted { abs($0.value) > abs($1.value) })
    }
  }()

  static let contributionPeriods = [7, 30, 360]

  // Both endpoints are closing valuations. Only cash movements after the opening close count.
  static func holdingContribution(days: Int, lots: [Lot] = Book.lots,
                                  ledger: [Posting] = Posting.ledger) -> (rows: [Entry], total: Double)? {
    guard contributionPeriods.contains(days) else { return nil }
    let from = dateLabel(-days), to = dateLabel(0)
    var cents = [String: Int]()
    var order = [String]()
    func add(_ name: String, _ amount: Int) {
      if cents[name] == nil { order.append(name) }
      cents[name, default: 0] += amount
    }
    for lot in lots {
      func balance(_ day: Int) -> Double? {
        if day < lot.bought || day >= (lot.exit?.day ?? 1) { return 0 }
        return lot.value(day)
      }
      guard let end = balance(0), let start = balance(-days) else { return nil }
      add(lot.name, Int(((end - start) * 100).rounded()))
    }
    for line in ledger where line.date > from && line.date <= to {
      switch line.kind {
      case "买入": add(line.name, -line.cents)
      case "卖出", "分红": add(line.name, line.cents)
      case "费用":
        let lot = lots.first { line.name == $0.name + " 平仓费" }
        add(lot?.name ?? "账户费用", -line.cents)
      default: continue
      }
    }
    let rows = order.compactMap { name -> Entry? in
      guard let amount = cents[name], amount != 0 else { return nil }
      return Entry(name, Double(amount) / 100)
    }.sorted { abs($0.amount) > abs($1.amount) }
    return (rows, Double(cents.values.reduce(0, +)) / 100)
  }
}

// Deterministic synthetic paths shared by the overview and drill-down.
func path(_ end: Double, seed: Int, count: Int = 85) -> [Double] {
  var noise = 0.0
  var walk = [0.0]
  for i in 1..<count {
    let r = sin(Double(i + seed * 137) * 12.9898) * 43758.5453
    noise += (r - floor(r) - 0.5) / sqrt(Double(count))
    walk.append(noise)
  }
  return walk.indices.map { i in
    let t = Double(i) / Double(count - 1)
    return end * t + abs(end) * 1.4 * (walk[i] - t * noise)
  }
}
struct Comparison {
  let days: Int
  static let names = ["磐石阶梯", "标普 500", "中证 500"]
  static let annual = [18.6, 14.2, 20.1].enumerated().map { index, end in
    var values = path(end, seed: index + 4, count: 366)
    if index > 0 {
      let change = quotes[index == 1 ? 1 : 3].change
      values[364] = (100 + end) / (1 + change / 100) - 100
    }
    return values
  }
  func weakestMonth(against index: Int) -> (start: Int, end: Int, gap: Double) {
    let paths = curves
    let length = min(30, days)
    func change(_ line: [Double], _ i: Int) -> Double {
      ((100 + line[i + length]) / (100 + line[i]) - 1) * 100
    }
    let gaps = (0...(days - length)).map { change(paths[0], $0) - change(paths[index], $0) }
    let worst = gaps.min()!
    let first = gaps.firstIndex(of: worst)!
    return (first, first + length, worst)
  }
  var curves: [[Double]] {
    Self.annual.map { values in
      let slice = values.suffix(days + 1)
      return slice.map { ($0 - slice.first!) / (100 + slice.first!) * 100 }
    }
  }
  static func underwater(_ values: [Double]) -> [Double] {
    var peak = 100.0
    return values.map { value in
      peak = max(peak, 100 + value)
      return 100 * ((100 + value) / peak - 1)
    }
  }
  static func drawdown(_ values: [Double]) -> Double {
    underwater(values).min() ?? 0
  }

}
struct LadderRules: Codable, Equatable {
  static let key: String = {
    #if DEBUG
    if let run = ProcessInfo.processInfo.environment["RULE_EDIT_TEST"], UUID(uuidString: run) != nil {
      return "test.ladderRules." + run
    }
    #endif
    return "ladderRules.v1"
  }()
  var entry = 5.10
  var btc = 60000
  var lots = 4
  var tiers = 3
  var reserve = 36
  var exitNote = ""
  static let presets = [
    LadderRules(), LadderRules(lots: 2), LadderRules(tiers: 2, reserve: 45)
  ]
  static let names = ["磐石阶梯", "小额分档", "两档预留"]
  var name: String { Self.presets.firstIndex(of: self).map { Self.names[$0] } ?? "自定义阶梯" }
  var cap: Int { lots * tiers }
  var perLot: Int { 11600 * reserve }
  var budget: Int { perLot * lots }
  var valid: Bool {
    (0.01...100).contains(entry) && (1...1000000).contains(btc)
      && (1...12).contains(lots) && (1...4).contains(tiers) && cap <= 12
      && (1...100).contains(reserve) && exitNote.count <= 160
  }
  static func read(_ data: Data?) -> Self {
    guard let data, let value = try? JSONDecoder().decode(Self.self, from: data), value.valid else { return Self() }
    return value
  }
  static var saved: Self { read(UserDefaults.standard.data(forKey: key)) }
}

struct Gate {
  var rules = LadderRules()
  var quote: Double? = 4.92
  var full = false
  var evaluated = true
  var available = 1200000.0
  var required: Double { Double(rules.budget) }
  var gap: Double { max(0, required - available) }
  var threshold: Double { rules.entry }
  var priceMet: Bool { quote.map { $0.isFinite && $0 > 0 && $0 <= threshold } ?? false }
  var priceNote: String {
    "中证 500 参考序列  " + (quote.map(number) ?? "待核实") + "   ·   触发 ≤ " + number(threshold)
  }
  var priceState: String {
    guard let quote else { return "待核实" }
    return TriggerDistance(price: quote, limit: threshold).state
  }
  var decision: String {
    guard !full else { return "已到上限，暂停加仓" }
    guard let quote, quote.isFinite, quote > 0 else { return "先核实报价" }
    if !evaluated { return "等收盘再看" }
    if !priceMet || gap > 0 { return "今天不用动" }
    return "条件已到，人工复核"
  }
  var reason: String {
    if full { return "IC 已持有 \(rules.cap) 手，暂停加仓。" }
    guard let quote, quote.isFinite, quote > 0 else { return "中证 500 参考值缺失，暂停判断。" }
    if !evaluated { return "以收盘参考值判断是否进入复核。" }
    if !priceMet {
      return "距首档还需下跌 " + number(TriggerDistance(price: quote, limit: threshold).drop) + "%。"
    }
    if gap > 0 { return "价格已到，预算还差 ¥" + Int(gap).formatted() + "。" }
    return "价格和预算均已到位。复核合约、仓位与退出条件。"
  }
  var status: String {
    if full { return "仓位已满，暂停加仓" }
    guard let quote else { return "报价待核实" }
    if quote > threshold { return "等待价格到位" }
    if !evaluated { return "等待收盘复核" }
    if gap > 0 { return "价格已到，预算不足" }
    return "待确认合约与规则"
  }
}

struct ExecutionReview {
  let gate: Gate
  let btc: Double
  let receipt: OrderReceipt?
  var btcLine: Double { Double(gate.rules.btc) }
  var btcDistance: TriggerDistance { TriggerDistance(price: btc, limit: btcLine) }
  var btcValid: Bool { btc.isFinite && btc > 0 }
  var btcReached: Bool { btcValid && btc <= btcLine }
  var leadsWithBTC: Bool {
    guard receipt == nil, btcValid else { return false }
    if btcReached {
      return !(gate.evaluated && !gate.full && gate.priceMet && gate.gap == 0)
    }
    guard !gate.full, gate.evaluated, let q = gate.quote, q.isFinite, q > 0 else { return false }
    return btcDistance.drop < TriggerDistance(price: q, limit: gate.threshold).drop
  }
  var scope: String {
    if receipt != nil { return "IC 阶梯" }
    if leadsWithBTC { return "BTC · 价格观察" }
    return gate.full ? "中证 500 · IC 阶梯" : "中证 500 · IC 首档"
  }
  var context: String {
    if receipt != nil { return "成交进度" }
    if leadsWithBTC { return "价格复核" }
    if gate.full || !gate.evaluated || gate.quote == nil { return "仓位与价格" }
    return "阶梯仓"
  }
  var skippedForBudget: Bool {
    receipt == nil && !leadsWithBTC && !gate.full && gate.evaluated && gate.priceMet && gate.gap > 0
  }
  var decision: String {
    if let receipt { return receipt.title }
    if leadsWithBTC {
      if btcReached { return "复核 BTC 价格" }
      return btcDistance.state == "接近" ? "接近观察价" : "继续等价格"
    }
    if skippedForBudget { return "已到价，本档跳过" }
    if !gate.full && gate.evaluated && gate.priceState == "接近" { return "接近首档，继续等" }
    return gate.decision
  }
  var reason: String {
    if let receipt { return receipt.summary }
    if leadsWithBTC {
      return btcReached ? "已到观察价，仅复核价格。仓位和预算仍需确认。" : btcDistance.detail + " 才到观察价。"
    }
    if skippedForBudget {
      return "预算还差 ¥" + Int(gate.gap).formatted() + "，底仓不动。"
    }
    return gate.reason
  }
  var note: String { scope + " · " + decision + "\n" + reason }
}

extension Gate {
  var additionalBudgetNote: String {
    gap > 0 ? "预算还差 ¥" + Int(gap).formatted() : "预算已足，仍待确认触发价"
  }
  func reviewForHoldings(_ held: Int) -> String {
    if held >= rules.cap { return "已到 \(rules.cap) 手上限，暂停加仓" }
    if held > 0 { return "第 " + String(held / rules.lots + 1) + " 档触发价待确认" }
    if !evaluated || !priceMet || gap > 0 { return reason }
    return "价格和预算已满足，仍需人工复核"
  }
}

enum OrderReceipt: Int, CaseIterable {
  case pendingOrder = 6
  case partial, filledOrder, cancelled
  var title: String {
    switch self {
    case .pendingOrder: return "已挂单"
    case .partial: return "部分成交"
    case .filledOrder: return "全部成交"
    case .cancelled: return "余单已撤"
    }
  }
  var filled: Int {
    switch self {
    case .pendingOrder: return 0
    case .partial, .cancelled: return 2
    case .filledOrder: return 4
    }
  }
  var pending: Int { self == .cancelled ? 0 : 4 - filled }
  var summary: String {
    switch self {
    case .pendingOrder: return "等待券商成交回报"
    case .partial: return "已成交 2 手，另有 2 手在挂"
    case .filledOrder: return "本档 4 手已全部成交"
    case .cancelled: return "已成交 2 手，其余 2 手已撤"
    }
  }
}

// A later observation replaces estimates from its effective day forward.
struct FundSeries {
  let index: [Double?]
  let observations: [Int: Double]
  let confirmed: Bool
  enum Value: Equatable {
    case reported(Double)
    case estimated(Double, from: Int)
    case unknown
  }
  func value(at day: Int) -> Value {
    if let actual = observations[day] { return .reported(actual) }
    guard confirmed, let anchor = observations.keys.filter({ $0 < day }).max(),
      let base = observations[anchor], index.indices.contains(anchor), index.indices.contains(day),
      let first = index[anchor], first > 0, let current = index[day], current > 0
    else { return .unknown }
    return .estimated(base * current / first, from: anchor)
  }
}

enum ReplayCalendar {
  static let zone = TimeZone(identifier: "Asia/Shanghai")!
  static let calendar: Calendar = {
    var value = Calendar(identifier: .gregorian)
    value.timeZone = zone
    return value
  }()
  static let latest = calendar.startOfDay(for: Date(timeIntervalSince1970: 1_796_342_400))
  static func date(_ day: Int) -> Date { calendar.date(byAdding: .day, value: day, to: latest)! }
  static func offset(_ date: Date) -> Int {
    min(
      0,
      max(
        Book.start,
        calendar.dateComponents([.day], from: latest, to: calendar.startOfDay(for: date)).day!))
  }
}

struct AllocationItem: Identifiable {
  let name: String
  let value: Double
  let weight: Double
  let target: Double?
  var id: String { name }
  var gap: Double? { target.map { weight - $0 } }
  func exceeds(_ limit: Int) -> Bool { abs(gap ?? 0) > Double(limit) + 0.0000001 }
}
extension Book {
  static let instrumentTargets = [
    "标普 500 ETF": 35.0, "中证 500 ETF": 15, "比特币": 20, "黄金": 15, "现金": 15,
  ]
  static func instruments(_ day: Int) -> [AllocationItem] {
    let view = snapshot(day)
    return (view.positions + [Entry("现金", view.cash)]).map {
      AllocationItem(
        name: $0.name, value: $0.amount, weight: $0.amount / view.equity * 100,
        target: instrumentTargets[$0.name])
    }
  }
  static func cumulativeProfit(_ day: Int) -> Double {
    snapshot(day).equity - events.filter { $0.day <= day }.reduce(0) { $0 + $1.external }
  }
}

enum ReferenceMarket: Int, CaseIterable, Identifiable {
  case sp = 1
  case csi = 3
  case bitcoin = 0
  case gold = 2
  var id: Int { rawValue }
  var quote: Quote { quotes[rawValue] }
  var name: String { quote.name }
  var basis: String {
    switch self {
    case .sp, .csi: return "美元总回报"
    case .bitcoin, .gold: return "美元价格回报"
    }
  }
  // All paths use the same portfolio-day labels and close at the displayed quote.
  static let history: [[Double]] = quotes.indices.map { i in
    let q = quotes[i]
    var values = path(18, seed: 13 + i, count: 730).map { 100 + $0 }
    if i == 1 { values = Book.benchmark }
    if i == 3 {
      let base = values[364]
      values.replaceSubrange(364..., with: Comparison.annual[2].map { base * (1 + $0 / 100) })
    }
    let scale = q.price / values.last!
    var prices = values.map { $0 * scale }
    prices[728] = q.previous
    prices[729] = q.price
    return prices
  }
  var prices: [Double] { Self.history[rawValue] }
}

extension Comparison {
  struct Episode {
    let peak: Int
    let bottom: Int
    let recovery: Int?
    let depth: Double
    var repairLabel: String {
      recovery.map { String($0 - bottom) + " 天" } ?? "未收复"
    }
  }

  static func episodes(_ values: [Double]) -> [Episode] {
    let losses = underwater(values)
    var result: [Episode] = []
    var peak = 0
    var bottom = 0
    for i in losses.indices {
      if losses[i] < losses[bottom] { bottom = i }
      if losses[i] >= 0 || i == losses.count - 1 {
        if bottom > peak {
          result.append(
            Episode(
              peak: peak, bottom: bottom,
              recovery: losses[i] >= 0 ? i : nil, depth: losses[bottom]))
        }
        peak = i
        bottom = i
      }
    }
    return result.sorted { $0.depth == $1.depth ? $0.peak < $1.peak : $0.depth < $1.depth }
  }
}

// Original marginal notes. Keep observations separate from order eligibility.
enum Marginalia {
  static func close(_ gain: Double) -> String {
    if gain >= 0.005 { return "今日有盈，值得一喜。\n合上账簿，余下的光阴归自己。" }
    if gain <= -0.005 { return "今日有损，心里难免沉些。\n且把得失记下，容自己歇一歇。" }
    return "今日账面持平。\n平平的一页，也是岁月的正文。"
  }

  static func history(_ day: Int) -> String {
    let count = day - Book.start + 1
    if count == 1 { return "开卷这一日，往后的涨落，尚是空白。" }
    let dividends = Book.events.filter {
      $0.kind == .distribution && $0.day <= day && $0.amount > 0
    }.count
    if day < 0 { return "翻到第 \(count) 日。\n那时的你，还不知道下一页的行情。" }
    if dividends > 0 {
      let words = NumberFormatter()
      words.locale = Locale(identifier: "zh_CN")
      words.numberStyle = .spellOut
      let letters = words.string(from: NSNumber(value: dividends)) ?? String(dividends)
      return "开卷至今，收过" + letters + "笔分红。\n像远方的家书，隔些日子，来一封。"
    }
    return "自开卷至今，已过\(count - 1)日。如今一指翻过的，都是当时一日一日走过的路。"
  }

  static func plan(_ gate: Gate) -> String {
    if gate.full { return "仓位已至当初画下的界线。能在此处止步，也见功夫。" }
    guard gate.quote != nil else { return "行情尚无确讯。这一行，暂且留白。" }
    if !gate.priceMet { return "市声日日催人，纸上的约定自有它的时辰。" }
    if !gate.evaluated { return "一日的行情还未落笔。且待收盘，再读这一页。" }
    if gate.gap > 0 { return "价格如约而至，预算尚未到齐。\n今日按兵不动，也是守约。" }
    return "价与款都已齐备。落笔之前，合约与条款仍值得细读一遍。"
  }
}

struct MemoryMark: Identifiable {
  let day: Int
  let title, line, seal: String
  var id: String { "\(day)-\(title)" }
  static let all: [MemoryMark] = {
    var marks = [MemoryMark(day: Book.start, title: "开卷", line: "后来那么长的一段路，起初只有账上这一行。", seal: "初")]
    let income = Book.events.filter { $0.kind == .distribution && $0.amount > 0 }.sorted {
      $0.day < $1.day
    }
    if let first = income.first {
      marks.append(.init(day: first.day, title: "第一笔分红", line: "持有的日子，第一次有了回信。", seal: "信"))
    }
    for n in [100, 365, 500, 730] where Book.start + n - 1 <= 0 {
      marks.append(
        .init(
          day: Book.start + n - 1, title: "记账第 \(n) 天",
          line: [
            100: "从个位数翻到三位数，薄薄的账簿已有了些分量。", 365: "又到了开卷时的季节。翻回第一页，看看那时的自己。",
            500: "有些日子没有交易，也一日不落地算在这段时光里。", 730: "把七百三十天摊在眼前，当初很大的涨落，如今只占一小段。",
          ][n] ?? "", seal: "历"))
    }
    for year in 1...10 {
      guard
        let date = ReplayCalendar.calendar.date(
          byAdding: .year, value: year, to: ReplayCalendar.date(Book.start)),
        date <= ReplayCalendar.latest
      else { break }
      marks.append(
        .init(
          day: ReplayCalendar.offset(date), title: "建仓 \(year) 周年",
          line: "日历又翻到开卷那天。隔着一整本旧账，和当时的自己见了一面。",
          seal: "岁"))
    }
    if let exit = Book.lots.compactMap({ $0.exit?.day }).min() {
      marks.append(.init(day: exit, title: "第一次平仓", line: "有一段同行到此为止。往后翻账，仍能看见它来过。", seal: "别"))
    }
    return marks.sorted { $0.day == $1.day ? $0.title < $1.title : $0.day < $1.day }
  }()
}

struct Almanac {
  static let years = Array(Set((Book.start...0).map { String(dateLabel($0).prefix(4)) })).sorted(
    by: >)
  let key: String
  let first, last: Int
  let curve: [Double]
  var annual: Bool { key.count == 4 }
  var title: String {
    annual ? key + " 年" : String(key.prefix(4)) + " 年 " + String(Int(key.suffix(2)) ?? 0) + " 月"
  }
  var range: String { dateLabel(first) + " — " + dateLabel(last) }
  var days: Int { last - first + 1 }
  var profit: Double {
    Book.cumulativeProfit(last) - (first == Book.start ? 0 : Book.cumulativeProfit(first - 1))
  }
  var dividends: [CashEvent] {
    Book.events.filter { $0.kind == .distribution && (first...last).contains($0.day) }
  }
  var marks: [MemoryMark] { MemoryMark.all.filter { (first...last).contains($0.day) } }
  var rate: Double { curve.last ?? 0 }
  var drawdown: Double { Comparison.drawdown(curve) }
  var passage: String? {
    guard let episode = Comparison.episodes(curve).first else { return nil }
    let bottom = first + episode.bottom - 1
    let parts = ReplayCalendar.calendar.dateComponents(
      [.month, .day], from: ReplayCalendar.date(bottom))
    let date = "\(parts.month!) 月 \(parts.day!) 日"
    if let end = episode.recovery {
      return date + "，这段回撤走到低处。又过了 " + String(end - episode.bottom) + " 天，回报才回到此前的高点。"
    }
    return date + "，这段回撤走到低处。到本页落笔时，仍未回到此前的高点。"
  }
  var line: String {
    if first == Book.start { return "这一页，记下了出发的日子。" }
    if rate < 0 { return "这一程有失。把难走的路也收进册里，留待来日细看。" }
    if !dividends.isEmpty { return "日历一页页薄下去，账里多了几封回信。" }
    return "山有起伏，日子一寸一寸向前。"
  }
  static let periods = Dictionary(
    grouping: Array(Book.start...0), by: { String(dateLabel($0).prefix(7)) })
  static func months(_ year: String) -> [String] {
    periods.keys.filter { $0.hasPrefix(year) }.sorted(by: >)
  }
  init(_ key: String) {
    self.key = key
    let dates = Self.periods[key] ?? Self.months(key).flatMap { Self.periods[$0] ?? [] }.sorted()
    first = dates.first ?? Book.start
    last = dates.last ?? 0
    var v = [0.0]
    var base = 1.0
    for day in first...last {
      if day > Book.start { base *= Book.factors[day - Book.start - 1] ?? 1 }
      v.append((base - 1) * 100)
    }
    curve = v
  }
}

struct Page: Codable, Identifiable {
  var id = UUID()
  var date = Date()
  var body = ""
}

struct LocalProblem: LocalizedError {
  let message: String
  init(_ message: String) { self.message = message }
  var errorDescription: String? { message }
}
struct Posting: Codable, Identifiable, Hashable {
  var id = UUID()
  let date, kind, name: String
  let cents: Int
  var signature: String { "\(date)|\(kind)|\(name)|\(cents)" }
  var valid: Bool {
    Self.types.contains(kind) && !name.isEmpty && name.count <= 100 && cents > 0
      && cents < 100_000_000_000_000 && Self.validDate(date)
  }
  static let types = ["买入", "卖出", "入金", "出金", "分红", "费用"]
  static func validDate(_ s: String) -> Bool {
    let f = DateFormatter()
    f.locale = Locale(identifier: "en_US_POSIX")
    f.calendar = ReplayCalendar.calendar
    f.dateFormat = "yyyy-MM-dd"
    f.isLenient = false
    return f.date(from: s).map { f.string(from: $0) == s } ?? false
  }
  static func money(_ text: String) -> Int? {
    let value = text.trimmingCharacters(in: .whitespacesAndNewlines)
    guard value.range(of: #"^[0-9]{1,12}([.][0-9]{1,2})?$"#, options: .regularExpression) != nil,
      let decimal = Decimal(string: value, locale: Locale(identifier: "en_US_POSIX")) else { return nil }
    let cents = NSDecimalNumber(decimal: decimal * 100).intValue
    return cents > 0 && cents < 100_000_000_000_000 ? cents : nil
  }
  static func manual(date: Date, kind: String, name: String, amount: String) -> Posting? {
    let title = name.trimmingCharacters(in: .whitespacesAndNewlines)
    let optional = ["入金","出金","费用"].contains(kind)
    guard let cents = money(amount), !title.isEmpty || optional else { return nil }
    let f = DateFormatter()
    f.locale = Locale(identifier: "en_US_POSIX")
    f.calendar = ReplayCalendar.calendar
    f.timeZone = ReplayCalendar.zone
    f.dateFormat = "yyyy-MM-dd"
    let row = Posting(date: f.string(from: date), kind: kind, name: title.isEmpty ? kind : title, cents: cents)
    return row.valid ? row : nil
  }
  static let header = "日期,类型,标的,金额"
  static func parse(_ data: Data) throws -> [Posting] {
    guard data.count <= 2_000_000, let raw = String(data: data, encoding: .utf8) else {
      throw LocalProblem("请使用 2 MB 以内的 UTF-8 文件。")
    }
    let rows = raw.replacingOccurrences(of: "\u{feff}", with: "").split(whereSeparator: {
      $0.isNewline
    })
    guard rows.first.map(String.init) == header, rows.count > 1, rows.count <= 5001 else {
      throw LocalProblem("请按模板填写表头和 1 至 5000 条记录。")
    }
    return try rows.dropFirst().enumerated().map { i, row in
      let c = row.split(separator: ",", omittingEmptySubsequences: false).map {
        String($0).trimmingCharacters(in: .whitespaces)
      }
      let problem = LocalProblem("第 \(i+2) 行有误。请检查日期、类型、名称和正数金额，名称中不能含逗号。")
      guard c.count == 4, let cents = money(c[3]) else { throw problem }
      let item = Posting(date: c[0], kind: c[1], name: c[2], cents: cents)
      guard item.valid else { throw problem }
      return item
    }
  }
  static var ledger: [Posting] {
    var result = Book.events.map { e in
      Posting(
        date: dateLabel(e.day),
        kind: e.kind == .distribution
          ? "分红" : e.kind == .fee ? "费用" : e.external >= 0 ? "入金" : "出金", name: e.name,
        cents: Int((abs(e.amount) * 100).rounded()))
    }
    for lot in Book.lots {
      result.append(
        Posting(
          date: dateLabel(lot.bought), kind: "买入", name: lot.name,
          cents: Int((lot.cost * 100).rounded())))
      if let exit = lot.exit, let proceeds = exit.proceeds {
        result.append(
          Posting(
            date: dateLabel(exit.day), kind: "卖出", name: lot.name,
            cents: Int((proceeds * 100).rounded())))
      }
    }
    return result.sorted { $0.date > $1.date }
  }
}

enum LocalFiles {
  static func upsertPage(_ page: Page) throws {
    var pages = try read(Page.self, journal).filter { $0.id != page.id }
    pages.append(page)
    try write(pages.sorted { $0.date > $1.date }, journal)
  }
  static func addPending(_ item: Posting) throws {
    let rows = try read(Posting.self, trades)
    guard !rows.contains(where: { $0.signature == item.signature }) else {
      throw LocalProblem("待对账中已有相同流水")
    }
    try write(rows + [item], trades)
  }
  static let root = URL.applicationSupportDirectory
  static let journal = root.appending(path: "Journal.json"),
    trades = root.appending(path: "Imports.json")
  static func read<T: Decodable>(_ type: T.Type, _ url: URL) throws -> [T] {
    guard FileManager.default.fileExists(atPath: url.path) else { return [] }
    return try JSONDecoder().decode([T].self, from: Data(contentsOf: url))
  }
  static func write<T: Encodable>(_ value: T, _ url: URL) throws {
    try FileManager.default.createDirectory(
      at: url.deletingLastPathComponent(), withIntermediateDirectories: true)
    try JSONEncoder().encode(value).write(to: url, options: [.atomic, .completeFileProtection])
  }
  static func access(_ url: URL) throws -> Data {
    let granted = url.startAccessingSecurityScopedResource()
    defer { if granted { url.stopAccessingSecurityScopedResource() } }
    guard (try url.resourceValues(forKeys: [.fileSizeKey]).fileSize ?? 0) < 20_000_000 else {
      throw LocalProblem("文件过大。")
    }
    return try Data(contentsOf: url)
  }
}
struct Archive: Codable {
  let version: Int
  let pages: [Page]
  let trades: [Posting]
  static func current() throws -> Self {
    try Self(
      version: 1, pages: LocalFiles.read(Page.self, LocalFiles.journal),
      trades: LocalFiles.read(Posting.self, LocalFiles.trades))
  }
  static func decode(_ data: Data) throws -> Self {
    let a = try JSONDecoder().decode(Self.self, from: data)
    guard a.version == 1, a.trades.allSatisfy({ $0.valid }),
      Set(a.pages.map(\.id)).count == a.pages.count, Set(a.trades.map(\.id)).count == a.trades.count
    else { throw LocalProblem("备份格式或版本不受支持。") }
    return a
  }
  func additions(to old: Archive) -> Archive {
    var ids = Set(old.pages.map(\.id))
    var keys = Set(old.trades.map(\.signature))
    var tradeIDs = Set(old.trades.map(\.id))
    let fresh = pages.filter { ids.insert($0.id).inserted }
    let rows = trades.filter { row in
      guard !keys.contains(row.signature), !tradeIDs.contains(row.id) else { return false }
      keys.insert(row.signature)
      tradeIDs.insert(row.id)
      return true
    }
    return Archive(version: version, pages: fresh, trades: rows)
  }
  func merge(journal: URL = LocalFiles.journal, file: URL = LocalFiles.trades) throws -> String {
    let old = try Self(
      version: 1, pages: LocalFiles.read(Page.self, journal),
      trades: LocalFiles.read(Posting.self, file))
    let changes = additions(to: old)
    let fresh = changes.pages
    let rows = changes.trades
    guard !fresh.isEmpty || !rows.isEmpty else { return "没有需要恢复的新记录。" }
    try LocalFiles.write((old.pages + fresh).sorted { $0.date > $1.date }, journal)
    do { try LocalFiles.write(old.trades + rows, file) } catch {
      try LocalFiles.write(old.pages, journal)
      throw error
    }
    return "已恢复 \(fresh.count) 篇手记、\(rows.count) 条流水。重复项保留本机版本。"
  }
}

// Quantities belong to the local lots, not to their market benchmarks.
extension Lot {
  var units: Double? {
    ["标普 500 ETF": 60, "中证 500 ETF": 600, "比特币": 0.28, "黄金": 6, "纳斯达克 ETF": 40][name]
  }
  var role: String {
    ["标普 500 ETF": "核心", "中证 500 ETF": "卫星", "比特币": "卫星", "黄金": "防守"][name] ?? "历史持仓"
  }
  func dailyMove(_ day: Int) -> Double? {
    guard let end = value(day), let prior = value(day - 1) ?? (day == bought ? cost : nil),
      prior > 0
    else { return nil }
    return (end / prior - 1) * 100
  }
}
struct FillRecord: Identifiable {
  let lot: Lot
  let sale: Bool
  var day: Int { sale ? lot.exit!.day : lot.bought }
  var id: String { lot.name + String(day) }
  var amount: Double? { sale ? lot.exit?.proceeds : lot.cost }
  var price: Double? {
    guard let amount, let n = lot.units, n > 0 else { return nil }
    return amount / n
  }
  // Value both sides at the fill price. Same-day purchases form one batch.
  var weight: Double? {
    guard let amount else { return nil }
    let close = Book.snapshot(day).equity
    let adjusted = Book.lots.filter { $0.bought == day }.reduce(close) {
      $0 + $1.cost - ($1.value(day) ?? $1.cost)
    }
    let base = adjusted + (sale ? (lot.exit?.fee ?? 0) : 0)
    return base > 0 ? amount / base * 100 : nil
  }
  static let all: [FillRecord] = Book.lots.flatMap { lot in
    [FillRecord(lot: lot, sale: false)]
      + (lot.exit == nil ? [] : [FillRecord(lot: lot, sale: true)])
  }.sorted { $0.day > $1.day }
}
extension Book {
  static var unitValue: Double? { lifetimeRate.map { 1 + $0 / 100 } }
  static var coveredCosts: Int { lots.filter { $0.cost.isFinite && $0.cost > 0 }.count }
  static var rounding: Double {
    (daily * 100).rounded() / 100
      - contributions.reduce(0) { $0 + ($1.amount * 100).rounded() / 100 }
  }
  static func rangeProfit(_ day: Int) -> Double { cumulativeProfit(0) - cumulativeProfit(day) }
}

// Independent monthly price scenario. Each rolling window starts with fresh capital.
struct Trial {
  static let capital = 100000.0
  static func monthDate(_ month: Int) -> Date {
    ReplayCalendar.calendar.date(byAdding: .month, value: month - 120, to: ReplayCalendar.latest)!
  }
  static func stamp(_ month: Int) -> String {
    let d = ReplayCalendar.calendar.date(
      byAdding: .month, value: month - 120, to: ReplayCalendar.latest)!
    return dateLabel(
      ReplayCalendar.calendar.dateComponents([.day], from: ReplayCalendar.latest, to: d).day!)
  }
  static let prices: [[Double]] = [0, 1].map { asset in
    var index = 100.0
    var series = [index]
    for m in 1...120 {
      let t = Double(m)
      let change =
        asset == 0
        ? 0.009 + 0.031 * sin(t * 0.48) + 0.019 * cos(t * 1.76)
        : 0.004 + 0.052 * sin(t * 0.37) + 0.029 * cos(t * 1.19)
      let shock: [Int: Double] = [
        39: -0.14, 40: -0.09, 41: 0.11, 42: 0.06, 69: -0.09, 70: -0.06, 75: 0.08,
      ]
      index *= 1 + change + (shock[m] ?? 0) * (asset == 0 ? 1 : 1.25)
      series.append(index)
    }
    return series
  }
  struct Result {
    let values: [Double]
    let cash, fees: Double
    var end: Double { values.last! }
    var gain: Double { end - Trial.capital }
    var rate: Double { gain / Trial.capital * 100 }
    var curve: [Double] { values.map { ($0 / Trial.capital - 1) * 100 } }
    var drawdown: Double { RecoverySpan(values)?.depth ?? 0 }
    var volatility: Double {
      let r = zip(values, values.dropFirst()).map { $1 / $0 - 1 }
      guard r.count > 1 else { return 0 }
      let mean = r.reduce(0, +) / Double(r.count)
      return sqrt(r.reduce(0) { $0 + pow($1 - mean, 2) } / Double(r.count - 1) * 12) * 100
    }
  }
  let start, end: Int
  let feeBP: Double
  var fee: Double { feeBP / 10000 }
  func run(_ ladder: Bool) -> Result {
    let sp = Self.prices[0]
    let mid = Self.prices[1]
    let coreBudget = Self.capital * (ladder ? 0.70 : 1)
    let core = coreBudget / (1 + fee) / sp[start]
    var fees = core * sp[start] * fee
    var cash = Self.capital - coreBudget
    var units = 0.0
    var peak = mid[start]
    var levels = 0
    var values = [Self.capital]
    for m in (start + 1)...end {
      if ladder {
        peak = max(peak, mid[m])
        let fall = 1 - mid[m] / peak
        if levels > 0 && mid[m] >= peak {
          let proceeds = units * mid[m]
          cash += proceeds * (1 - fee)
          fees += proceeds * fee
          units = 0
          levels = 0
        } else if levels < 3 && fall + 1e-10 >= Double(levels + 1) * 0.1
          && cash >= Self.capital * 0.1
        {
          let spend = Self.capital * 0.1
          let net = spend / (1 + fee)
          cash -= spend
          fees += spend - net
          units += net / mid[m]
          levels += 1
        }
      }
      values.append(core * sp[m] + units * mid[m] + cash)
    }
    return Result(values: values, cash: cash, fees: fees)
  }
  struct Window: Identifiable {
    let id: Int
    let own, base: Double
    var gap: Double { own - base }
  }
  var windows: [Window] { rolling(months: 12) }
  func rolling(months: Int) -> [Window] {
    guard months > 0, end - start >= months else { return [] }
    return (start...(end - months)).map { i in
      let t = Trial(start: i, end: i + months, feeBP: feeBP)
      return Window(id: i, own: t.run(true).rate, base: t.run(false).rate)
    }
  }
}

struct TriggerDistance {
  let price, limit: Double
  var drop: Double { price > 0 ? max(0, (price - limit) / price * 100) : 0 }
  var state: String {
    guard price > 0 && limit > 0 else { return "待核实" }
    return price <= limit ? "已到" : drop <= 5.0000001 ? "接近" : "尚远"
  }
  var detail: String { price <= limit ? "仅价格到位" : "还需下跌 " + number(drop) + "%" }
}

/// Deepest peak-to-trough loss. Equal highs restart the clock. An open loss has no recovery date.
struct RecoverySpan {
  let peak, low: Int
  let recovery: Int?
  let depth: Double

  init?(_ values: [Double]) {
    guard !values.isEmpty, values.allSatisfy({ $0.isFinite && $0 > 0 }) else { return nil }
    var high = 0, start = 0, bottom = 0
    var worst = 0.0
    for i in values.indices {
      if values[i] >= values[high] { high = i }
      let loss = values[i] / values[high] - 1
      if loss < worst { worst = loss; start = high; bottom = i }
    }
    guard worst < 0 else { return nil }
    peak = start
    low = bottom
    depth = worst * 100
    recovery = values.indices.dropFirst(bottom + 1).first { values[$0] >= values[start] }
  }
}

extension Trial.Result {
  // Monthly arithmetic excess returns, with a zero risk-free rate.
  var sharpe: Double? {
    guard values.count >= 13, volatility > 1e-10 else { return nil }
    let returns = zip(values, values.dropFirst()).map { $1 / $0 - 1 }
    return returns.reduce(0, +) / Double(returns.count) * 1200 / volatility
  }

  var annualReturn: Double? {
    guard values.count > 1, let first = values.first, first > 0, end > 0 else { return nil }
    return (pow(end / first, 12 / Double(values.count - 1)) - 1) * 100
  }
  var calmar: Double? {
    guard let annualReturn, drawdown < -1e-10 else { return nil }
    return annualReturn / abs(drawdown)
  }
  var newHighMonths: Int {
    guard var peak = values.first else { return 0 }
    var count = 0
    for value in values.dropFirst() where value > peak {
      peak = value
      count += 1
    }
    return count
  }
}

struct HoldingOutcomes {
  let positiveShare, median, worst, best: Double
  init?(_ returns: [Double]) {
    guard !returns.isEmpty else { return nil }
    let sorted = returns.sorted()
    let n = sorted.count
    positiveShare = Double(sorted.filter { $0 > 0 }.count) / Double(n) * 100
    median = (sorted[(n - 1) / 2] + sorted[n / 2]) / 2
    worst = sorted[0]
    best = sorted[n - 1]
  }
}

// Matches the verified daily close and replay exchange rate bundled with the H5 demo.
// The portfolio quote series has a different cutoff and must not trigger this plan.
struct MonthlyReview {
  static let closeDay = "2026-12-04"
  static let peakDay = "2025-10-06"
  static let peak = 124_728.0
  static let line = (peak * 40).rounded() / 100
  static let budget = 1_000_000.0
  static let exchangeRate = 6.664000034332275
  private static let samples: [(hits: Int, count: Int)] = [
    (5468, 5587), (2655, 2793), (1726, 1862), (1256, 1396), (977, 1117),
    (800, 931), (670, 798), (574, 698), (504, 620), (441, 558),
    (397, 507), (354, 465), (329, 429), (301, 399), (281, 372),
    (252, 349), (242, 328), (217, 310), (210, 294), (197, 279),
    (182, 266), (170, 253), (166, 242), (159, 232), (152, 223),
    (143, 214), (133, 206), (129, 199), (122, 192), (117, 186),
    (117, 180)
  ]

  let days: Int
  let date: String
  let close: Double
  let usable: Bool

  init(now: Date = Date(), close: Double = 45_413.76, completed: Bool = true) {
    var calendar = Calendar(identifier: .gregorian)
    calendar.timeZone = TimeZone(identifier: "Asia/Singapore")!
    let today = calendar.startOfDay(for: now)
    let offset = 15 - calendar.component(.day, from: today)
    let fifteenth = calendar.date(byAdding: .day, value: offset, to: today)!
    let next = offset < 0 ? calendar.date(byAdding: .month, value: 1, to: fifteenth)! : fifteenth
    days = calendar.dateComponents([.day], from: today, to: next).day!
    let parts = calendar.dateComponents([.year, .month, .day], from: next)
    date = String(format: "%04d-%02d-%02d", parts.year!, parts.month!, parts.day!)
    self.close = close
    let start = ISO8601DateFormatter().date(from: Self.closeDay + "T00:00:00Z")!
    let elapsed = now.timeIntervalSince(start)
    usable = completed && close.isFinite && close > 0 && elapsed >= 86_400 && elapsed < 259_200
  }

  var qualified: Bool { usable && close <= Self.line }
  var headline: String {
    guard usable else { return "等待新一根已核验日线" }
    return qualified ? "BTC 已达线，本期定投资金全买 BTC" : "BTC 未达线 · 其余买入安排待核对"
  }
  var probability: Double? {
    guard usable, Self.samples.indices.contains(days - 1) else { return nil }
    let sample = Self.samples[days - 1]
    guard sample.count >= 30 else { return nil }
    return Double(sample.hits) / Double(sample.count) * 100
  }
  struct Position: Identifiable {
    let id: String
    let before: Double
    let buy: Double
    let share: Double
    let delta: Double
    var isBTC: Bool { id == "BTC" }
  }
  var total: Double { Book.equity * Self.exchangeRate + (qualified ? Self.budget : 0) }
  var positions: [Position] {
    let assets = [("BTC", "比特币"), ("标普 500", "标普 500 ETF"), ("黄金", "黄金"), ("中证 500 · IC", "中证 500 ETF")]
    let equity = Book.equity * Self.exchangeRate
    guard equity.isFinite && equity > 0 else { return [] }
    return assets.map { title, name in
      let before = Book.lots.filter { $0.name == name }.compactMap { $0.value(0) }.reduce(0, +) * Self.exchangeRate
      let buy = qualified && title == "BTC" ? Self.budget : 0
      let share = (before + buy) / total * 100
      return Position(id: title, before: before, buy: buy, share: share, delta: share - before / equity * 100)
    }
  }
}
