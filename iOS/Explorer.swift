import SwiftUI

enum ChartMode: String, CaseIterable {
  case today = "分时"
  case returns = "收益率"
  case equity = "净值"
  case candles = "标的 K 线"
}
struct PortfolioExplorer: View {
  @ViewState private var mode = ChartMode.returns
  @ViewState private var market = ReferenceMarket.sp
  @ViewState private var days = 5
  @ViewState private var sample: Int?

  private static let intraday = path(Book.daily, seed: 3, count: 97)
  private static let windows = [1, 3, 5, 10, 30, 60, 360, 365, 729, 1095, 1826, 3652]
  private func label(_ n: Int) -> String {
    switch n {
    case 365: return "1 年"
    case 729: return "建仓以来"
    case 1095: return "3 年"
    case 1826: return "5 年"
    case 3652: return "10 年"
    default: return String(n) + " 日"
    }
  }
  private func time(_ i: Int) -> String { String(format: "%02d:%02d", i / 4, i % 4 * 15) }
  var body: some View {
    Hero(
      title: "区间对比", badge: mode == .returns ? market.basis : mode == .equity ? "含出入金 · USD" : "",
      spacing: 12, centered: false
    ) {
      if mode != .today {
        if mode != .candles { pair("区间投资盈亏", signed(Book.rangeProfit(-days), money: true)) }
      }
      Choices(selection: $mode, options: ChartMode.allCases.map { ($0, $0.rawValue) })
      if mode != .today {
        HStack {
          Menu {
            Picker("区间", selection: $days) {
              ForEach(Self.windows.filter { $0 <= -Book.start }, id: \.self) { n in Text(label(n)).tag(n) }
            }
          } label: {
            Label(label(days), systemImage: "calendar")
          }.accessibilityIdentifier("historyRange")
          Spacer()
          if mode != .equity {
            Menu {
              Picker("市场", selection: $market) {
                ForEach(ReferenceMarket.allCases) { item in Text(item.name).tag(item) }
              }
            } label: {
              Label((mode == .returns ? "对比 " : "") + market.name, systemImage: "chevron.down")
            }.accessibilityIdentifier("referenceMarket")
          }
        }.portfolioAction()
      }
      chart.id(mode.rawValue + String(days) + market.name)
      if mode != .today { DateProbe(days: days, sample: $sample) }
    }.onChange(of: mode) { _, _ in sample = nil }.onChange(of: days) { _, _ in sample = nil }
      .onChange(of: market) { _, _ in sample = nil }
  }
  @ViewBuilder private var chart: some View {
    let i = min(max(0, sample ?? days), days)
    let dates = [dateLabel(-days), dateLabel(0)]
    switch mode {
    case .today:
      let line = Self.intraday
      pair(time(min(sample ?? 96, 96)), signed(line[min(sample ?? 96, 96)], money: true))
      Plot(
        lines: [line], colors: [.actionGreen], labels: ["00:00", "12:00", "24:00"], height: 78,
        readout: $sample
      ) { j in time(j) + "  " + signed(line[j], money: true) }
    case .returns:
      if let portfolio = Book.comparison(days)?.first {
        let reference = Book.relative(market.prices, days: days)
        HStack {
          metric("组合", signed(portfolio[i]) + "%").foregroundStyle(Color.actionGreen)
          metric(market.name, signed(reference[i]) + "%").foregroundStyle(Color.blue)
        }
        Plot(
          lines: [portfolio, reference], colors: [.actionGreen, .blue], labels: dates, readout: $sample
        ) { j in
          dateLabel(j - days) + "　组合 " + signed(portfolio[j]) + "%　" + market.name + " "
            + signed(reference[j]) + "%"
        }
        pair(dateLabel(i - days), signed(portfolio[i] - reference[i]) + " 个百分点")

      } else {
        caption("同期估值或资金记录不足")
      }
    case .equity:
      let values = Book.snapshots.suffix(days + 1).map(\.equity)
      pair(dateLabel(i - days) + " 净值", "$" + number(values[i]))
      Plot(lines: [values], colors: [.actionGreen], labels: dates, readout: $sample) { j in
        dateLabel(j - days) + "　$" + number(values[j])
      }

    case .candles:
      let prices = Array(market.prices.suffix(days + 1))
      let bars = Array(market.bars.suffix(days + 1))
      let bar = bars[i]
      pair(dateLabel(i - days) + " · " + market.name, number(bar.close))
      Plot(lines: [prices], colors: [.actionGreen], labels: dates, candles: bars, readout: $sample) {
        j in
        let c = bars[j]
        return dateLabel(j - days) + "　开 " + number(c.open) + "　高 " + number(c.high) + "　低 "
          + number(c.low) + "　收 " + number(c.close)
      }
      pair("开 " + number(bar.open), "低 " + number(bar.low) + "　高 " + number(bar.high))
      caption(market.quote.session)
    }
  }
}

