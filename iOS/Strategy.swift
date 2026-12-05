import SwiftUI

struct Strategy: View {
  var jump: () -> Void = {}
  @AppStorage(LadderRules.key) private var storedRules = Data()
  @ViewState private var writing = false
  @ViewState private var days = 365
  @ViewState private var scenario = 0

  @ViewState private var showLoss = false
  @Environment(\.accessibilityReduceMotion) private var reduced
  private var gate: Gate {
    var g = Gate(rules: .read(storedRules))
    switch scenario {
    case 1: g.quote = nil
    case 2: g.evaluated = false
    case 3: g.available = g.required
    case 4: g.full = true
    case 5: g.quote = 5.30
    case 6, 7, 8, 9: g.available = g.required
    default: break
    }
    return g
  }
  var body: some View {

    let receipt = OrderReceipt(rawValue: scenario)
    let review = ExecutionReview(gate: gate, btc: quotes[0].price, receipt: receipt)
    ExecutionSignal(review: review)
    Panel {

      if review.leadsWithBTC {
        VStack(alignment: .leading, spacing: 4) {
          Text("中证 500 · IC").bold()
          Text(gate.decision + "。" + gate.reason)
        }
      } else {
        ledgerLine(
          "BTC", review.btcValid ? "$" + number(review.btc) + " · 观察价 $" + review.gate.rules.btc.formatted() : "报价待核实",
          !review.btcValid ? "暂停判断" : review.btcReached ? "到价待复核" : (review.btcDistance.state == "接近" ? "接近 · " : "") + review.btcDistance.detail)
      }
      Divider()
      pair("标普 500", "底仓定投")
      Divider()
      pair("黄金", "防守仓 · 规则待定")
      #if DEBUG
        if ProcessInfo.processInfo.arguments.contains("-exerciseOrderStates") {
          DisclosureGroup("订单状态测试") {
            Picker("条件", selection: $scenario.animation(reduced ? nil : Motion.settle)) {
              Text("预算不足").tag(0)
              Text("缺少报价").tag(1)
              Text("尚未收盘").tag(2)
              Text("预算到账").tag(3)
              Text("仓位已满").tag(4)
              Text("价格未到").tag(5)
              ForEach(OrderReceipt.allCases, id: \.rawValue) { Text($0.title).tag($0.rawValue) }
            }.pickerStyle(.menu).portfolioAction()
          }
        }
      #endif
    }.font(.subheadline).contentTransition(.opacity)
    ShortcutStrip {
      NavigationLink {
        StrategyDetails(gate: gate)
      } label: {
        Label("执行规则", systemImage: "slider.horizontal.3")
      }.accessibilityLabel("磐石执行规则")
      NavigationLink {
        Journal()
      } label: {
        Label("复盘手记", systemImage: "book.closed")
      }
      Button {
        writing = true
      } label: {
        Label("写手记", systemImage: "square.and.pencil")
      }
      .accessibilityIdentifier("recordDecision")
      NavigationLink {
        Reminders()
      } label: {
        Label("提醒", systemImage: "bell")
      }
    }.sheet(isPresented: $writing) {
      PageEditor(
        original: Page(
          body: dateLabel(0) + " · " + gate.rules.name + "\n"
            + review.note + "\n\n")
      ) { edited in
        try LocalFiles.upsertPage(edited)
        writing = false
      }
    }
    LongStudy(jump: jump, gate: gate)
    DisclosureGroup("更多对照 · 标普与中证") {
      let curves = Comparison(days: days).curves
      Panel {
        Text("双基准对照").font(.headline)
        Choices(selection: $days, options: [(30, "30 日"), (90, "90 日"), (365, "1 年")])
        BenchmarkReadout(days: days, curves: curves, showLoss: $showLoss)
        Divider()
        Group {
          VStack(alignment: .leading, spacing: 13) {

            ViewThatFits(in: .horizontal) {
              Grid(alignment: .trailing, horizontalSpacing: 18, verticalSpacing: 15) {
                GridRow {
                  Text("组合与基准").gridColumnAlignment(.leading)
                  Text("累计回报")
                  Text("最大回撤")
                }.font(.caption).foregroundStyle(.secondary)
                ForEach(0..<3, id: \.self) { i in
                  GridRow {
                    HStack(spacing: 7) {
                      Circle().fill(comparisonColors[i]).frame(width: 7, height: 7)
                      Text(Comparison.names[i])
                    }
                    Text(signed(curves[i].last!) + "%").bold()
                    Text(signed(Comparison.drawdown(curves[i])) + "%")
                  }
                }
              }.font(.subheadline).monospacedDigit().fixedSize().frame(maxWidth: .infinity)
              VStack(alignment: .leading, spacing: 14) {
                ForEach(0..<3, id: \.self) { i in
                  Text(Comparison.names[i]).bold()
                  pair("累计回报", signed(curves[i].last!) + "%")
                  pair("最大回撤", signed(Comparison.drawdown(curves[i])) + "%")
                }
              }
            }.padding(.vertical, 6)
            ForEach(0..<3, id: \.self) { i in
              if showLoss {
                caption(
                  Comparison.names[i] + " · " + Comparison(days: days).recoveryNote(curves[i]))
                let episodes = Comparison.episodes(curves[i])
                if !episodes.isEmpty {
                  DisclosureGroup(Comparison.names[i] + " · 回撤记录（" + String(episodes.count) + "）") {
                    ForEach(episodes, id: \.peak) { event in
                      VStack(alignment: .leading, spacing: 6) {
                        pair(dateLabel(event.peak - days) + " 前高", signed(event.depth) + "%")
                        caption(
                          dateLabel(event.bottom - days) + " 触底 · 下跌 "
                            + String(event.bottom - event.peak) + " 天")
                        if let end = event.recovery {
                          caption(
                            dateLabel(end - days) + " 收复 · 触底后 " + String(end - event.bottom) + " 天"
                          )
                          Text("从前高到恢复共 " + String(end - event.peak) + " 天").font(
                            .subheadline.bold())
                        } else {
                          Text("已过 " + String(days - event.peak) + " 天，尚未收复").font(
                            .subheadline.bold())
                        }
                        Divider()
                      }.padding(.vertical, 5)
                    }
                  }.font(.subheadline)
                }
              }
              if i > 0 {
                let gap = Comparison.drawdown(curves[0]) - Comparison.drawdown(curves[i])
                caption(
                  abs(gap) < 0.005
                    ? "磐石与该基准的最大回撤相同"
                    : "磐石最大回撤比" + Comparison.names[i] + (gap > 0 ? "浅" : "深") + number(abs(gap))
                      + " 个百分点")
              }
            }
            Divider()
            Text("最差连续 30 日表现").font(.headline)
            ForEach(1..<3, id: \.self) { index in
              Text("相对" + Comparison.names[index]).font(.subheadline.bold())
              caption(Comparison(days: days).worstWindow(against: index))
            }
            caption("同日以 100 美元起步，无外部流量，分红再投，费用与滑点设为零。未计换月成本及保证金占用。")
          }.padding(.top, 12)
        }.tint(.primary)
      }
    }.padding(.horizontal, 6)

  }
}

