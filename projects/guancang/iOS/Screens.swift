import SwiftUI

struct Home: View {
  @ViewState var tab = 0
  @StateObject private var refresh = RefreshState()
  @Environment(\.scenePhase) private var phase
  @ViewState private var studio = false
  @ViewState private var covered = false
  @ViewState private var showingData = false
  @Environment(\.accessibilityReduceMotion) var reduceMotion
  let titles = ["今日", "持仓", "策略"]
  let icons = ["chart.xyaxis.line", "chart.pie", "square.3.layers.3d"]
  var body: some View {
    TabView(selection: $tab) {
      ForEach(titles.indices, id: \.self) { i in
        NavigationStack {
          ScrollViewReader { proxy in
            ScrollView {
              if !refresh.message.isEmpty {
                HStack {
                  Text(refresh.message).font(.footnote)
                  if refresh.failed { Button("重试") { Task { await refresh.refresh() } }.disabled(refresh.busy) }
                  Button {
                    refresh.message = ""
                  } label: {
                    Image(systemName: "xmark.circle")
                  }.accessibilityLabel("关闭提示")
                }.padding()
              }
              Feed(tab: i, jump: { proxy.scrollTo("studyTop", anchor: .top) })
            }
            .refreshable { await refresh.refresh() }
            .background(PortfolioBackdrop())
            .modifier(PortfolioHeader(cover: { covered = true }, showData: { showingData = true },
                                      showSettings: { studio = true }))
            .toolbar(.hidden, for: .navigationBar)
            .navigationBarTitleDisplayMode(.inline)
          }
        }
        .tabItem { Label(titles[i], systemImage: icons[i]) }.tag(i)
      }
    }
    .tint(.actionGreen)
    .onAppear {
      if let pending = UserDefaults.standard.object(forKey: "pendingReviewTab") as? Int {
        tab = pending
        UserDefaults.standard.removeObject(forKey: "pendingReviewTab")
      }
    }
    .task(id: phase) {
      guard phase == .active else { return }
      ReviewSignal.pauseLegacyAlerts()
    }
    .onOpenURL { url in
      if url.scheme == "guancang" && url.host == "today" {
        studio = false
        showingData = false
        tab = 0
      }
    }
    .onReceive(NotificationCenter.default.publisher(for: Notification.Name("reviewRoute"))) {
      event in
      studio = false
      showingData = false
      tab = event.object as? Int ?? 0
      UserDefaults.standard.removeObject(forKey: "pendingReviewTab")
    }
    .sheet(isPresented: $studio) {
      Studio(covered: $covered)
    }
    .accessibilityHidden(covered)
    .overlay {
      if covered {
        Button {
          covered = false
        } label: {
          VStack(spacing: 18) {
            Eye(side: 64)
            Text("轻点查看账户").foregroundStyle(.white)
          }
          .frame(maxWidth: .infinity, maxHeight: .infinity)
          .background(Color(red: 20 / 255, green: 25 / 255, blue: 22 / 255))
          .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .ignoresSafeArea()
        .accessibilityIdentifier("reveal")
        .accessibilityAddTraits(.isModal)
      }
    }
    .sheet(isPresented: $showingData) { DataDetails(refresh: refresh).tint(.actionGreen) }
    .task(id: refresh.message) {
      let text = refresh.message
      guard !text.isEmpty, !refresh.failed else { return }
      do { try await Task.sleep(for: .seconds(5)) } catch { return }
      if refresh.message == text { refresh.message = "" }
    }
    .disclosureGroupStyle(DetailExpansion())
    .transaction { transaction in
      if reduceMotion {
        transaction.animation = nil
        transaction.disablesAnimations = true
      }
    }
  }
}
private struct PortfolioHeader: ViewModifier {
  @State private var scrolled = false
  @AppStorage("appearance") private var appearance = PortfolioAppearance.system
  @Environment(\.colorScheme) private var scheme
  let cover: () -> Void
  let showData: () -> Void
  let showSettings: () -> Void

  func body(content: Content) -> some View {
    let page = content.safeAreaInset(edge: .top, spacing: 0) { bar }
    if #available(iOS 18, *) {
      page.onScrollGeometryChange(for: Bool.self) { geometry in
        geometry.contentOffset.y + geometry.contentInsets.top > 140
      } action: { _, next in
        scrolled = next
      }
    } else {
      page
    }
  }