struct InstrumentAllocation: View {
  @AppStorage("reviewLimit") private var limit = 5
  let day: Int
  let targets: Bool
  var body: some View {
    let items = Book.instruments(day)
    let scale = max(1, items.map { max($0.weight, targets ? ($0.target ?? 0) : 0) }.max() ?? 100)
    VStack(alignment: .leading, spacing: 16) {
      ForEach(items) { item in
        VStack(alignment: .leading, spacing: 7) {
          ledgerLine(item.name, "$" + number(item.value), number(item.weight) + "%")
            .accessibilityElement(children: .combine).accessibilityIdentifier("allocation-" + item.name)
          GeometryReader { geo in
            ZStack(alignment: .leading) {
              Meter(fraction: item.weight / scale, color: .actionGreen)
              if targets, let target = item.target {
                Capsule().fill(.primary).frame(width: 2, height: 17).offset(
                  x: (geo.size.width - 2) * target / scale)
              }
            }
          }.frame(height: 17).accessibilityHidden(true)
          if targets {
            if let target = item.target, let gap = item.gap {
              let direction =
                abs(gap) < 0.005 ? "符合目标" : (gap > 0 ? "高 " : "低 ") + number(abs(gap)) + " 个百分点"
              pair(
                "目标 " + String(Int(target)) + "%", (item.exceeds(limit) ? "需复核 · " : "") + direction
              )
            } else {
              caption("未设目标")
            }
          }
        }
      }
    }
  }
}

struct ChartViewer: View {
  let lines: [[Double]]
  let colors: [Color]
  let candles: [Candle]?
  let stacked: Bool
  var dashedBenchmark = false
  let detail: (Int) -> String
  @Environment(\.dismiss) private var dismiss
  @ViewState private var zoom = 1.0
  @GestureState private var pinch = 1.0
  @ViewState private var position = 1.0
  @GestureState private var drag = 0.0
  @ViewState private var moving = false
  @ViewState private var selected: Int?
  var body: some View {
    let last = lines[0].count - 1
    let maximum = max(1.0, Double(last) / 2)
    let factor = min(maximum, max(1, zoom * pinch))
    let span = max(1, Int((Double(last) / factor).rounded()))
    let room = last - span
    NavigationStack {
      GeometryReader { geo in
        let width = max(1, geo.size.width - 40)
        let shift = drag / width * Double(span)
        let first = min(room, max(0, Int((position * Double(room) - shift).rounded())))
        let end = first + span
        let window = lines.map { Array($0[first...end]) }
        ScrollView {
          VStack(alignment: .leading, spacing: 16) {
            Text(detail(first + min(selected ?? span, span))).monospacedDigit().frame(
              minHeight: 48, alignment: .leading)
            let domain = ChartDomain(
              window, stacked: stacked, candles: candles.map { Array($0[first...end]) })
            HStack {
              metric("可见最低", number(domain.low))
              metric("可见最高", number(domain.high))
            }
            ZStack {
              Plot(
                lines: window, colors: colors, labels: [],
                candles: candles.map { Array($0[first...end]) }, stacked: stacked,
                height: max(200, geo.size.height * 0.43), expandable: false,
                dashedBenchmark: dashedBenchmark, readout: $selected
              ) { i in detail(first + i) }
              .allowsHitTesting(!moving)
              if moving {
                Color.clear.contentShape(Rectangle()).gesture(
                  DragGesture().updating($drag) { v, state, _ in state = v.translation.width }
                    .onEnded { v in
                      if room > 0 {
                        position = min(
                          1,
                          max(
                            0, position - v.translation.width / width * Double(span) / Double(room))
                        )
                      }
                    })
              }
            }.simultaneousGesture(
              MagnificationGesture().updating($pinch) { v, state, _ in state = v }.onEnded { v in
                zoom = min(maximum, max(1, zoom * v))
                selected = nil
              })
            if room == 0 { caption("起点　" + detail(first)) }
            if maximum > 1 {
              Choices(selection: $moving, options: [(false, "查值"), (true, "平移")])
              HStack {
                Button {
                  zoom = max(1, zoom / 2)
                } label: {
                  Image(systemName: "minus.magnifyingglass")
                }.disabled(zoom <= 1).accessibilityLabel("缩小")
                Slider(value: $zoom, in: 1...maximum).accessibilityLabel("缩放")
                Button {
                  zoom = min(maximum, zoom * 2)
                } label: {
                  Image(systemName: "plus.magnifyingglass")
                }.disabled(zoom >= maximum).accessibilityLabel("放大")
              }
              if room > 0 {
                Slider(value: $position, in: 0...1).accessibilityLabel("历史位置")
                caption("起点　" + detail(first))
                caption("终点　" + detail(end))
              }
            }
          }.padding(20)
        }
      }.navigationTitle("图表详情").navigationBarTitleDisplayMode(.inline)
        .toolbar {
          if zoom != 1 || selected != nil || moving {
          ToolbarItem(placement: .cancellationAction) {
            Button("还原") {
              zoom = 1
              position = 1
              selected = nil
              moving = false
            }
          }
          }
          ToolbarItem(placement: .confirmationAction) { Button("完成") { dismiss() } }
        }
    }
  }
}