private struct BenchmarkReadout: View {
  let days: Int
  let curves: [[Double]]
  @Binding var showLoss: Bool
  var body: some View {
    let lossMode = showLoss
    let paths = lossMode ? curves.map(Comparison.underwater) : curves
    BenchmarkChart(
      days: days, paths: paths, lossMode: lossMode, showLoss: $showLoss,
      markers: paths.map { line in lossMode ? (line.firstIndex(of: line.min() ?? 0) ?? 0) : days }
    )
    .id(String(days) + String(lossMode))
  }
}

private struct BenchmarkChart: View {
  let days: Int
  let paths: [[Double]]
  let lossMode: Bool
  @Binding var showLoss: Bool
  let markers: [Int]
  @ViewState private var sample: Int?
  private func difference(_ gap: Double) -> String {
    if abs(gap) < 0.005 { return "持平" }
    let direction = lossMode ? (gap > 0 ? "回撤浅 " : "回撤深 ") : (gap > 0 ? "领先 " : "落后 ")
    return direction + number(abs(gap)) + " 个百分点"
  }
  var body: some View {
    let values = paths.indices.map { paths[$0][sample ?? markers[$0]] }
    let summary =
      lossMode
      ? paths.indices.map {
        Comparison.names[$0] + " 最大回撤 " + signed(paths[$0][markers[$0]]) + "%，"
          + dateLabel(markers[$0] - days)
      }.joined(separator: "。") : nil
    let title = lossMode ? (sample == nil ? "磐石最大回撤" : "磐石当日回撤") : "磐石累计回报"
    HStack(spacing: 7) {
      Circle().fill(comparisonColors[0]).frame(width: 8, height: 8)
      caption(
        title + (lossMode && sample == nil ? " · 触底于 " : " · 截至 ")
          + dateLabel((sample ?? markers[0]) - days))
    }
    amount(signed(values[0]) + "%")
    Choices(selection: $showLoss, options: [(false, "累计回报"), (true, "回撤走势")])
    Plot(
      lines: paths, colors: comparisonColors, labels: [dateLabel(-days), dateLabel(0)],
      height: 152, markerIndices: markers, spokenSummary: summary, readout: $sample
    ) { i in
      dateLabel(i - days) + "  "
        + paths.indices.map { Comparison.names[$0] + " " + signed(paths[$0][i]) + "%" }.joined(
          separator: " · ")
    }
    VStack(spacing: 11) {
      ForEach(1..<3, id: \.self) { i in
        let gap = values[0] - values[i]
        let label = HStack(spacing: 9) {
          Capsule().fill(comparisonColors[i]).frame(width: 4, height: 30)
          VStack(alignment: .leading, spacing: 3) {
            Text(Comparison.names[i]).font(.subheadline.weight(.medium))
            Text(signed(values[i]) + "%").font(.footnote).monospacedDigit()
              .foregroundStyle(.secondary)
          }
        }
        let delta = Text(difference(gap))
          .font(.system(.subheadline, design: .rounded, weight: .semibold)).monospacedDigit()
          .foregroundStyle(.primary)
        ViewThatFits(in: .horizontal) {
          HStack {
            label.fixedSize()
            Spacer(minLength: 12)
            delta.fixedSize()
          }
          VStack(alignment: .leading, spacing: 6) {
            label
            delta
          }
        }.frame(maxWidth: .infinity, alignment: .leading).accessibilityElement(children: .combine)
        if i == 1 { Divider() }
      }
    }.padding(.vertical, 3)
  }
}

