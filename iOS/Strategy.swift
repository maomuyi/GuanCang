import SwiftUI

struct Strategy: View {
  var jump: () -> Void = {}
  @AppStorage(LadderRules.key) private var storedRules = Data()
  @ViewState private var writing = false
  @State private var previous: Data?
  @State private var noteSaved = false
  @State private var undoError = ""
  @ViewState private var scenario = 0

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
    if let previous {
      UndoBar(title: "执行规则已更新") { self.previous = nil } undo: {
        storedRules = previous
        self.previous = nil
        Task {
          do { try await ReviewSignal.check() }
          catch { undoError = "规则已还原，提醒更新失败。" }
        }
      }
    }
    if !undoError.isEmpty { Text(undoError).font(.footnote) }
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
        StrategyDetails(gate: gate) { previous = $0; undoError = "" }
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
        Label(noteSaved ? "已保存" : "写手记", systemImage: noteSaved ? "checkmark" : "square.and.pencil")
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
        noteSaved = true
      }
    }
    .task(id: noteSaved) {
      guard noteSaved else { return }
      do { try await Task.sleep(for: .seconds(3)) } catch { return }
      noteSaved = false
    }
    LongStudy(jump: jump, gate: gate)
  }
}

private struct DailyStudy: View {
  @State private var days = 365
  @State private var showLoss = false
  var body: some View {
    ScrollView {
      let curves = Comparison(days: days).curves
      VStack(alignment: .leading, spacing: 16) {
        Panel {
          caption("独立日度回测 · 各投入 $100 · 分红再投 · 零费用")
          Choices(selection: $days, options: [(30, "30 日"), (90, "90 日"), (365, "1 年")])
          BenchmarkReadout(days: days, curves: curves, showLoss: $showLoss)
        }
        RecoveryHistory(days: days, curves: curves)
        if days > 30 {
          Panel {
            Text("磐石相对收益最低的 30 天").font(.headline)
            ForEach(1..<3, id: \.self) { index in
              let window = Comparison(days: days).weakestMonth(against: index)
              if index == 2 { Divider() }
              pair("对比" + Comparison.names[index], signed(window.gap) + " 个百分点")
              caption(dateLabel(window.start - days) + " – " + dateLabel(window.end - days))
            }
          }
        }
        caption("期间无出入金，未计滑点、换月成本和保证金占用。")
      }.padding().frame(maxWidth: 600)
    }.background(PortfolioBackdrop()).navigationTitle("标普与中证").navigationBarTitleDisplayMode(.inline)
  }
}

private struct RecoveryHistory: View {
  let days: Int
  let curves: [[Double]]
  @State private var selected = 0
  @State private var limit = 3
  @Environment(\.accessibilityReduceMotion) private var reduced
  @Environment(\.dynamicTypeSize) private var size

