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
      title: mode == .today ? "今日分时" : "区间对比",
      badge: mode == .returns ? market.basis : mode == .candles ? market.quote.session : "USD",
      spacing: 12, isSummary: false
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
  @Environment(\.dynamicTypeSize) private var size
  var body: some View {
    VStack(spacing: 4) {
      Hero(title: "今日投资盈亏", badge: "USD") {
        amount(signed(Book.daily, money: true))
        HStack {
          ReturnTag(value: Book.dailyRate.map { signed($0) + "%" } ?? "待核实")
          Text(Book.headline).font(.subheadline)
        }
      }
      Panel(spacing: 12) {
        VStack(spacing: 0) {
          HStack(spacing: 5) {
            Text("我的资产").font(.headline).foregroundStyle(.primary)
              .frame(maxWidth: .infinity, alignment: .leading)
            if !size.isAccessibilitySize {
              Text("估值 / 日涨跌").frame(maxWidth: .infinity, alignment: .trailing)
              Text("今日价差").frame(maxWidth: .infinity, alignment: .trailing)
              Color.clear.frame(width: 12, height: 1)
            }
          }.font(.footnote).foregroundStyle(.secondary).frame(minHeight: 33)
          if Book.homeGroups.isEmpty { caption("暂无可展示的持仓") }
          ForEach(Book.homeGroups, id: \.asset) { group in
            AssetGroupRow(asset: group.asset, positions: group.positions)
          }
        }
        Divider()
        pair("同期标普 500", signed(quotes[1].change) + "%")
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

private struct AssetGroupRow: View {
  let asset: HomeAsset
  let positions: [HomePosition]
  @State private var expanded = false
  @State private var selected = Set<Int>()
  @Environment(\.accessibilityReduceMotion) private var reduced

  var body: some View {
    Button { expanded.toggle() } label: {
      AssetValueRow(name: asset.rawValue, value: positions.reduce(0) { $0 + $1.value },
                    previous: positions.reduce(0) { $0 + $1.previous }, open: expanded, group: true)
    }
    .accessibilityIdentifier("todayGroup-" + asset.rawValue)
    .accessibilityValue(expanded ? "已展开" : "已收起")
    .buttonStyle(TouchFeedback())
    if expanded {
      VStack(spacing: 0) {
        ForEach(positions, id: \.index) { position in
          let open = selected.contains(position.index)
          Button {
            withAnimation(reduced ? nil : Motion.quick) {
              if open { selected.remove(position.index) } else { selected.insert(position.index) }
            }
          } label: {
            AssetValueRow(name: position.lot.name, value: position.value,
                          previous: position.previous, open: open, group: false)
          }
          .buttonStyle(TouchFeedback())
          .accessibilityIdentifier("todayPosition-" + position.lot.name)
          .accessibilityValue(open ? "已展开" : "已收起")
          if open { PositionDetail(lot: position.lot) }
        }
      }.padding(.leading, 10).padding(.bottom, 8)
    }
  }
}

private struct AssetValueRow: View {
  let name: String
  let value: Double
  let previous: Double
  let open: Bool
  let group: Bool
  @Environment(\.dynamicTypeSize) private var size

  var body: some View {
    let delta = value - previous
    let rate = previous > 0 ? signed(delta / previous * 100) + "%" : "—"
    let change = Text(signed(delta, money: true)).fontWeight(.semibold)
      .foregroundStyle(delta < 0 ? Color.lossRed : .actionGreen)
    let chevron = Image(systemName: "chevron.right").font(.caption2.bold()).foregroundStyle(.secondary)
      .rotationEffect(.degrees(open ? 90 : 0)).accessibilityHidden(true)
    Group {
      if size.isAccessibilitySize {
        VStack(alignment: .leading, spacing: 8) {
          HStack {
            Text(name).bold()
            Spacer()
            chevron
          }
          pair("估值", "$" + number(value))
          pair("日涨跌", rate)
          ViewThatFits(in: .horizontal) {
            HStack {
              Text("今日价差").fixedSize()
              Spacer()
              change.fixedSize()
            }
            VStack(alignment: .leading) {
              Text("今日价差")
              change
            }
          }.font(.subheadline)
        }.padding(.vertical, 12)
      } else {
        HStack(spacing: 5) {
          Text(name).fontWeight(group ? .semibold : .regular)
            .frame(maxWidth: .infinity, alignment: .leading)
          VStack(alignment: .trailing, spacing: 3) {
            Text("$" + number(value))
            Text(rate).font(.caption).foregroundStyle(.secondary)
          }.lineLimit(1).minimumScaleFactor(0.65).frame(maxWidth: .infinity, alignment: .trailing)
          change.lineLimit(1).minimumScaleFactor(0.65).frame(maxWidth: .infinity, alignment: .trailing)
          chevron.frame(width: 12)
        }
      }
    }
    .font(group ? .subheadline : .footnote).monospacedDigit().foregroundStyle(.primary)
    .frame(minHeight: group ? 65 : 46).contentShape(Rectangle())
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