  private var bar: some View {
    HStack(spacing: 5) {
      Button(action: cover) {
        HStack(spacing: 5) {
          Eye()
          Text("观市").font(.subheadline.bold())
        }.frame(minHeight: 44)
      }
      .accessibilityLabel("观市，暂时遮住账户")
      .accessibilityIdentifier("cover")
      Spacer(minLength: 0)
      Button {
        appearance = scheme == .dark ? .light : .dark
      } label: {
        Image(systemName: "circle.lefthalf.filled").frame(width: 44, height: 44)
      }
      .accessibilityLabel(scheme == .dark ? "切换到浅色模式" : "切换到深色模式")
      .accessibilityValue(appearance.title)
      .accessibilityIdentifier("appearance")
      Button(action: showData) {
        ViewThatFits(in: .horizontal) {
          HStack(spacing: 5) {
            Text("12 月 4 日").font(.subheadline)
            Image(systemName: "info.circle")
          }.fixedSize()
          Image(systemName: "info.circle")
        }.frame(minWidth: 44, minHeight: 44)
      }
      .accessibilityLabel("12 月 4 日，行情与核对")
      .accessibilityIdentifier("dataDetails")
      Button(action: showSettings) {
        Image(systemName: "gearshape").frame(width: 44, height: 44)
      }
      .accessibilityLabel("设置")
      .accessibilityIdentifier("studio")
    }
    .font(.title3)
    .buttonStyle(.plain)
    .foregroundStyle(.primary)
    .padding(.horizontal, 16)
    .frame(maxWidth: 600, minHeight: 56)
    .frame(maxWidth: .infinity)
    .background(Color.canvasBase.opacity(scrolled ? 0.92 : 1))
    .background(.ultraThinMaterial)
  }
}

struct Feed: View {
  let tab: Int
  var jump: () -> Void = {}
  var body: some View {
    VStack(alignment: .leading, spacing: 16) {
      if tab != 2 && !Book.complete {
        ContentUnavailableView(
          "估值待核实", systemImage: "exclamationmark.circle",
          description: Text("持仓价格、平仓回款或费用缺失，暂时无法完整对账。"))
      } else {
        switch tab {
        case 0: Today()
        case 1: Holdings()
        default: Strategy(jump: jump)
        }
      }
    }.padding(.horizontal, 16).padding(.bottom, 24).frame(maxWidth: 600).frame(maxWidth: .infinity)
  }
}
struct Today: View {
  @AppStorage("marketAbsolute") private var absolute = false
  private func movement(_ q: Quote) -> String {
    absolute ? signed(q.price - q.price / (1 + q.change / 100)) : signed(q.change) + "%"
  }
  @Namespace private var marketTransition
  @Environment(\.accessibilityReduceMotion) private var reduced
  private struct Selection: Identifiable { let id: Int }
  @ViewState private var selected: Selection?
  var body: some View {
    AssetClose()
    Panel {
      HStack {
        Text("市场行情").font(.title3.bold())
        Spacer()
        Button {
          withAnimation(reduced ? nil : Motion.quick) { absolute.toggle() }
        } label: {
          Label(absolute ? "涨跌额" : "涨跌幅", systemImage: "arrow.left.arrow.right")
            .font(.subheadline.weight(.medium)).frame(minHeight: 44)
        }.accessibilityIdentifier("marketMetric")
          .accessibilityHint("切换全部行情的涨跌额和涨跌幅")
      }.padding(.bottom, -6)
      VStack(spacing: 4) {
        ForEach(quotes.indices, id: \.self) { i in
          let q = quotes[i]
          let tint: Color =
            q.change > 0 ? .actionGreen : .lossRed
          if i > 0 { Divider() }
          Button {
            selected = Selection(id: i)
          } label: {
            ViewThatFits(in: .horizontal) {
              quoteRow(q, movement: movement(q), index: i, tint: tint, compact: false)
              quoteRow(q, movement: movement(q), index: i, tint: tint, compact: true)
              VStack(alignment: .leading, spacing: 5) {
                Text(q.name).bold()
                Trace(lines: [path(q.change, seed: i + 1)], colors: [tint]).frame(height: 35)
                pair(number(q.price), movement(q))
              }
            }.frame(minHeight: 45).contentShape(Rectangle())
          }.buttonStyle(TouchFeedback()).accessibilityIdentifier("marketQuote-\(i)").marketSource(
            i, in: marketTransition)
        }
      }
    }.sheet(item: $selected) { item in
      if #available(iOS 18, *), !reduced {
        MarketDetail(index: item.id).tint(.actionGreen).navigationTransition(
          .zoom(sourceID: item.id, in: marketTransition))
      } else {
        MarketDetail(index: item.id).tint(.actionGreen)
      }
    }
    Panel {
      Text("盈亏贡献").font(.title3.bold())
      ContributionRows(rows: Book.contributions)
      if abs(Book.rounding) >= 0.005 && abs(Book.residual) < 0.005 {
        pair("分项舍入差", signed(Book.rounding, money: true))
      }
      if abs(Book.residual) >= 0.005 { pair("待核实差额", signed(Book.residual, money: true)) }
      LedgerNote(seal: "收笔", text: Marginalia.close(Book.daily))
    }
    PortfolioExplorer()

  }
}
private struct ContributionRows: View {
  let rows: [Entry]
  var body: some View {
    let peak = rows.map { abs($0.amount) }.max() ?? 0
    ForEach(rows, id: \.name) { item in
      let bar = ContributionBar(value: item.amount, gains: peak, losses: peak)
      let figure = Text(signed(item.amount, money: true))
        .font(.subheadline.weight(.semibold)).monospacedDigit()
        .foregroundStyle(item.amount < 0 ? Color.lossRed : .actionGreen)
      ViewThatFits(in: .horizontal) {
        HStack(spacing: 9) {
          Text(item.name).font(.subheadline).frame(width: 100, alignment: .leading)
            .fixedSize(horizontal: false, vertical: true)
          bar.frame(minWidth: 42)
          figure.fixedSize().frame(minWidth: 92, alignment: .trailing)
        }
        VStack(alignment: .leading, spacing: 6) {
          Text(item.name)
          figure
          bar
        }
      }.frame(minHeight: 32)
    }
  }
}