  var body: some View {
    let histories = curves.map(Comparison.episodes)
    let events = histories[selected]
    Panel {
      Text("回撤与修复").font(.title3.bold())
      if !size.isAccessibilitySize {
        HStack {
          Text("标的").frame(maxWidth: .infinity, alignment: .leading)
          Text("最大回撤").frame(maxWidth: .infinity, alignment: .trailing)
          Text("谷底至收复").frame(maxWidth: .infinity, alignment: .trailing)
        }.font(.caption).foregroundStyle(.secondary)
      }
      VStack(spacing: 0) {
        ForEach(curves.indices, id: \.self) { i in
          let event = histories[i].first
          let depth = event.map { signed($0.depth) + "%" } ?? "无回撤"
          let duration = event?.repairLabel ?? "—"
          Button {
            withAnimation(reduced ? nil : .easeOut(duration: 0.16)) { selected = i }
          } label: {
            let title = HStack(spacing: 6) {
              Image(systemName: selected == i ? "checkmark.circle.fill" : "circle")
                .foregroundStyle(selected == i ? comparisonColors[i] : Color.secondary)
              Text(Comparison.names[i])
            }
            Group {
              if size.isAccessibilitySize {
                VStack(alignment: .leading) {
                  title
                  pair("最大回撤", depth)
                  pair("谷底至收复", duration)
                }.padding(.vertical, 8)
              } else {
                HStack {
                  title.frame(maxWidth: .infinity, alignment: .leading)
                  Text(depth).fontWeight(.semibold).frame(maxWidth: .infinity, alignment: .trailing)
                  Text(duration).frame(maxWidth: .infinity, alignment: .trailing)
                }.font(.subheadline).monospacedDigit()
              }
            }.frame(minHeight: 48).contentShape(Rectangle())
          }.buttonStyle(TouchFeedback())
            .accessibilityLabel(Comparison.names[i] + "，最大回撤 " + depth + "，谷底至收复 " + duration)
            .accessibilityHint("查看回撤过程").accessibilityIdentifier("recovery-\(i)")
            .accessibilityAddTraits(selected == i ? .isSelected : [])
        }
      }
      if let deepest = events.first {
        Divider()
        RecoveryTimeline(event: deepest, days: days, current: curves[selected].last!,
                         peakValue: curves[selected][deepest.peak], color: comparisonColors[selected],
                         title: Comparison.names[selected] + " · 最大回撤")
        let others = events.dropFirst().sorted { $0.peak > $1.peak }
        if let active = others.first, active.recovery == nil {
          Divider()
          RecoveryTimeline(event: active, days: days, current: curves[selected].last!,
                           peakValue: curves[selected][active.peak], color: comparisonColors[selected],
                           title: "当前回撤")
        }
        let closed = others.filter { $0.recovery != nil }
        if !closed.isEmpty {
          Divider()
          DisclosureGroup("已收复的其他回撤（\(closed.count)）") {
            ForEach(Array(closed.prefix(limit)), id: \.peak) { event in
              DisclosureGroup {
                RecoveryTimeline(event: event, days: days, current: curves[selected].last!,
                                 peakValue: curves[selected][event.peak], color: comparisonColors[selected], title: nil)
              } label: {
                HStack {
                  Text(dateLabel(event.bottom - days) + " 谷底").font(.footnote)
                  Spacer()
                  Text(signed(event.depth) + "%").monospacedDigit()
                }.frame(minHeight: 44)
              }.accessibilityIdentifier("episode-" + String(event.peak))
            }
            if closed.count > limit {
              Button("再看 " + String(min(5, closed.count - limit)) + " 次") { limit += 5 }
                .frame(minHeight: 44)
            }
          }.font(.subheadline)
            .id("\(days)-\(selected)")
        }
      } else {
        caption("所选区间没有回撤")
      }
    }.onChange(of: days) { _, _ in limit = 3 }
      .onChange(of: selected) { _, _ in limit = 3 }
  }
}

private struct RecoveryTimeline: View {
  let event: Comparison.Episode
  let days: Int
  let current, peakValue: Double
  let color: Color
  let title: String?
  @Environment(\.dynamicTypeSize) private var size

  var body: some View {
    let end = event.recovery ?? days
    let open = event.recovery == nil
    VStack(alignment: .leading, spacing: 14) {
      if let title { Text(title).font(.headline) }
      if open {
        let remaining = 100 * ((100 + current) / (100 + peakValue) - 1)
        Text("期末仍低于前高 " + number(abs(remaining)) + "% · 已过 " + String(days - event.peak) + " 天")
          .font(.subheadline)
      } else {
        Text("下跌 " + String(event.bottom - event.peak) + " 天，修复 " + event.repairLabel + "，共 " + String(end - event.peak) + " 天").font(.subheadline)
      }
      let layout = size.isAccessibilitySize ? AnyLayout(VStackLayout(alignment: .leading, spacing: 12)) : AnyLayout(HStackLayout(alignment: .top, spacing: 0))
      layout {
        point("前高", event.peak, "", 0)
        point("谷底", event.bottom, signed(event.depth) + "%", 1)
        point(open ? "尚未收复" : "收复前高", end, "", 2)
      }
    }.padding(.vertical, 5)
  }