private struct BTCSignal: View {
  let gate: Gate
  let price: Double
  var body: some View {
    let review = ExecutionReview(gate: gate, btc: price, receipt: nil)
    ledgerLine(
      "BTC", review.btcValid ? "$" + number(price) + " · 观察价 $" + review.gate.rules.btc.formatted() : "报价待核实",
      !review.btcValid ? "暂停判断" : review.btcReached ? "已到价，人工复核" : review.btcDistance.detail)

  }
}
private struct PlanDesk: View {
  let rules: LadderRules
  @State private var level = Gate().quote ?? 4.92
  @State private var btc = quotes[0].price
  @State private var budget = 1200000.0
  @State private var held = 0
  @State private var closed = true
  private var proposed: Gate {
    var value = Gate(rules: rules)
    value.quote = (level * 100).rounded() / 100
    value.available = budget
    value.full = held >= rules.cap
    value.evaluated = closed
    return value
  }
  private var simulated: ExecutionReview { ExecutionReview(gate: proposed, btc: btc, receipt: nil) }
  var body: some View {
    ScrollView {
      VStack(alignment: .leading, spacing: 16) {
        Panel {
          if held == 0 && simulated.leadsWithBTC {
            Text(simulated.scope).font(.headline)
            Text(simulated.decision).font(.title2.bold())
            Text(simulated.reason)
            Divider()
          }
          Text(held == 0 ? "IC 首档" : "IC · 已持有 " + String(held) + " 手").font(.headline)
          Text(proposed.reviewForHoldings(held)).font(.title2.bold())
          if held == 0 {
            caption("收盘参考值 ≤ \(number(rules.entry)) · 首档 \(rules.lots) 手")
          } else if held < rules.cap {
            Text(proposed.additionalBudgetNote).monospacedDigit()
          }

        }
        Panel {
          Text("已有仓位").font(.headline)
          Choices(selection: $held, options: (0...rules.tiers).map { ($0 * rules.lots, $0 == 0 ? "空仓" : String($0 * rules.lots) + " 手") })
          if held == 0 {
            pair("IC 参考值（非指数点位）", number(level))
            Slider(value: $level, in: min(4, rules.entry)...max(6, rules.entry * 1.1), step: 0.01).accessibilityLabel("参考序列")
            Toggle("已到收盘核对时点", isOn: $closed)
          }
          if held < rules.cap {
            pair("已到账预算", "¥" + number(budget))
            Slider(value: $budget, in: 0...max(2_400_000, proposed.required), step: 100).accessibilityLabel("到账预算")
            Button("按本档所需预算推演") { budget = proposed.required }
          }
          Button("还原条件") {
            level = Gate().quote ?? 4.92
            btc = quotes[0].price
            budget = 1_200_000
            held = 0
            closed = true
          }
        }
        Panel {
          BTCSignal(gate: proposed, price: btc)
          Slider(value: $btc, in: min(40000, Double(rules.btc))...max(120000, Double(rules.btc)), step: 1).accessibilityLabel("BTC 价格")
          HStack {
            Button("按 $72,000 推演") { btc = 72000 }
            Spacer()
            Button("到观察价") { btc = Double(rules.btc) }
          }
        }
        Panel {
          DisclosureGroup("本档预算") {
            pair("每手名义金额", "¥1,160,000")
            pair("预留比例", String(rules.reserve) + "%")
            pair("每手预留", "¥" + rules.perLot.formatted())
            pair("本档 \(rules.lots) 手", "¥" + rules.budget.formatted())
            caption("仅计到账资金。交易所保证金另行核实。")
            caption("预算不足时跳过本档，保留核心仓。")
          }
        }
      }.padding().frame(maxWidth: 600)
    }.background(PortfolioBackdrop()).navigationTitle("条件推演").navigationBarTitleDisplayMode(
      .inline)
  }
}

private struct RuleDraft: Equatable {
  var entry: String
  var btc: String
  var rules: LadderRules
  init(_ value: LadderRules) {
    rules = value
    entry = number(value.entry)
    btc = String(value.btc)
  }
  var parsed: LadderRules? {
    let text = entry.replacingOccurrences(of: ",", with: ".")
    guard text.range(of: #"^[0-9]+([.][0-9]{1,2})?$"#, options: .regularExpression) != nil,
      let price = Double(text), let dollars = Int(btc) else { return nil }
    var result = rules
    result.entry = price
    result.btc = dollars
    result.exitNote = result.exitNote.trimmingCharacters(in: .whitespacesAndNewlines)
    return result.valid ? result : nil
  }
}

private struct StrategyDetails: View {
  @Environment(\.dismiss) private var dismiss
  @AppStorage("reviewLimit") private var limit = 5
  @AppStorage("useTargets") private var useTargets = true
  @State private var draft: RuleDraft
  let initial: LadderRules
  @State private var recommended: Bool
  @State private var selected: Int
  @State private var reminderFailed = false
  @State private var saving = false
  private enum Field { case entry, btc, note }
  @FocusState private var typing: Field?
  let gate: Gate