extension ReferenceMarket {
  private static let dailyBars = history.map { line in
    line.indices.map { i in Candle(line, i, range: line[i] * 0.16) }
  }
  var bars: [Candle] { Self.dailyBars[rawValue] }
}

struct AssetClose: View {
  @State private var expanded = Set<String>()
  @Environment(\.accessibilityReduceMotion) private var reduced
  var body: some View {
    VStack(spacing: 4) {
      Hero(title: "今日投资盈亏", badge: "USD", greenBackground: true) {
        amount(signed(Book.daily, money: true))
        HStack {
          ReturnTag(value: Book.dailyRate.map { signed($0) + "%" } ?? "待核实")
          Text(Book.headline).font(.subheadline)
        }
      }
      SummaryDetails(raised: true) {
        VStack(spacing: 12) {
          HStack(spacing: 6) {
            Text("我的资产").font(.headline).frame(maxWidth: .infinity, alignment: .leading)
            Text("估值 / 日涨跌").frame(maxWidth: .infinity, alignment: .trailing)
            Text("今日价差").frame(maxWidth: .infinity, alignment: .trailing)
            Color.clear.frame(width: 12, height: 1)
          }.font(.caption).foregroundStyle(.primary.opacity(0.65))
          ForEach(
            Book.lots.filter { $0.value(0) != nil }.sorted {
              ($0.value(0) ?? 0) > ($1.value(0) ?? 0)
            }, id: \.name
          ) { lot in
            let value = lot.value(0)!
            let delta = value - (lot.value(-1) ?? lot.cost)
            let open = expanded.contains(lot.name)
            Button {
              withAnimation(reduced ? nil : Motion.quick) {
                if open { expanded.remove(lot.name) } else { expanded.insert(lot.name) }
              }
            } label: {
              HStack(spacing: 6) {
                Text(lot.name).frame(maxWidth: .infinity, alignment: .leading)
                VStack(alignment: .trailing, spacing: 3) {
                  Text(lot.units.map { "$" + number(value / $0) } ?? "待核实")
                  Text(lot.dailyMove(0).map { signed($0) + "%" } ?? "—").font(.caption)
                    .foregroundStyle(
                      .primary.opacity(0.68))
                }.frame(maxWidth: .infinity, alignment: .trailing)
                Text(signed(delta, money: true)).bold().foregroundStyle(
                  delta < 0 ? Color.lossRed : Color.actionGreen
                ).frame(maxWidth: .infinity, alignment: .trailing)
                Image(systemName: "chevron.right").font(.caption2.bold())
                  .foregroundStyle(.secondary).frame(width: 12)
                  .rotationEffect(.degrees(open ? 90 : 0))
              }.frame(minHeight: 44).contentShape(Rectangle())
            }.buttonStyle(TouchFeedback()).foregroundStyle(.primary)
              .accessibilityIdentifier("todayPosition-" + lot.name)
              .accessibilityValue(open ? "已展开" : "已收起")
            if open {
              PositionDetail(lot: lot).lineLimit(nil)
                .transition(.opacity)
            }
          }
        }.font(.subheadline).monospacedDigit().lineLimit(2).minimumScaleFactor(0.73)
        Divider()
        if let rate = Book.comparison(1)?[1].last { pair("同期标普 500", signed(rate) + "%") }
        DisclosureGroup("净值与出入金") {
          pair("期初净值", "$" + number(Book.opening))
          pair("期末净值", "$" + number(Book.equity))
          pair("外部净流入", signed(Book.flow, money: true))
          pair("投资盈亏", signed(Book.daily, money: true))
          caption("投资盈亏含分红、扣费用，剔除出入金。")
        }.tint(.actionGreen)
      }
    }
  }
}

struct HoldingReturns: View {
  @Environment(\.colorScheme) private var scheme
  private var portfolioColor: Color { .actionGreen }
  @State private var window = 1
  @State private var sample: Int?