private struct HoldingContribution: View {
  @State private var days = 7
  var body: some View {
    Panel {
      HStack {
        Text("盈亏贡献").font(.title3.bold())
        Spacer()
        Picker("贡献区间", selection: $days) {
          ForEach(Book.contributionPeriods, id: \.self) { period in
            Text(String(period) + " 日").tag(period)
          }
        }.pickerStyle(.menu).labelsHidden().accessibilityIdentifier("contributionDays")
      }
      if let result = Book.holdingContribution(days: days), !result.rows.isEmpty {
        caption(dateLabel(-days) + " 至 " + dateLabel(0) + " · 买卖回款、分红和费用已计入")
        HStack {
          Text("区间合计")
          Spacer()
          Text(signed(result.total, money: true)).monospacedDigit().fontWeight(.semibold)
            .foregroundStyle(result.total < 0 ? Color.lossRed : .actionGreen)
            .lineLimit(1).minimumScaleFactor(0.65).accessibilityIdentifier("contributionTotal")
        }
        ContributionRows(rows: result.rows)
      } else {
        caption("所选区间暂无可核对的盈亏贡献。")
      }
    }
  }
}

private func quoteRow(_ q: Quote, movement: String, index i: Int, tint: Color, compact: Bool)
  -> some View
{
  HStack(spacing: compact ? 6 : 10) {
    if !compact {
      Image(
        systemName: [
          "bitcoinsign", "chart.line.uptrend.xyaxis", "diamond.fill",
          "square.grid.2x2.fill",
        ][i]
      )
      .font(.system(size: 16, weight: .bold)).foregroundStyle(.white)
      .frame(width: 34, height: 34).background(
        [Color.orange, .blue, .brown, .red][i], in: Circle())
    }
    VStack(alignment: .leading, spacing: 3) {
      Text(q.name).bold()
      caption(["近 24 小时", "纽约 16:00", "纽约 17:00", "上海 15:00"][i]).accessibilityLabel(
        q.symbol + "，" + q.cutoff)
    }.frame(minWidth: 74, alignment: .leading)
    Trace(lines: [path(q.change, seed: i + 1)], colors: [tint]).frame(
      minWidth: compact ? 24 : 62, minHeight: 34, maxHeight: 34
    )
    .accessibilityHidden(true)
    VStack(alignment: .trailing, spacing: 3) {
      Text(number(q.price)).bold().lineLimit(1).fixedSize(horizontal: true, vertical: false)
      Text(movement).contentTransition(.opacity).font(.footnote.bold()).foregroundStyle(tint)
        .frame(minWidth: 68).padding(.vertical, 2).background(
          tint.opacity(0.11), in: RoundedRectangle(cornerRadius: 5))
    }.monospacedDigit().frame(minWidth: 85, alignment: .trailing)
    Image(systemName: "chevron.right").font(.caption2).foregroundStyle(.secondary)
  }
}
struct MarketDetail: View {
  private static let samples = quotes.enumerated().map { index, q in
    let intraday = path(q.change, seed: index + 1).map { q.previous * (1 + $0 / 100) }
    let market = ReferenceMarket(rawValue: index)!
    let closes = Array(market.prices.suffix(30))
    let bars = Array(market.bars.suffix(30))
    return (
      intraday: intraday, closes: closes, bars: bars, low: bars.map(\.low).min(),
      high: bars.map(\.high).max()
    )
  }
  let index: Int
  @ViewState private var daily = false
  @ViewState private var sample: Int?
  @Environment(\.dismiss) var dismiss
  var body: some View {
    let q = quotes[index]
    let series = Self.samples[index]
    let data = daily ? series.closes : series.intraday
    NavigationStack {
      ScrollView {
        VStack(alignment: .leading, spacing: 19) {

          let timestamp =
            sample.map {
              daily
                ? dateLabel($0 - 29) + " · 收盘价"
                : "交易时段 " + String($0 * 100 / (data.count - 1)) + "%"
            } ?? q.cutoff
          ViewThatFits(in: .horizontal) {
            HStack {
              caption(q.session).fixedSize()
              Spacer()
              caption(timestamp).fixedSize()
            }
            VStack(alignment: .leading, spacing: 4) {
              caption(q.session)
              caption(timestamp)
            }
          }.monospacedDigit()
          let index = min(sample ?? data.count - 1, data.count - 1)
          let reference = daily && index > 0 ? data[index - 1] : q.previous
          amount(number(data[index]))
          if daily && index == 0 {
            pair("首个交易日", "前收待核实")
          } else {
            pair("较前收 " + number(reference), signed((data[index] / reference - 1) * 100) + "%")
          }
          if daily {
            let bar = series.bars[index]
            HStack {
              metric("开盘", number(bar.open))
              metric("最高", number(bar.high))
              metric("最低", number(bar.low))
            }
          }
          Choices(selection: $daily, options: [(false, "分时"), (true, "日 K")])
          Plot(
            lines: [data], colors: [q.change > 0 ? .actionGreen : .lossRed],
            labels: daily ? ["近 30 个组合日", "12/04"] : ["开盘", "收盘"],
            candles: daily ? series.bars : nil, height: 166, readout: $sample
          ) { i in
            guard daily else {
              return "时段 " + String(i * 100 / (data.count - 1)) + "%   " + number(data[i])
            }
            let c = series.bars[i]
            return "开 " + number(c.open) + "  高 " + number(c.high) + "  低 " + number(c.low) + "  收 "
              + number(c.close)

          }.id(daily).transition(.opacity)
          let low = daily ? series.low : data.min()
          let high = daily ? series.high : data.max()
          if let low, let high {
            HStack {
              metric("区间最低", number(low))
              metric("区间最高", number(high))
            }
          }
        }.padding(24)
      }.navigationTitle(q.name).navigationBarTitleDisplayMode(.inline)
        .toolbar { ToolbarItem(placement: .confirmationAction) { Button("完成") { dismiss() } } }
    }.presentationDetents([.fraction(0.78), .large]).presentationDragIndicator(.visible)
  }
}
struct Holdings: View {
  @State private var adding = false
  @State private var saved = false
  @ViewState private var days = 90
  @ViewState private var offset = 0.0
  @State private var showingProfit = false
  @ViewState private var closed = false
  @AppStorage("useTargets") private var useTargets = true
  @ViewBuilder private var holdingMetrics: some View {
    metric("当前资产", "$" + number(Book.equity)).fixedSize(horizontal: true, vertical: false)
    metric("单位净值", Book.unitValue.map { String(format: "%.4f", $0) } ?? "待核实")
    metric("已建仓", String(1 - Book.start) + " 天")
  }
  var body: some View {
    VStack(spacing: 4) {
      Hero(title: "累计净盈利", badge: "建仓以来 · USD") {
        amount(signed(Book.gain, money: true))
        if let rate = Book.lifetimeRate {
          HStack {
            ReturnTag(value: signed(rate) + "%")
            Text("时间加权回报").font(.subheadline)
          }
        }
      }
      Panel(spacing: 12) {
        ViewThatFits(in: .horizontal) {
          HStack(alignment: .top) { holdingMetrics }
          VStack(alignment: .leading, spacing: 12) { holdingMetrics }
        }
        DisclosureGroup(isExpanded: $showingProfit) {
          pair("累计净投入", "$" + number(Book.invested))
          pair("成本覆盖", String(Book.coveredCosts) + " / " + String(Book.lots.count) + " 笔")

          caption(dateLabel(Book.start) + " 至 " + dateLabel(0) + " · 含已平仓收益")
          ForEach(Book.breakdown.indices, id: \.self) { i in
            let item = Book.breakdown[i]
            DisclosureGroup {
              if i == 2 { caption("按到账日计入") }
              ForEach(Book.components[i].indices, id: \.self) { j in
                let entry = Book.components[i][j]
                let parts = entry.name.components(separatedBy: " · ")
                if i == 2 || i == 3, parts.count == 2 {
                  ledgerLine(parts[1], parts[0], signed(entry.amount, money: true))
                  if j + 1 < Book.components[i].count { Divider() }
                } else {
                  pair(entry.name, signed(entry.amount, money: true))
                }
              }
            } label: {
              VStack(alignment: .leading, spacing: 5) {
                pair(item.name, signed(item.amount, money: true))
                let scale = Book.breakdown.map { abs($0.amount) }.max() ?? 0
                GeometryReader { proxy in
                  Capsule().fill(.primary.opacity(0.09)).overlay(alignment: .leading) {
                    Capsule().fill(item.amount < 0 ? Color.lossRed : Color.actionGreen)
                      .frame(width: proxy.size.width * abs(item.amount) / max(scale, 0.01))
                  }
                }.frame(height: 4).accessibilityHidden(true)
              }
            }
          }
          ForEach(Book.entries(.external), id: \.name) { entry in
            pair(entry.name, signed(entry.amount, money: true))
          }
          caption("回报剔除出入金，未年化。")
        } label: {
          HStack {
            Text("盈利明细")
            Spacer()
            if !showingProfit {
              Text("现金收入 " + signed(Book.breakdown[2].amount, money: true))
                .font(.footnote).foregroundStyle(.secondary)
            }
          }
        }.tint(.actionGreen)
      }
    }
    ShortcutStrip {
      NavigationLink {
        Bookshelf()
      } label: {
        Label("资产账本", systemImage: "tray.full")
      }
      Button {
        adding = true
      } label: {
        Label("记一笔", systemImage: "plus")
      }
      .accessibilityIdentifier("quickEntry")
      NavigationLink {
        AlmanacView()
      } label: {
        Label("投资年册", systemImage: "book.pages")
      }
      NavigationLink {
        Milestones()
      } label: {
        Label("里程碑", systemImage: "seal")
      }
    }.sheet(isPresented: $adding) { ManualEntry { saved = true } }
    if saved {
      HStack {
        NavigationLink {
          Bookshelf(showPending: true)
        } label: {
          Label("已存入待对账", systemImage: "checkmark.circle")
          Image(systemName: "chevron.right").font(.caption)
        }
        Spacer()
        Button("关闭提示", systemImage: "xmark") { saved = false }
          .labelStyle(.iconOnly).frame(width: 44, height: 44)
      }.padding(.horizontal)
    }
    HoldingReturns()
    Allocation(days: $days, offset: $offset, useTargets: useTargets)

    TradeHistory()
    Panel {
      NavigationLink {
        ScrollView {
          AllocationHistory(
            useTargets: $useTargets,
            days: Binding(
              get: { days },
              set: { next in
                offset = max(offset, Double(1 - next))
                days = next
              }))
            .padding().frame(maxWidth: 600)
        }
        .background(PortfolioBackdrop())
        .navigationTitle("历史配置与目标偏离")
      .toolbar(.hidden, for: .tabBar)
        .navigationBarTitleDisplayMode(.inline)
      } label: {
        HStack {
          Text("历史配置与目标偏离")
          Spacer()
          Image(systemName: "chevron.right").font(.caption).foregroundStyle(.secondary)
        }.foregroundStyle(.primary).frame(minHeight: 44)
      }
    }
    Panel {
      Choices(selection: $closed, options: [
        (false, "当前持有 · " + String(Book.snapshot(0).positions.count)),
        (true, "已平仓 · " + String(Book.lots.filter { $0.exit != nil }.count))
      ])
      if closed {
        ForEach(Book.lots.filter { $0.exit != nil }, id: \.name) { lot in
          if let exit = lot.exit {
            DisclosureGroup {
              caption(
                dateLabel(lot.bought) + " 至 " + dateLabel(exit.day) + " · " + lot.account + " · USD"
              )
              pair("成本", "$" + number(lot.cost))
              pair("卖出回款", exit.proceeds.map { "$" + number($0) } ?? "待核实")
              pair("平仓费（已扣）", exit.fee.map { "$" + number($0) } ?? "待核实")
            } label: {
              ledgerLine(
                lot.name, dateLabel(exit.day) + " 平仓",
                lot.netRealized.map { signed($0, money: true) } ?? "净收益待核实")
            }
          }
        }
      } else {
        PositionList(day: 0)
      }
    }
    HoldingContribution()
  }
}