  init(gate: Gate) {
    self.gate = gate
    let preset = LadderRules.presets.firstIndex(of: gate.rules)
    initial = gate.rules
    _draft = State(initialValue: RuleDraft(gate.rules))
    _recommended = State(initialValue: preset != nil)
    _selected = State(initialValue: preset ?? 0)
  }

  private var candidate: LadderRules? {
    recommended ? LadderRules.presets[selected] : draft.parsed
  }
  private func save() {
    guard let rules = candidate, let bytes = try? JSONEncoder().encode(rules) else { return }
    saving = true
    UserDefaults.standard.set(bytes, forKey: LadderRules.key)
    typing = nil
    Task {
      do { try await ReviewSignal.check(); dismiss() }
      catch { saving = false; reminderFailed = true }
    }
  }

  var body: some View {
    ScrollView {
      VStack(alignment: .leading, spacing: 16) {
        Picker("配置方式", selection: $recommended) {
          Text("推荐方案").tag(true)
          Text("自定义").tag(false)
        }.pickerStyle(.segmented).onChange(of: recommended) { _, _ in typing = nil }
        if recommended {
          Panel {
            ForEach(LadderRules.presets.indices, id: \.self) { index in
              let plan = LadderRules.presets[index]
              if index > 0 { Divider() }
              Button {
                selected = index
              } label: {
                HStack {
                  VStack(alignment: .leading, spacing: 5) {
                    Text(plan.name).font(.headline)
                    caption("\(plan.lots) 手 × \(plan.tiers) 档 · 每档 ¥" + plan.budget.formatted())
                  }
                  Spacer()
                  Image(systemName: selected == index ? "checkmark.circle.fill" : "circle")
                    .foregroundStyle(selected == index ? Color.accentColor : Color.secondary)
                }.frame(minHeight: 54).contentShape(Rectangle())
              }.buttonStyle(.plain).accessibilityIdentifier("preset-\(index)")
                .accessibilityAddTraits(selected == index ? .isSelected : [])
            }
          }
          Button("以此方案自定义", systemImage: "slider.horizontal.3") {
            draft = RuleDraft(LadderRules.presets[selected])
            recommended = false
          }.frame(minHeight: 44)
        } else {
          Panel {
            HStack {
              Text("IC 首档参考值 ≤").fixedSize(horizontal: false, vertical: true).layoutPriority(1)
              TextField("0.01–100", text: $draft.entry).keyboardType(.decimalPad)
                .multilineTextAlignment(.trailing).focused($typing, equals: .entry).accessibilityLabel("IC 首档参考值 ≤").accessibilityIdentifier("icEntry")
              if typing == .entry && !draft.entry.isEmpty {
                Button { draft.entry = ""; typing = .entry } label: {
                  Image(systemName: "xmark.circle.fill").foregroundStyle(.secondary)
                    .frame(width: 44, height: 44).contentShape(Rectangle())
                }.accessibilityLabel("清空参考值")
              }
            }.frame(minHeight: 44)
            Divider()
            HStack {
              Text("BTC 观察价 · USD").fixedSize(horizontal: false, vertical: true).layoutPriority(1)
              TextField("整数", text: $draft.btc).keyboardType(.numberPad)
                .multilineTextAlignment(.trailing).focused($typing, equals: .btc).accessibilityLabel("BTC 观察价 · USD")
              if typing == .btc && !draft.btc.isEmpty {
                Button { draft.btc = ""; typing = .btc } label: {
                  Image(systemName: "xmark.circle.fill").foregroundStyle(.secondary)
                    .frame(width: 44, height: 44).contentShape(Rectangle())
                }.accessibilityLabel("清空观察价")
              }
            }.frame(minHeight: 44)
            Divider()
            Stepper("每档 \(draft.rules.lots) 手", value: $draft.rules.lots, in: 1...12)
            Stepper("最多 \(draft.rules.tiers) 档", value: $draft.rules.tiers, in: 1...4)
            Stepper("每手预留 \(draft.rules.reserve)%", value: $draft.rules.reserve, in: 1...100)
            TextField("退出规则备注（仅记录）", text: $draft.rules.exitNote, axis: .vertical)
              .focused($typing, equals: .note).lineLimit(1...4)
            if candidate == nil {
              Text(draft.rules.cap > 12 ? "总仓位不能超过 12 手，请减少手数或档数。" :
                draft.rules.exitNote.count > 160 ? "备注最多 160 字。" :
                "IC 参考值为 0.01 至 100，最多两位小数。BTC 观察价为 1 至 1,000,000 的整数。")
                .font(.footnote).foregroundStyle(.orange)
            }
          }.monospacedDigit()
        }
        if let rules = candidate {
          let preview = Gate(rules: rules, quote: gate.quote, full: gate.full, evaluated: gate.evaluated, available: gate.available)
          let signal = ExecutionReview(gate: preview, btc: quotes[0].price, receipt: nil)
          Panel {
            Text(rules == initial ? "当前信号" : "应用后").font(.subheadline).foregroundStyle(.secondary)
            Text(signal.decision).font(.title2.bold())
            Text(signal.reason).font(.subheadline)
            Divider()
            pair("每档预算", "¥" + rules.budget.formatted())
            pair("仓位上限", "\(rules.cap) 手")
          }
          Panel {
            Text("标普 500 做长期底仓，不卖底仓补阶梯。")
            ExecutionRule("进场", "IC 收盘参考值 ≤ " + number(rules.entry) + "，资金到账后人工复核。")
            ExecutionRule("加仓", "每档 \(rules.lots) 手，最多 \(rules.tiers) 档。预算不足跳过。" + (rules.tiers > 1 ? "后续档位触发价待定。" : ""))
            ExecutionRule("BTC", "到 $" + rules.btc.formatted() + " 复核资金和仓位。")
            ExecutionRule("退出", rules.exitNote.isEmpty ? "退出价和减仓比例待定，不自动交易。" : rules.exitNote)
          }
          Panel {
            DisclosureGroup("仓位与预算") {
              let flagged = Book.instruments(0).filter { $0.exceeds(limit) }.map(\.name)
              pair("配置偏离", useTargets ? (flagged.isEmpty ? "未触发" : flagged.joined(separator: "、") + " 需复核") : "未设置目标")
              pair("账面现金", "$" + number(Book.snapshot(0).cash))
              caption("最低现金储备待定，可用余额以账户为准。")
              pair("IC 每手预留 · \(rules.reserve)%", "¥" + rules.perLot.formatted())
              caption("每手名义金额 ¥1,160,000。保证金、平仓和换月规则需另行核实。")
            }
          }
          LedgerNote(seal: "守约", text: Marginalia.plan(preview))
        }
      }.padding().frame(maxWidth: 600).disabled(saving)
    }.alert("规则已保存，提醒更新失败", isPresented: $reminderFailed) {
      Button("知道了") { dismiss() }
    }.scrollDismissesKeyboard(.interactively).background(PortfolioBackdrop())
      .navigationTitle("磐石执行规则").navigationBarTitleDisplayMode(.inline)
      .toolbar {
        ToolbarItem(placement: .confirmationAction) {
          Button("保存", action: save).disabled(saving || candidate == nil || candidate == initial)
        }
        ToolbarItemGroup(placement: .keyboard) {
          Spacer()
          Button("完成") { typing = nil }
        }
      }
  }
}

private struct LongStudy: View {
  let jump: () -> Void
  let gate: Gate
  private static let initialWindows = Trial(start: 0, end: 120, feeBP: 5).windows
  @State private var windows = Self.initialWindows
  @State private var horizon = 1
  @State private var drawdownMode = false
  @State private var selectedPeriod = true
  @State private var years = 5
  @State private var fee = 5.0
  @State private var sample: Int?
  @State private var offset = 0
  private var study: Trial {
    Trial(start: max(0, 120 - offset - years * 12), end: max(years * 12, 120 - offset), feeBP: fee)
  }
  @Environment(\.colorScheme) private var scheme
  private var strategyColor: Color { scheme == .dark ? .mint : .pine }
  private func gap(_ title: String, _ value: Double, _ up: String, _ down: String) -> some View {
    VStack(alignment: .leading, spacing: 4) {
      caption(title)
      Text(abs(value) < 0.005 ? "持平" : (value > 0 ? up : down) + " " + number(abs(value)))
        .font(.system(.title2, design: .rounded, weight: .semibold)).monospacedDigit()
      if abs(value) >= 0.005 { caption("个百分点") }
    }.frame(maxWidth: .infinity, alignment: .leading).accessibilityElement(children: .combine)
  }
  var body: some View {
    let t = study
    let own = t.run(true)
    let base = t.run(false)
    let i = min(t.end - t.start, max(0, sample ?? t.end - t.start))
    let returns = [own.curve, base.curve]
    let lines = drawdownMode ? returns.map(Comparison.underwater) : returns
    let showingLows = drawdownMode && sample == nil
    let lows = lines.map { line in line.firstIndex(of: line.min() ?? 0) ?? 0 }
    let lowSummary =
      showingLows
      ? "磐石 " + Trial.stamp(t.start + lows[0]) + " " + signed(own.drawdown) + "%，标普 "
        + Trial.stamp(t.start + lows[1]) + " " + signed(base.drawdown) + "%" : nil
    let full = Trial(start: 0, end: 120, feeBP: fee)
    let table = selectedPeriod ? t : full
    let tableOwn = selectedPeriod ? own : full.run(true)
    let tableBase = selectedPeriod ? base : full.run(false)
    let falls = windows.filter { $0.base < 0 }
    VStack(alignment: .leading, spacing: 16) {
      Panel {
        HStack(alignment: .firstTextBaseline) {
          Text("磐石与标普 500").font(.title3.bold())
          Spacer()
          caption("固定规则回测")
        }

        if gate.rules != LadderRules() { caption("下方为原版磐石回测，未套用当前配置。") }
        Choices(selection: $years, options: [(1, "1 年"), (3, "3 年"), (5, "5 年"), (10, "10 年")])

        HStack(alignment: .top, spacing: 14) {
          gap("磐石累计收益", own.rate - base.rate, "高", "低")
          gap("磐石最大回撤", own.drawdown - base.drawdown, "浅", "深")
        }
        Divider()
        Choices(selection: $drawdownMode, options: [(false, "收益曲线"), (true, "回撤曲线")])
        HStack {
          seriesLabel(
            showingLows ? "磐石 · 最大回撤" : "磐石", showingLows ? own.drawdown : lines[0][i],
            strategyColor)
          seriesLabel(
            showingLows ? "标普 500 · 最大回撤" : "标普 500", showingLows ? base.drawdown : lines[1][i],
            .blue)
        }

        Plot(
          lines: lines, colors: [strategyColor, .blue],
          labels: [Trial.stamp(t.start), Trial.stamp(t.end)], height: 170, dashedBenchmark: true,
          markerIndices: showingLows ? lows : (sample == nil ? nil : [i, i]),
          spokenSummary: lowSummary,
          readout: $sample
        ) { j in
          Trial.stamp(t.start + j) + "  磐石 " + signed(lines[0][j]) + "%  标普 "
            + signed(lines[1][j]) + "%"
        }.id(String(years) + "-" + String(offset) + "-" + String(fee))
        DisclosureGroup(sample != nil ? "查值 · " + Trial.stamp(t.start + i) : "查值与区间") {
          if years < 10 {
            Stepper(
              "回测截止 " + Trial.stamp(t.end),
              value: Binding(get: { 120 - offset }, set: { offset = 120 - $0 }),
              in: (years * 12)...120
            ).font(.subheadline)
            if offset != 0 { Button("回到最近一期") { offset = 0 } }
          }
          Divider()
          HStack {
            Text("查值").font(.subheadline)
            DatePicker(
              "按月查值",
              selection: Binding(
                get: { Trial.monthDate(t.start + i) },
                set: { date in
                  let c = ReplayCalendar.calendar
                  let month = c.dateComponents([.year, .month], from: date)
                  let index = (month.year! - 2016) * 12 + month.month! - 12
                  sample = min(t.end - t.start, max(0, index - t.start))
                }), in: Trial.monthDate(t.start)...Trial.monthDate(t.end),
              displayedComponents: .date
            )
            .labelsHidden().accessibilityLabel("按月查值")
            .environment(\.calendar, ReplayCalendar.calendar).environment(
              \.timeZone, ReplayCalendar.zone
            ).environment(\.locale, Locale(identifier: "zh_CN"))
            Spacer(minLength: 4)
            Stepper(
              "逐月", value: Binding(get: { i }, set: { sample = $0 }), in: 0...(t.end - t.start)
            ).labelsHidden()
          }
          if sample != nil { Button("回到期末") { sample = nil } }

        }

      }.id("studyTop")
      Panel {
        Text("最大回撤修复").font(.title3.bold())
        RecoveryRow(name: "磐石", color: strategyColor, result: own, start: t.start)
        Divider()
        RecoveryRow(name: "标普 500", color: .blue, result: base, start: t.start)
        Divider()
        DisclosureGroup("分阶段表现") {
          PeriodTable(fee: fee) { period in
            drawdownMode = false
            years = period
            offset = 0
            sample = nil
            jump()
          }
        }
      }
      Panel {
        Group {
          Text("换个起点").font(.title3.bold())
          Choices(selection: $horizon, options: [(1, "持有 1 年"), (3, "持有 3 年"), (5, "持有 5 年")])
          Text("正收益区间占比").font(.headline)
          PositiveShare(name: "磐石", color: strategyColor, count: windows.filter { $0.own > 0 }.count, total: windows.count)
          PositiveShare(name: "标普 500", color: .blue, count: windows.filter { $0.base > 0 }.count, total: windows.count)
          caption("十年样本逐月起算 · \(windows.count) 个重叠区间")
          Divider()
          HStack {
            metric("磐石领先", "\(windows.filter{$0.gap>0}.count) / \(windows.count)")
            metric(
              "标普下跌时领先",
              falls.isEmpty ? "无下跌窗口" : "\(falls.filter{$0.gap>0}.count) / \(falls.count)"
            )
          }
          if let worst = windows.min(by: { $0.gap < $1.gap }) {
            Divider()
            Button {
              drawdownMode = false
              years = horizon
              offset = 120 - worst.id - horizon * 12
              jump()
              sample = nil
            } label: {
              HStack {
                ledgerLine(
                  "相对表现最弱", Trial.stamp(worst.id) + " 至 " + Trial.stamp(worst.id + horizon * 12),
                  signed(worst.gap) + " 个百分点")
                Image(systemName: "chevron.right").font(.caption).foregroundStyle(.secondary)
              }.frame(minHeight: 44).contentShape(Rectangle())
            }.buttonStyle(TouchFeedback()).accessibilityLabel("查看相对表现最弱的区间").accessibilityValue(
              Trial.stamp(worst.id) + " 起，相对表现最弱，" + signed(worst.gap) + " 个百分点"
            )
            .accessibilityIdentifier("worstYear")
          }
        }
      }
      Panel {
        DisclosureGroup("回测口径") {
          pair("双方初始投入", "$100,000")
          pair("单边费率", number(fee / 100) + "%")
          caption("按合成月度价格回测。IC 实际退出条件待定，未计换月与保证金。")
          caption("组合差异不能单独归因于 IC 阶梯。")
          pair("磐石", "标普 70% · 现金 30%")
          pair("基准", "标普 100%")
          pair("中证 500 回撤分档", "10% / 20% / 30%")
          pair("每档", "初始本金的 10%")
          pair("执行", "每月最多一档，预算不足跳过")
          pair("退出", "收复前高，清空阶梯仓并重置")
          caption("期末不强制卖出。未计分红、税、汇率、利息和滑点。")
          caption("年化波动按月收益样本标准差乘 √12。月末回撤可能低估月内风险。")
        }
        Divider()
        DisclosureGroup("收益与费用明细") {
          Choices(selection: $selectedPeriod, options: [(false, "十年全期"), (true, "图表选段")])
          caption(Trial.stamp(table.start) + " 至 " + Trial.stamp(table.end))
          caption("各投入 $100,000 · 无追加或提取")
          Grid(alignment: .trailing, horizontalSpacing: 12, verticalSpacing: 15) {
            GridRow {
              Text("指标").gridColumnAlignment(.leading)
              Text("磐石简化")
              Text("标普 500")
            }.font(.caption).foregroundStyle(.secondary)
            ForEach(["期末金额", "净赚金额", "累计回报", "最大回撤", "年化波动", "期末现金", "累计费用"], id: \.self) {
              name in
              GridRow {
                Text(name)
                Text(display(tableOwn, name))
                Text(display(tableBase, name))
              }
            }
          }.font(.subheadline).monospacedDigit().minimumScaleFactor(0.72)

        }
      }
      Panel {
        Text("策略风险").font(.title3.bold())
        ExecutionRule("持续上涨", "预留现金可能拖累收益。")
        ExecutionRule("持续下跌", "满仓后仍会亏损，期货另有追保和强平风险。")
        Divider()
        DisclosureGroup("费用敏感性") {
          pair("单边成交费率", number(fee / 100) + "%")
          Slider(value: $fee, in: 0...100, step: 1).accessibilityLabel("单边费用基点")
          pair("当前回报差", signed(own.rate - base.rate) + " 个百分点")
          ForEach([0, 5, 25, 100], id: \.self) { bp in
            let other = Trial(start: t.start, end: t.end, feeBP: Double(bp))
            pair(
              number(Double(bp) / 100) + "% 时回报差",
              signed(other.run(true).rate - other.run(false).rate) + " 个百分点")
          }
          Button("恢复 0.05%") { fee = 5 }
        }
      }
    }
    .onChange(of: fee) { _, _ in refreshWindows() }
    .onChange(of: horizon) { _, _ in refreshWindows() }
    .onChange(of: years) { _, v in
      selectedPeriod = true
      offset = min(offset, 120 - v * 12)
      sample = nil
    }
    .onChange(of: offset) { _, _ in
      selectedPeriod = true
      sample = nil
    }
  }
  private func refreshWindows() {
    windows = Trial(start: 0, end: 120, feeBP: fee).rolling(months: horizon * 12)
  }
  func display(_ r: Trial.Result, _ key: String) -> String {
    switch key {
    case "期末金额": return "$" + number(r.end)
    case "净赚金额": return signed(r.gain, money: true)
    case "累计回报": return signed(r.rate) + "%"
    case "最大回撤": return signed(r.drawdown) + "%"
    case "年化波动": return number(r.volatility) + "%"
    case "期末现金": return "$" + number(r.cash)
    default: return "$" + number(r.fees)
    }
  }
}

private struct ExecutionRule: View {
  let title: String
  let detail: String
  init(_ title: String, _ detail: String) {
    self.title = title
    self.detail = detail
  }
  var body: some View {
    HStack(alignment: .firstTextBaseline, spacing: 18) {
      Text(title).fontWeight(.semibold).fixedSize()
      Text(detail).lineSpacing(4).foregroundStyle(.primary.opacity(0.82))
    }.font(.subheadline).accessibilityElement(children: .combine)
  }
}
private struct ExecutionSignal: View {
  let review: ExecutionReview
  private var gate: Gate { review.gate }
  private var receipt: OrderReceipt? { review.receipt }
  var body: some View {
    Hero(title: review.scope, badge: gate.rules.name) {
      Text(review.decision)
        .font(.system(.largeTitle, design: .rounded, weight: .semibold))
        .foregroundStyle(.white).accessibilityAddTraits(.isHeader)
      if review.skippedForBudget {
        ViewThatFits(in: .horizontal) {
          HStack {
            ReturnTag(value: "每档 \(gate.rules.lots) 手")
            Text("预算还差 ¥" + Int(gate.gap).formatted()).fixedSize()
          }
          VStack(alignment: .leading) {
            ReturnTag(value: "每档 \(gate.rules.lots) 手")
            Text("预算还差 ¥" + Int(gate.gap).formatted())
          }
        }.font(.subheadline).monospacedDigit()
      } else {
        Text(review.reason).font(.subheadline)
      }
      Divider()
      if let receipt {
        pair("成交", String(receipt.filled) + " / 4 手")
        pair("在挂", String(receipt.pending) + " 手")
      } else {
        if review.leadsWithBTC {
          pair("当前价格", "$" + number(review.btc))
          pair("观察价", "$" + gate.rules.btc.formatted())
        } else if !gate.full {
          HStack(alignment: .top) {
            metric("参考值", gate.quote.map(number) ?? "待核实")
            metric("触发线", "≤ " + number(gate.threshold))
            metric("复核时点", gate.evaluated ? "已收盘" : "待收盘")
          }
          VStack(spacing: 9) {
            pair(
              "到账 / 预算",
              "¥" + Int(gate.available).formatted() + " / ¥" + Int(gate.required).formatted())
            ProgressView(value: min(1, gate.available / gate.required)).tint(.white.opacity(0.68))
              .accessibilityLabel("到账比例")
          }

        }
        Divider()
        NavigationLink {
          PlanDesk(rules: gate.rules)
        } label: {
          HStack {
            Label("条件推演", systemImage: "dial.medium")
            Spacer()
            Image(systemName: "chevron.right").font(.caption)
          }.font(.subheadline.weight(.medium)).frame(minHeight: 44).contentShape(Rectangle())
        }.buttonStyle(TouchFeedback()).accessibilityIdentifier("planDesk")
      }
    }
  }
}

private struct RecoveryRow: View {
  let name: String
  let color: Color
  let result: Trial.Result
  let start: Int