  private func point(_ label: String, _ day: Int, _ detail: String, _ index: Int) -> some View {
    VStack(spacing: 5) {
      if !size.isAccessibilitySize {
        HStack(spacing: 0) {
          Rectangle().fill(color.opacity(index == 0 ? 0 : 0.35)).frame(height: 1)
          Image(systemName: index == 2 && event.recovery == nil ? "circle" : "circle.fill")
            .font(.system(size: 9)).foregroundStyle(color)
          Rectangle().fill(color.opacity(index == 2 ? 0 : 0.35)).frame(height: 1)
        }.accessibilityHidden(true)
      }
      Text(label).font(.subheadline.weight(.medium))
      Text(dateLabel(day - days)).font(.caption).foregroundStyle(.secondary)
      if !detail.isEmpty { Text(detail).font(.footnote.weight(.medium)) }
    }.monospacedDigit().frame(maxWidth: .infinity, alignment: size.isAccessibilitySize ? .leading : .center)
      .accessibilityElement(children: .combine)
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
          .font(.system(.subheadline, design: .default, weight: .semibold)).monospacedDigit()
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
            Toggle("已到复核时间", isOn: $closed)
          }
          if held < rules.cap {
            pair("已到账预算", "¥" + number(budget))
            Slider(value: $budget, in: 0...max(2_400_000, proposed.required), step: 100).accessibilityLabel("到账预算")
            Button("填入本档预算") { budget = proposed.required }
          }
          if level != (Gate().quote ?? 4.92) || btc != quotes[0].price || budget != 1_200_000 || held != 0 || !closed {
          Button("还原条件") {
            level = Gate().quote ?? 4.92
            btc = quotes[0].price
            budget = 1_200_000
            held = 0
            closed = true
          }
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
            caption("只计到账资金，保证金另核。")
            caption("预算不足跳过本档，不卖底仓。")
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
  @Environment(\.colorScheme) private var scheme
  @Environment(\.dismiss) private var dismiss
  @AppStorage("reviewLimit") private var limit = 5
  @AppStorage("useTargets") private var useTargets = true
  @State private var seed: LadderRules
  @State private var draft: RuleDraft
  let initial: LadderRules
  @State private var recommended: Bool
  @State private var selected: Int
  @State private var reminderFailed = false
  @State private var leaving = false
  @State private var replacing = false
  private var edited: Bool { draft != RuleDraft(seed) && draft.parsed != seed }
  private func usePreset() {
    seed = LadderRules.presets[selected]
    draft = RuleDraft(seed)
    recommended = false
  }
  @State private var saving = false
  private enum Field { case entry, btc, note }
  @FocusState private var typing: Field?
  let gate: Gate

  let onSave: (Data) -> Void
  @State private var confirmingPreset = false
  init(gate: Gate, onSave: @escaping (Data) -> Void) {
    self.onSave = onSave
    self.gate = gate
    let preset = LadderRules.presets.firstIndex(of: gate.rules)
    initial = gate.rules
    _seed = State(initialValue: gate.rules)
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
    onSave(UserDefaults.standard.data(forKey: LadderRules.key) ?? Data())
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
                if !edited && LadderRules.presets.contains(seed) {
                  seed = LadderRules.presets[index]
                  draft = RuleDraft(seed)
                }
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
          if edited || LadderRules.presets[selected] != seed {
            Button("用所选方案替换草稿", systemImage: "arrow.triangle.2.circlepath") {
              if edited { replacing = true } else { usePreset() }
            }.frame(minHeight: 44)
          }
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
      .toolbar(.hidden, for: .tabBar)
      .navigationBarBackButtonHidden(edited || saving)
      .alert("放弃未保存的自定义规则？", isPresented: $leaving) {
        Button("放弃修改", role: .destructive) { dismiss() }
        Button("继续编辑", role: .cancel) { recommended = false }
      }
      .alert("保存推荐方案会放弃自定义草稿", isPresented: $confirmingPreset) {
        Button("保存推荐方案", role: .destructive) { save() }
        Button("继续编辑", role: .cancel) { recommended = false }
      }
      .alert("用推荐方案替换当前草稿？", isPresented: $replacing) {
        Button("替换草稿", role: .destructive) { usePreset() }
        Button("保留草稿", role: .cancel) { recommended = false }
      }
      .safeAreaInset(edge: .bottom) {
        if candidate != initial {
          Button {
            if recommended && edited && draft.parsed != candidate { confirmingPreset = true } else { save() }
          } label: {
            Text("保存").font(.headline).foregroundStyle(scheme == .light ? Color.white : .black)
              .frame(maxWidth: .infinity, minHeight: 52)
              .background(scheme == .light ? Color(white: 0.11) : Color.actionGreen, in: Capsule())
          }.buttonStyle(TouchFeedback()).disabled(saving || candidate == nil)
            .opacity(saving || candidate == nil ? 0.42 : 1)
            .padding(.horizontal, 20).padding(.vertical, 8).frame(maxWidth: 600)
            .frame(maxWidth: .infinity).background(Color.canvasBase.ignoresSafeArea(edges: .bottom))
        }
      }
      .toolbar {
        if edited && !saving {
          ToolbarItem(placement: .cancellationAction) {
            Button("返回", systemImage: "chevron.left") { typing = nil; leaving = true }
              .labelStyle(.iconOnly).accessibilityIdentifier("leaveRules")
          }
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
  @State private var section = 0
  @State private var horizon = 1
  @State private var drawdownMode = false
  @State private var showingMethod = false
  @State private var months = 60
  @State private var fee = 5.0
  @State private var sample: Int?
  @State private var offset = 0
  private var study: Trial {
    Trial(start: max(0, 120 - offset - months), end: max(months, 120 - offset), feeBP: fee)
  }
  private var strategyColor: Color { .actionGreen }
  @State private var benchmarkFocus = false

  private func metric(_ risk: Bool, _ delta: Double) -> some View {
    let active = risk == drawdownMode
    return Button {
      drawdownMode = risk
      sample = nil
    } label: {
      VStack(spacing: 10) {
        gap(risk ? "磐石最大回撤" : "磐石累计收益", delta, risk ? "浅" : "高", risk ? "深" : "低")
        Capsule().fill(active ? strategyColor : Color.secondary.opacity(0.16)).frame(height: 3)
      }.contentShape(Rectangle())
    }.buttonStyle(.plain).accessibilityAddTraits(active ? .isSelected : [])
      .accessibilityIdentifier(risk ? "回撤曲线" : "收益曲线")
  }

  private func legend(_ benchmark: Bool, _ value: Double) -> some View {
    let name = benchmark ? "标普 500" : "磐石"
    let color = benchmark ? Color.blue : strategyColor
    return Group {
      if drawdownMode {
        Button {
          benchmarkFocus = benchmark
          sample = nil
        } label: {
          HStack {
            seriesLabel(name, value, color)
            Image(systemName: benchmark == benchmarkFocus ? "checkmark.circle.fill" : "circle")
              .foregroundStyle(benchmark == benchmarkFocus ? color : Color.secondary)
          }.frame(minHeight: 44).contentShape(Rectangle())
        }.buttonStyle(.plain).accessibilityIdentifier(name + "修复")
          .accessibilityAddTraits(benchmark == benchmarkFocus ? .isSelected : [])
      } else { seriesLabel(name, value, color) }
    }
  }

  @ViewBuilder private func recovery(_ span: RecoverySpan?, _ t: Trial) -> some View {
    if let span {
      let status = span.recovery.map { "谷底后 " + String($0 - span.low) + " 个月收复前高" } ?? "截至期末仍未收复前高"
      VStack(alignment: .leading, spacing: 10) {
        Text((benchmarkFocus ? "标普 500" : "磐石") + " · " + status).font(.subheadline.weight(.medium))
        HStack {
          milestone("前高", span.peak, t)
          milestone("谷底", span.low, t)
          milestone(span.recovery == nil ? "期末" : "收复", span.recovery ?? (t.end - t.start), t)
        }
      }
    } else { caption("区间内无回撤") }
  }

  private func milestone(_ title: String, _ index: Int, _ t: Trial) -> some View {
    VStack(spacing: 4) {
      caption(title)
      Text(String(Trial.stamp(t.start + index).prefix(7))).font(.subheadline.monospacedDigit())
    }.frame(maxWidth: .infinity)
  }

  private func gap(_ title: String, _ value: Double, _ up: String, _ down: String) -> some View {
    VStack(alignment: .leading, spacing: 4) {
      caption(title)
      if abs(value) < 0.005 {
        Text("持平").font(.title3.weight(.semibold))
      } else {
        let unit = Text("个百分点").font(.caption).foregroundColor(.secondary)
        Text("\(value > 0 ? up : down) \(number(abs(value))) \(unit)")
          .font(.title3.weight(.semibold)).monospacedDigit().minimumScaleFactor(0.82)
      }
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
    let falls = windows.filter { $0.base < 0 }
    VStack(alignment: .leading, spacing: 16) {
      Panel {
        HStack(alignment: .firstTextBaseline) {
          Text("磐石与标普 500").font(.title3.bold())
          Spacer()
          Button { showingMethod = true } label: {
            Label("回测说明", systemImage: "info.circle").font(.subheadline)
              .frame(minHeight: 44)
          }.accessibilityIdentifier("studyMethod")
        }

        if gate.rules != LadderRules() { caption("回测沿用原版规则，未套用当前配置。") }
        StudyPeriods(selection: $months)

        HStack(alignment: .top, spacing: 14) {
          metric(false, own.rate - base.rate)
          metric(true, own.drawdown - base.drawdown)
        }
        HStack {
          legend(false, showingLows ? own.drawdown : lines[0][i])
          legend(true, showingLows ? base.drawdown : lines[1][i])
        }
        if drawdownMode && sample != nil { caption("当月回撤 · " + Trial.stamp(t.start + i)) }
        let span = drawdownMode ? RecoverySpan(benchmarkFocus ? base.values : own.values) : nil
        Plot(
          lines: lines, colors: [strategyColor, .blue],
          labels: [Trial.stamp(t.start), Trial.stamp(t.end)], height: 170, dashedBenchmark: true,
          highlight: span.map { (benchmarkFocus ? 1 : 0, [$0.peak, $0.low, $0.recovery ?? (t.end - t.start)]) },
          markerIndices: showingLows ? lows : (sample == nil ? nil : [i, i]),
          spokenSummary: lowSummary,
          readout: $sample
        ) { j in
          Trial.stamp(t.start + j) + "  磐石 " + signed(lines[0][j]) + "%  标普 "
            + signed(lines[1][j]) + "%"
        }.id(String(months) + "-" + String(offset) + "-" + String(fee))
        if drawdownMode { recovery(span, t) }
        DisclosureGroup(sample != nil ? "查值 · " + Trial.stamp(t.start + i) : "查值与区间") {
          if months < 120 {
            Stepper(
              "回测截止 " + Trial.stamp(t.end),
              value: Binding(get: { 120 - offset }, set: { offset = 120 - $0 }),
              in: (months)...120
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
          if sample != nil { Button(drawdownMode ? "回到最大回撤" : "回到期末") { sample = nil } }

        }

      }.id("studyTop")
      Panel {
        StudyTabs(selection: $section)
        switch section {
        case 0:
          PeriodTable(fee: fee) { period in
            drawdownMode = false
            months = period
            offset = 0
            sample = nil
            jump()
          }
          Divider()
          NavigationLink {
            DailyStudy()
          } label: {
            HStack {
              Text("标普与中证 · 日度对照")
              Spacer()
              Image(systemName: "chevron.right").font(.caption.bold()).foregroundStyle(.secondary)
            }.font(.subheadline).frame(minHeight: 44).contentShape(Rectangle())
          }.buttonStyle(TouchFeedback()).accessibilityIdentifier("dailyStudy")
        case 2:
          Choices(selection: $horizon, options: [(1, "持有 1 年"), (3, "持有 3 年"), (5, "持有 5 年")])
          caption("近十年逐月起算 · \(windows.count) 个重叠区间")
          if let a = HoldingOutcomes(windows.map(\.own)), let b = HoldingOutcomes(windows.map(\.base)) {
            StudyRow(name: "持有结果", own: "磐石", base: "标普 500", heading: true)
            StudyRow(name: "盈利占比", own: number(a.positiveShare) + "%", base: number(b.positiveShare) + "%")
            StudyRow(name: "收益中位数", own: signed(a.median) + "%", base: signed(b.median) + "%")
            StudyRow(name: "最低收益", own: signed(a.worst) + "%", base: signed(b.worst) + "%")
            StudyRow(name: "最高收益", own: signed(a.best) + "%", base: signed(b.best) + "%")
          }
          Divider()
          pair("磐石跑赢标普", "\(windows.filter { $0.gap > 0 }.count) / \(windows.count) 次")
          if !falls.isEmpty {
            pair("标普下跌时跑赢", "\(falls.filter { $0.gap > 0 }.count) / \(falls.count) 次")
          }
          if let worst = windows.min(by: { $0.gap < $1.gap }) {
            Divider()
            Button {
              drawdownMode = false
              months = horizon * 12
              offset = 120 - worst.id - horizon * 12
              jump()
              sample = nil
            } label: {
              HStack {
                ledgerLine(
                  "相对收益最低", Trial.stamp(worst.id) + " 至 " + Trial.stamp(worst.id + horizon * 12),
                  signed(worst.gap) + " 个百分点")
                Image(systemName: "chevron.right").font(.caption).foregroundStyle(.secondary)
              }.frame(minHeight: 44).contentShape(Rectangle())
            }.buttonStyle(TouchFeedback()).accessibilityLabel("查看相对收益最低的区间").accessibilityValue(
              Trial.stamp(worst.id) + " 起，相对收益最低，" + signed(worst.gap) + " 个百分点"
            )
            .accessibilityIdentifier("worstYear")
          }
        default:
          RiskComparison(own: own, base: base, trial: t) {
            drawdownMode = true
            sample = nil
            jump()
          }
        }
      }
    }
    .sheet(isPresented: $showingMethod) {
      NavigationStack {
        List {
          Section("比较条件") {
            pair("起始资金", "各 $100,000")
            pair("磐石", "标普 70% · 现金 30%")
            pair("基准", "标普 100%")
            caption("合成月度价格，期间无出入金，期末不强制卖出。未计分红、税、汇率、利息和滑点。")
          }
          Section("交易费用") {
            pair("单边费率", number(fee / 100) + "%")
            Slider(value: $fee, in: 0...100, step: 1).accessibilityLabel("单边费用基点")
              .accessibilityValue(number(fee / 100) + "%")
            VStack(alignment: .leading, spacing: 6) {
              caption(Trial.stamp(t.start) + " – " + Trial.stamp(t.end))
              pair("磐石超额收益", signed(own.rate - base.rate) + " 个百分点")
            }
            if fee != 5 { Button("恢复 0.05%") { fee = 5 } }
          }
          Section("阶梯规则") {
            pair("中证 500 回撤", "10% / 20% / 30%")
            pair("每档投入", "初始本金的 10%")
            caption("每月最多一档，预算不足跳过。收复前高后清空阶梯仓，重新计档。")
          }
          Section("风险") {
            ExecutionRule("持续上涨", "预留现金可能让磐石落后全仓标普。")
            ExecutionRule("持续下跌", "分档投入仍可能亏损。月度数据可能遗漏月内跌幅。")
            caption("回测未计期货换月、保证金和强平风险。实际 IC 退出条件待定，组合差异不能单独归因于阶梯。")
          }
          Section("指标") {
            caption("滚动持有按月换起点，区间重叠。历史盈利占比不代表未来概率。")
            caption("创新高按月统计。年化波动为月收益样本标准差乘 √12。夏普比率按无风险利率 0 计算，卡玛比率为年化收益除以最大回撤幅度。分母为零时显示 —。")
          }
        }.navigationTitle("回测说明").navigationBarTitleDisplayMode(.inline)
          .toolbar { ToolbarItem(placement: .confirmationAction) { Button("完成") { showingMethod = false } } }
      }.presentationDragIndicator(.visible)
    }
    .onChange(of: fee) { _, _ in refreshWindows() }
    .onChange(of: horizon) { _, _ in refreshWindows() }
    .onChange(of: months) { _, v in
      offset = min(offset, 120 - v)
      sample = nil
    }
    .onChange(of: offset) { _, _ in
      sample = nil
    }
  }
  private func refreshWindows() {
    windows = Trial(start: 0, end: 120, feeBP: fee).rolling(months: horizon * 12)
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
        .font(.system(.largeTitle, design: .default, weight: .semibold))
        .foregroundStyle(.primary).accessibilityAddTraits(.isHeader)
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
      SummaryDetails {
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
              ProgressView(value: min(1, gate.available / gate.required)).tint(.actionGreen)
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
}

private struct StudyTabs: View {
  @Binding var selection: Int
  @Environment(\.accessibilityReduceMotion) private var reduced
  private let names = ["阶段业绩", "区间明细", "滚动持有"]
  var body: some View {
    HStack(spacing: 4) {
      ForEach(names.indices, id: \.self) { index in
        Button {
          withAnimation(reduced ? nil : .easeOut(duration: 0.16)) { selection = index }
        } label: {
          Text(names[index]).font(.headline.weight(selection == index ? .semibold : .regular))
            .foregroundStyle(selection == index ? Color.primary : Color.secondary)
            .frame(maxWidth: .infinity, minHeight: 44)
            .overlay(alignment: .bottom) {
              Capsule().fill(Color.actionGreen).frame(width: 28, height: 3)
                .opacity(selection == index ? 1 : 0)
            }.contentShape(Rectangle())
        }.buttonStyle(.plain).accessibilityAddTraits(selection == index ? .isSelected : [])
      }
    }
  }
}

private struct StudyRow: View {
  let name, own, base: String
  var heading = false
  var body: some View {
    HStack(alignment: .firstTextBaseline, spacing: 6) {
      Text(name).frame(maxWidth: .infinity, alignment: .leading)
      Text(own).fontWeight(heading ? .regular : .semibold).frame(maxWidth: .infinity, alignment: .trailing)
      Text(base).frame(maxWidth: .infinity, alignment: .trailing)
    }.font(heading ? .caption : .subheadline)
      .foregroundStyle(heading ? Color.secondary : .primary)
      .monospacedDigit().accessibilityElement(children: .combine)
  }
}

private struct StudyPeriods: View {
  static let spans = [1, 3, 6, 12, 36, 60, 120]
  static func title(_ n: Int) -> String { n < 12 ? "\(n) 个月" : "\(n / 12) 年" }
  @Binding var selection: Int
  @Environment(\.dynamicTypeSize) private var size

  var body: some View {
    LazyVGrid(columns: Array(repeating: GridItem(.flexible(), spacing: 2), count: size.isAccessibilitySize ? 2 : (size > .large ? 4 : 7)), spacing: 2) {
      ForEach(Self.spans, id: \.self) { n in
        Button { selection = n } label: {
          Text(n < 12 ? "\(n)月" : "\(n / 12)年")
            .font(.subheadline.weight(selection == n ? .semibold : .regular))
            .foregroundStyle(selection == n ? Color.actionGreen : Color.primary)
            .frame(maxWidth: .infinity, minHeight: 44)
            .background(selection == n ? Color.actionGreen.opacity(0.11) : .clear, in: Capsule())
            .contentShape(Rectangle())
        }.buttonStyle(TouchFeedback()).accessibilityLabel(Self.title(n))
          .accessibilityAddTraits(selection == n ? .isSelected : [])
      }
    }
  }
}

private struct RiskComparison: View {
  let own, base: Trial.Result
  let trial: Trial
  let inspectDrawdown: () -> Void

  private func percent(_ x: Double?) -> String { x.map { signed($0) + "%" } ?? "—" }
  private func group(_ title: String) -> some View {
    HStack { Text(title).font(.caption.weight(.medium)).foregroundStyle(.secondary).fixedSize()
      Rectangle().fill(Color.secondary.opacity(0.2)).frame(height: 1)
    }.padding(.top, 6)
  }
  var body: some View {
    let count = trial.end - trial.start
    caption(Trial.stamp(trial.start) + " – " + Trial.stamp(trial.end))
    StudyRow(name: "收益", own: "磐石", base: "标普 500", heading: true)
    StudyRow(name: "累计收益", own: percent(own.rate), base: percent(base.rate))
    if count >= 12 {
      StudyRow(name: "年化收益", own: percent(own.annualReturn), base: percent(base.annualReturn))
    }
    StudyRow(name: "创新高月数", own: String(own.newHighMonths), base: String(base.newHighMonths))
    group("风险")
    Button(action: inspectDrawdown) {
      StudyRow(name: "最大回撤 ↗", own: percent(own.drawdown), base: percent(base.drawdown))
        .frame(minHeight: 44).contentShape(Rectangle())
    }.buttonStyle(TouchFeedback()).accessibilityHint("在主图查看回撤与修复")
      .accessibilityIdentifier("riskDrawdown")
    if count >= 12 {
      StudyRow(name: "年化波动", own: number(own.volatility) + "%", base: number(base.volatility) + "%")
      group("风险调整后收益")
      StudyRow(name: "夏普比率", own: own.sharpe.map(number) ?? "—", base: base.sharpe.map(number) ?? "—")
      StudyRow(name: "卡玛比率", own: own.calmar.map(number) ?? "—", base: base.calmar.map(number) ?? "—")
    }
    group("各投入 $100,000")
    StudyRow(name: "期末金额", own: "$" + number(own.end), base: "$" + number(base.end))
    StudyRow(name: "净盈利", own: signed(own.gain, money: true), base: signed(base.gain, money: true))
    StudyRow(name: "期末现金", own: "$" + number(own.cash), base: "$" + number(base.cash))
    StudyRow(name: "累计费用", own: "$" + number(own.fees), base: "$" + number(base.fees))
  }
}

private struct PeriodTable: View {
  let fee: Double
  let select: (Int) -> Void
  @Environment(\.dynamicTypeSize) private var size
  var body: some View {
    caption("累计收益 · 截至 " + Trial.stamp(120))
    if !size.isAccessibilitySize {
      row("区间", "磐石", "标普 500", "超额(百分点)", header: true)
    }
    ForEach(StudyPeriods.spans, id: \.self) { months in
      let trial = Trial(start: 120 - months, end: 120, feeBP: fee)
      let a = trial.run(true).rate
      let b = trial.run(false).rate
      let period = months < 12 ? "近\(months)月" : "近\(months / 12)年"
      let gap = signed(a - b)
      Button { select(months) } label: {
        Group {
          if size.isAccessibilitySize {
            VStack(alignment: .leading) {
              Text(period).bold()
              pair("磐石", signed(a) + "%")
              pair("标普 500", signed(b) + "%")
              pair("差值", gap + " 个百分点")
            }
          } else {
            row(period, signed(a) + "%", signed(b) + "%", gap)
          }
        }.frame(minHeight: 44).contentShape(Rectangle())
      }.buttonStyle(TouchFeedback()).accessibilityIdentifier(months < 12 ? "periodMonth-\(months)" : "periodRow-\(months / 12)")
        .accessibilityLabel(period + "，磐石 " + signed(a) + "%，标普 500 " + signed(b) + "%，相差 " + gap + " 个百分点")
        .accessibilityHint("在主图查看此区间")
    }

  }
  private func row(_ period: String, _ a: String, _ b: String, _ gap: String, header: Bool = false) -> some View {
    HStack(spacing: 3) {
      Text(period).frame(width: 46, alignment: .leading)
      Text(a).fontWeight(header ? .regular : .semibold).frame(maxWidth: .infinity, alignment: .trailing)
      Text(b).frame(maxWidth: .infinity, alignment: .trailing)
      Text(gap).frame(maxWidth: .infinity, alignment: .trailing)
      Image(systemName: "arrow.up.right").font(.caption.weight(.medium)).foregroundStyle(.secondary).opacity(header ? 0 : 1)
    }.font(header ? .caption : .subheadline).foregroundStyle(header ? Color.secondary : .primary)
      .monospacedDigit().lineLimit(1).minimumScaleFactor(0.7)
  }
}