private struct Allocation: View {
  @Binding var days: Int
  @ViewState private var instruments = false
  @Binding var offset: Double
  let useTargets: Bool
  @ViewState private var selection = 0
  @AppStorage("reviewLimit") private var limit = 5
  @Environment(\.accessibilityReduceMotion) private var reduced
  var body: some View {
    let snapshot = Book.snapshot(Int(offset))
    let items = instruments ? Book.instruments(Int(offset)) : Book.categories.indices.map { i in
      AllocationItem(name: Book.categories[i], value: snapshot.categories[i],
                     weight: snapshot.weights[i], target: Book.targets[i])
    }
    let selected = min(selection, items.count - 1)
    let current = items[selected]
    let colors = palette + [Color(red: 169 / 255, green: 178 / 255, blue: 187 / 255), .orange]
    let showTargets = useTargets && !instruments
    Panel {
      HStack {
        Text(offset == 0 ? "当前配置" : "历史配置").font(.title3.bold())
        Spacer()
        DatePicker(
          "回放日期",
          selection: Binding(
            get: { ReplayCalendar.date(Int(offset)) },
            set: { date in
              let day = ReplayCalendar.offset(date)
              if day < 1 - days { days = day >= -364 ? 365 : 730 }
              offset = Double(day)
            }), in: ReplayCalendar.date(Book.start)...ReplayCalendar.latest,
          displayedComponents: .date
        )
        .labelsHidden().environment(\.timeZone, ReplayCalendar.zone).environment(
          \.calendar, ReplayCalendar.calendar
        ).environment(\.locale, Locale(identifier: "zh_CN")).accessibilityIdentifier("replayDate")
        if offset != 0 {
          Button("最新") { withAnimation(reduced ? nil : Motion.settle) { offset = 0 } }
            .font(.footnote.bold()).frame(minWidth: 44, minHeight: 44).accessibilityLabel("回到最新")
        }

      }.frame(minHeight: 44)
      if offset != 0 {
        HStack {
          metric("当日净值", "$" + number(Book.snapshot(Int(offset)).equity))
          metric("截至当日累计盈亏", signed(Book.cumulativeProfit(Int(offset)), money: true))
        }
      }
      Choices(selection: $instruments, options: [(false, "资产类别"), (true, "具体标的")])
      let dial = AllocationDial(labels: items.map(\.name), colors: colors, weights: items.map(\.weight),
                                selected: Binding(get: { selected }, set: { selection = $0 }))
      let legend = VStack(spacing: 2) {
        ForEach(items.indices, id: \.self) { i in
          let item = items[i]
          Button {
            withAnimation(reduced ? nil : Motion.quick) { selection = i }
          } label: {
            HStack(spacing: 5) {
              Image(systemName: selected == i ? "checkmark.circle.fill" : "circle.fill")
                .font(.caption).foregroundStyle(colors[i % colors.count]).accessibilityHidden(true)
              Text(item.name).font(.subheadline)
              Spacer(minLength: 4)
              VStack(alignment: .trailing, spacing: 2) {
                Text(number(item.weight) + "%").font(.subheadline.weight(.semibold)).monospacedDigit()
                if showTargets, let target = item.target {
                  Text("目标 " + String(Int(target)) + "%").font(.caption).foregroundStyle(.secondary)
                }
              }
            }.frame(minHeight: 44).contentShape(Rectangle())
          }.buttonStyle(TouchFeedback())
            .accessibilityIdentifier("allocation-" + (instruments ? item.name : String(i)))
            .accessibilityLabel(item.name + " " + number(item.weight) + "% · " + number(item.value) + " 美元"
              + (showTargets ? "，目标 " + String(Int(Book.targets[i])) + "%" : ""))
            .accessibilityAddTraits(selected == i ? .isSelected : [])
        }
      }
      ViewThatFits(in: .horizontal) {
        HStack(spacing: 8) {
          dial.frame(width: 156, height: 156)
          legend.fixedSize(horizontal: true, vertical: false).frame(maxWidth: .infinity)
        }
        HStack(spacing: 4) {
          dial.frame(width: 130, height: 130)
          legend.fixedSize(horizontal: true, vertical: false).frame(maxWidth: .infinity)
        }
        VStack(spacing: 8) {
          dial.frame(width: 178, height: 178)
          legend
        }
      }
      Slider(value: $offset, in: Double(1 - days)...0, step: 1).tint(.actionGreen).accessibilityLabel(
        "回看配置日期"
      )
      .accessibilityValue(dateLabel(Int(offset)))
      HStack {
        caption(dateLabel(1 - days))
        Spacer()
        caption("最新")
      }.padding(.top, -10)
      Divider()
      HStack(alignment: .firstTextBaseline) {
        metric(current.name + "市值", "$" + number(current.value))
        if showTargets, let target = current.target {
          metric(current.name + "目标", number(target) + "%")
        } else {
          metric("资产净值", "$" + number(snapshot.equity))
        }
      }
      if useTargets, let gap = current.gap {
        let direction = abs(gap) < 0.005 ? "与目标一致"
          : (gap > 0 ? "高于" : "低于") + "目标 " + number(abs(gap)) + " 个百分点"
        if instruments, let target = current.target {
          DisclosureGroup("标的目标") { pair("目标 " + number(target) + "%", direction) }
        } else {
          caption(direction)
        }
      }
      if offset != 0 {
        Divider()
        Text(dateLabel(Int(offset)) + " 持仓").font(.headline)
        PositionList(day: Int(offset)).accessibilityElement(children: .contain)
          .accessibilityIdentifier("historicalPositions")
      }
      if showTargets, let largest = items.max(by: { abs($0.gap ?? 0) < abs($1.gap ?? 0) }),
         largest.id != current.id, let gap = largest.gap, abs(gap) >= Double(limit) {
        Text(largest.name + "偏离最大，" + (gap >= 0 ? "高于" : "低于") + "目标 "
          + number(abs(gap)) + " 个百分点").font(.subheadline).monospacedDigit()
      }
      LedgerNote(seal: "流年", text: Marginalia.history(Int(offset)))
    }
  }
}