  var body: some View {
    if let span = RecoverySpan(result.values) {
      let end = span.recovery ?? (result.values.count - 1)
      let elapsed = end - span.low
      let series = Array(Comparison.underwater(result.curve)[span.peak...end])
      VStack(alignment: .leading, spacing: 8) {
        pair(name, span.recovery == nil ? "期末未修复" : "谷底后 \(elapsed) 个月修复")
        HStack(spacing: 16) {
          Trace(lines: [series], colors: [color], markerIndices: [span.low - span.peak]).frame(maxWidth: .infinity).frame(height: 44)
            .accessibilityHidden(true)
          VStack(alignment: .trailing, spacing: 3) {
            Text(signed(span.depth) + "%").font(.headline)
            caption(String(Trial.stamp(start + span.low).prefix(7)) + " 触底")
          }
        }
        let peak = String(Trial.stamp(start + span.peak).prefix(7))
        let last = String(Trial.stamp(start + end).prefix(7))
        caption(peak + " 前高  ·  " + last + (span.recovery == nil ? " 仍低于前高" : " 收复  ·  全程 \(end - span.peak) 个月"))
      }.monospacedDigit().accessibilityElement(children: .combine)
    } else {
      pair(name, "区间内无回撤")
    }
  }
}

private struct PositiveShare: View {
  let name: String
  let color: Color
  let count, total: Int
  var body: some View {
    let ratio = Double(count) / Double(max(1, total))
    VStack(spacing: 6) {
      pair(name, total == 0 ? "—" : number(ratio * 100) + "%")
      ProgressView(value: ratio).tint(color).accessibilityHidden(true)
    }.accessibilityElement(children: .combine)
      .accessibilityValue("\(total) 个区间中有 \(count) 个盈利")
  }
}

private struct PeriodTable: View {
  let fee: Double
  let select: (Int) -> Void
  var body: some View {
    VStack(spacing: 4) {
      caption("截至 " + Trial.stamp(120) + " · 累计回报")
      row("区间", "磐石", "标普 500", "差值").font(.caption).foregroundStyle(.secondary)
      ForEach([1, 3, 5, 10], id: \.self) { years in
        let trial = Trial(start: 120 - years * 12, end: 120, feeBP: fee)
        let a = trial.run(true).rate
        let b = trial.run(false).rate
        Button { select(years) } label: {
          row("\(years) 年", signed(a) + "%", signed(b) + "%", signed(a - b))
            .frame(minHeight: 44).contentShape(Rectangle())
        }.buttonStyle(TouchFeedback()).accessibilityIdentifier("periodRow-\(years)").accessibilityHint("在主图查看此区间")
      }
      caption("磐石减标普，单位为百分点。")
    }.font(.subheadline).monospacedDigit()
  }
  private func row(_ period: String, _ a: String, _ b: String, _ gap: String) -> some View {
    HStack(spacing: 3) {
      Text(period).frame(width: 45, alignment: .leading)
      ForEach(Array([a,b,gap].enumerated()), id: \.offset) { _, text in
        Text(text).frame(maxWidth: .infinity, alignment: .trailing)
      }
      Image(systemName: "chevron.up.forward").font(.caption2).opacity(period == "区间" ? 0 : 0.55)
    }.lineLimit(1).minimumScaleFactor(0.7)
  }
}