  var days: Int {
    switch window {
    case 0:
      return -ReplayCalendar.offset(
        ReplayCalendar.calendar.date(byAdding: .month, value: -3, to: ReplayCalendar.latest)!)
    case 1: return 365
    case 2: return -(Book.start...0).last(where: { dateLabel($0).hasSuffix(".12.31") })!
    default: return -Book.start
    }
  }
  var body: some View {
    Panel {
      Text("收益率走势").font(.title3.bold())
      if let lines = Book.comparison(days) {
        let i = min(days, max(0, sample ?? days))
        HStack {
          seriesLabel("我的组合", lines[0][i], portfolioColor)
          seriesLabel("标普 500", lines[1][i], .blue)
        }
        Plot(
          lines: lines, colors: [portfolioColor, .blue], labels: [dateLabel(-days), dateLabel(0)],
          height: 142, readout: $sample
        ) { j in
          dateLabel(j - days) + "  组合 " + signed(lines[0][j]) + "%  标普 " + signed(lines[1][j]) + "%"
        }.id(days)
        Choices(selection: $window, options: [(0, "近 3 月"), (1, "近一年"), (2, "今年以来"), (3, "全部")])
        DateProbe(days: days, sample: $sample)
      } else {
        caption("共同估值不足，暂不能对照。")
      }
    }.onChange(of: window) { _, _ in sample = nil }
  }
}
struct DateProbe: View {
  let days: Int
  @Binding var sample: Int?
  var body: some View {
    HStack {
      DatePicker(
        "按日查值",
        selection: Binding(
          get: { ReplayCalendar.date(min(days, max(0, sample ?? days)) - days) },
          set: { sample = max(0, min(days, ReplayCalendar.offset($0) + days)) }),
        in: ReplayCalendar.date(-days)...ReplayCalendar.latest, displayedComponents: .date
      )
      .environment(\.timeZone, ReplayCalendar.zone).environment(\.calendar, ReplayCalendar.calendar)
      .environment(\.locale, Locale(identifier: "zh_CN"))
      if sample != nil { Button("最新") { sample = nil } }
    }.font(.subheadline)
  }
}

struct TradeHistory: View {
  @ViewBuilder func row(_ item: FillRecord) -> some View {
    let weight = item.weight.map { number($0) + "%" } ?? "待核实"
    ledgerLine(
      (item.sale ? "平仓 · " : "建仓 · ") + item.lot.name, dateLabel(item.day),
      item.sale ? weight + " → 0%" : "0% → " + weight)
    pair("成交单价", item.price.map { "$" + number($0) } ?? "待核实")
    pair("成交数量", item.lot.units.map { String(format: "%g", $0) } ?? "待核实")
    if item.sale { pair("平仓净盈亏", item.lot.netRealized.map { signed($0, money: true) } ?? "待核实") }
  }
  var body: some View {
    Panel {
      Text("最新调仓").font(.title3.bold())
      if let first = FillRecord.all.first { row(first) }
      if FillRecord.all.count > 1 {
        DisclosureGroup("更早调仓") {
          caption("按成交价比较仓位，同日建仓合并。")
          ForEach(Array(FillRecord.all.dropFirst())) { item in
            Divider()
            row(item)
          }
        }
      }
    }
  }
}

private struct PositionDetail: View {
  let lot: Lot
  private let values: [Double]
  private let canPlot: Bool
  @State private var sample: Int?
  init(lot: Lot) {
    self.lot = lot
    let series = Array(lot.marks.prefix(1 - lot.bought))
    values = series
    canPlot = series.count > 1 && series.allSatisfy(\.isFinite)
  }
  var body: some View {
    let index = sample ?? (values.count - 1)
    let day = lot.bought + index
    if let value = lot.value(day) {
      VStack(alignment: .leading, spacing: 12) {
        Divider()
        pair("持仓市值 · " + dateLabel(day), "$" + number(value))
        if canPlot {
          Plot(
            lines: [values], colors: [.actionGreen], labels: [dateLabel(lot.bought), dateLabel(0)],
            height: 154, readout: $sample
          ) { i in
            dateLabel(lot.bought + i) + "  $" + number(values[i])
          }
        }
        Group {
          if sample != nil {
            pair("当日价差", signed(value - (lot.value(day - 1) ?? lot.cost), money: true))
          } else {
            caption(lot.account + " · " + dateLabel(lot.bought) + " 建仓")
          }
        }.frame(minHeight: 24, alignment: .leading)
        PositionFacts(lot: lot, day: day, value: value, showAccount: false)
        Divider()
      }
    }
  }
}