private struct AllocationHistory: View {
  @AppStorage("reviewLimit") private var limit = 5
  @ViewState private var stacked = true
  @ViewState private var sample: Int?
  @Binding var useTargets: Bool
  @Binding var days: Int
  var body: some View {
    let series = Book.history[days]!
    Panel {
      Choices(selection: $stacked, options: [(true, "配置占比"), (false, "权重走势")])
      Choices(selection: $days, options: [(30, "30 日"), (90, "90 日"), (365, "1 年"), (730, "全部")])
        .onChange(of: days) { _, _ in sample = nil }
      Plot(
        lines: series, colors: palette, labels: [dateLabel(1 - days), dateLabel(0)],
        stacked: stacked, readout: $sample
      ) { i in
        dateLabel(1 - days + i) + "  "
          + series.indices.map { Book.categories[$0] + " " + number(series[$0][i]) + "%" }.joined(
            separator: " · ")
      }.id(String(days) + String(stacked))
      if let sample { caption(dateLabel(min(sample, days - 1) + 1 - days)) }
      let compare = useTargets
      let heading = sample == nil ? "当前" : "当日占比"
      let index = min(sample ?? days - 1, days - 1)
      ViewThatFits(in: .horizontal) {
        Grid(alignment: .trailing, horizontalSpacing: 16, verticalSpacing: 17) {
          GridRow {
            Text("资产").gridColumnAlignment(.leading)
            Text(heading)
            if compare {
              Text("目标")
              Text("偏离天数")
            }
          }.font(.caption).foregroundStyle(.secondary)
          ForEach(series.indices, id: \.self) { i in
            let count = series[i].filter { abs($0 - Book.targets[i]) >= Double(limit) }.count
            GridRow {
              HStack(spacing: 7) {
                Capsule().fill(palette[i]).frame(width: 4, height: 16)
                Text(Book.categories[i])
                Spacer(minLength: 0)
              }
              Text(number(series[i][index]) + "%")
                .bold()
              if compare {
                Text(String(Int(Book.targets[i])) + "%").foregroundStyle(.secondary)
                Text(String(count) + " 天")
              }
            }
          }
        }.font(.subheadline).monospacedDigit()
        VStack(alignment: .leading, spacing: 16) {
          ForEach(series.indices, id: \.self) { i in
            let count = series[i].filter { abs($0 - Book.targets[i]) >= Double(limit) }.count
            ledgerLine(
              Book.categories[i], heading,
              number(series[i][index]) + "%")
            if compare {
              pair("目标 " + String(Int(Book.targets[i])) + "%", "偏离 " + String(count) + " 天")
            }
          }
        }
      }.padding(.vertical, 6)
      Toggle("目标配置", isOn: $useTargets).font(.subheadline)
      if useTargets {
        Picker("复核线", selection: $limit) {
          Text("3 个百分点").tag(3)
          Text("5 个百分点").tag(5)
        }
        caption("按日终统计。")
      }
    }
  }
}

extension View {
  @ViewBuilder fileprivate func marketSource(_ index: Int, in space: Namespace.ID) -> some View {
    if #available(iOS 18, *) { matchedTransitionSource(id: index, in: space) } else { self }
  }
}

private struct PositionList: View {
  @ViewState private var byAccount = false
  let day: Int
  var body: some View {
    let snapshot = Book.snapshot(day)
    let active = Book.lots.filter { $0.value(day) != nil }.sorted {
      $0.value(day)! > $1.value(day)!
    }
    Choices(selection: $byAccount, options: [(false, "按资产"), (true, "按账户")])
    if byAccount {
      let accounts = active.map(\.account).reduce(into: [String]()) { names, account in
        if !names.contains(account) { names.append(account) }
      }
      ForEach(accounts, id: \.self) { account in
        Text(account).font(.headline)
        positionRows(active.filter { $0.account == account }, equity: snapshot.equity)
      }
    } else {
      positionRows(active, equity: snapshot.equity)
    }
    pair("现金", "$" + number(snapshot.cash))
    Divider()
    pair("资产净值", "$" + number(snapshot.equity)).bold()
  }

  private func positionRows(_ lots: [Lot], equity: Double) -> some View {
    ForEach(lots, id: \.name) { lot in
      if let value = lot.value(day) {
        DisclosureGroup {
          PositionFacts(lot: lot, day: day, value: value)
        } label: {
          let left = VStack(alignment: .leading, spacing: 4) {
            Text(lot.name)
            caption("$" + number(value) + " · " + lot.account)
          }
          let right = VStack(alignment: .trailing, spacing: 4) {
            Text(number(value / equity * 100) + "%")
            caption(String(day - lot.bought + 1) + " 天　" + (lot.dailyMove(day).map { signed($0) + "%" } ?? "—"))
          }
          ViewThatFits(in: .horizontal) {
            HStack {
              left.fixedSize()
              Spacer()
              right.fixedSize()
            }
            VStack(alignment: .leading) { left; right }
          }.monospacedDigit()
        }
      }
    }
  }

}

struct DataDetails: View {
  @ObservedObject var refresh: RefreshState
  @AppStorage("checkedAt") private var checked: Double = 0
  @Environment(\.dismiss) private var dismiss
  var body: some View {
    NavigationStack {
      details.toolbar {
        ToolbarItem(placement: .confirmationAction) { Button("完成") { dismiss() } }
      }
    }
  }
  private var details: some View {
    ScrollView {
      VStack(alignment: .leading, spacing: 18) {
        Panel {
          pair("组合日终", dateLabel(0) + " · 北京时间")
          pair("计价", "美元")
          Divider()
          Label("本机记录", systemImage: "internaldrive")
          if checked > 0 {
            caption(
              "上次核对 "
                + Date(timeIntervalSince1970: checked).formatted(
                  date: .abbreviated, time: .shortened))
          }
          Button(refresh.busy ? "正在核对…" : "重新核对行情与账本") { Task { await refresh.refresh() } }
            .disabled(refresh.busy)
          if !refresh.message.isEmpty { Text(refresh.message).font(.footnote) }
        }
        Panel {
          Text("行情截点").font(.headline)
          ForEach(quotes, id: \.symbol) { quote in
            ViewThatFits(in: .horizontal) {
              HStack {
                Text(quote.name).fixedSize()
                Spacer()
                Text(quote.cutoff).font(.footnote).foregroundStyle(.secondary).fixedSize()
              }
              VStack(alignment: .leading) {
                Text(quote.name)
                caption(quote.cutoff)
              }
            }
          }
        }
      }.padding().frame(maxWidth: 600)
    }.background(PortfolioBackdrop()).navigationTitle("行情与核对").navigationBarTitleDisplayMode(
      .inline
    )
  }
}

struct PositionFacts: View {
  let lot: Lot
  let day: Int
  let value: Double
  var showAccount = true
  var body: some View {
    if showAccount { caption(lot.account + " · " + dateLabel(lot.bought) + " 建仓 · USD") }
    pair("买入成本", "$" + number(lot.cost))
    pair("浮动盈亏", signed(value - lot.cost, money: true))
    let income = Book.events.filter {
      $0.kind == .distribution && $0.name == lot.name && $0.day <= day
    }.reduce(0) { $0 + $1.amount }
    pair("累计分红", signed(income, money: true))
    pair("含分红回报", signed((value + income - lot.cost) / lot.cost * 100) + "%")
    caption("按成本计算，未年化。账户费用在组合中扣除。")
  }
}
