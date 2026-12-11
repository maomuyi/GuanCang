import SwiftUI

struct Strategy: View {
  var jump: () -> Void = {}
  @ViewState private var writing = false
  @State private var noteSaved = false

  var body: some View {
    TimelineView(.everyMinute) { context in
      ExecutionSummary(review: MonthlyReview(now: context.date))
    }
    ShortcutStrip {
      NavigationLink {
        ExecutionRules()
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
      PageEditor(original: Page(body: MonthlyReview().date + " · 磐石阶梯\n定投复核\n")) { edited in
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
    LongStudy(jump: jump)
    LedgerNote(seal: "守约", text: "先定章法，再看涨落。")
  }
}

private func reviewPercent(_ value: Double) -> String {
  value.formatted(.number.locale(Locale(identifier: "en_US")).precision(.fractionLength(1))) + "%"
}

private func reviewYuan(_ value: Double) -> String {
  "¥" + value.formatted(.number.locale(Locale(identifier: "en_US")).precision(.fractionLength(0)))
}

private struct ExecutionSummary: View {
  let review: MonthlyReview
  @ScaledMetric(relativeTo: .largeTitle) private var headingSize = 44
  var body: some View {
    VStack(alignment: .leading, spacing: 16) {
      VStack(alignment: .leading, spacing: 10) {
        caption("每月 15 日 · ¥100万")
        let remaining = "\(review.days)\u{00a0}天"
        Group {
          if review.days == 0 {
            Text("今天是定投复核日")
          } else {
            ViewThatFits(in: .horizontal) {
              Text("距离本次定投还有 " + remaining).fixedSize()
              Text("距离本次定投还有\n" + remaining)
            }
          }
        }
        .font(.system(size: headingSize, weight: .bold)).tracking(-1.4)
        .monospacedDigit().fixedSize(horizontal: false, vertical: true)
        .accessibilityIdentifier("monthlyCountdown")
        Text(review.headline).font(.body).accessibilityIdentifier("monthlySignal")
      }.padding(.top, 20).padding(.bottom, 24)
      Panel {
        let positions = review.positions
        if positions.isEmpty { caption("持仓估值待核对") }
        VStack(spacing: 0) {
          ForEach(positions) { position in
            ExecutionPosition(review: review, position: position)
          }
        }
        if review.qualified && !positions.isEmpty {
          pair("模拟买入后总资产", reviewYuan(review.total))
          let other = max(0, 100 - positions.reduce(0) { $0 + $1.share })
          caption("持仓金额为 Beta 示例；含现金及其他 " + reviewPercent(other) + "。IC 按资金占用，不计名义敞口。pp = 个百分点。")
        } else {
          caption("持仓金额为 Beta 示例。")
        }
        DisclosureGroup("执行依据与概率说明") {
          VStack(alignment: .leading, spacing: 10) {
            let drawdown = reviewPercent((1 - review.close / MonthlyReview.peak) * 100)
            caption("Bitstamp BTC/USD · \(MonthlyReview.closeDay) 已完成日线（UTC）。BTC 的最高日收盘为 $\(number(MonthlyReview.peak))（\(MonthlyReview.peakDay)），取其 40% 为购入线。当前回撤 \(drawdown)。如果定投日仍达线才执行上述安排，用最新已完成日线复核，不自动下单。")
            caption("BTC 优先；若当时未触发，IC 按额度买整手，首档最多 4 手；黄金达线分余额 10%，标普承接其余。若 IC 到价且希望买满 4 手，再单独显示追加金额。")
            caption("BTC 概率以距复核日同样长的历史日收盘变动估计，固定当前购入线，样本窗不重叠；未核验的标的不填概率。")
          }
        }
      }
    }
  }
}

private struct ExecutionPosition: View {
  let review: MonthlyReview
  let position: MonthlyReview.Position
  @Environment(\.dynamicTypeSize) private var size
  @Environment(\.colorScheme) private var scheme

  private var status: String {
    if review.qualified { return position.isBTC ? "按当前信号计划 100%" : "BTC 优先 · 按当前信号不买" }
    return position.isBTC && review.usable ? "当前未达线" : "待复核"
  }

  private func field(_ label: String, _ value: String) -> some View {
    VStack(alignment: .leading, spacing: 3) {
      caption(label)
      Text(value).font(.subheadline.bold()).monospacedDigit().lineLimit(1).minimumScaleFactor(0.65)
    }.frame(maxWidth: .infinity, alignment: .leading).accessibilityElement(children: .combine)
  }

  var body: some View {
    let columns = size.isAccessibilitySize ? AnyLayout(VStackLayout(alignment: .leading, spacing: 8))
      : AnyLayout(HStackLayout(alignment: .top, spacing: 8))
    VStack(alignment: .leading, spacing: 8) {
      columns {
        VStack(alignment: .leading, spacing: 3) {
          Text(position.id).font(.headline)
          if position.isBTC {
            if review.close > MonthlyReview.line {
              caption("距购入线还差 $" + number(review.close - MonthlyReview.line))
            }
            caption("日收盘 $" + number(review.close) + " / 购入线 $" + number(MonthlyReview.line))
          } else {
            caption(position.id == "标普 500" ? "默认承接余额，无价格线" : "最新购入线待核对")
          }
        }.frame(maxWidth: .infinity, alignment: .leading)
        VStack(alignment: size.isAccessibilitySize ? .leading : .trailing, spacing: 3) {
          Text(status).font(.headline).foregroundStyle(review.qualified && position.isBTC ? Color.actionGreen : Color.secondary)
          let probability = position.isBTC ? review.probability.map(reviewPercent) ?? "—" : "—"
          Text("买入概率（历史估算）" + probability)
            .font(.footnote).foregroundStyle(.secondary).lineSpacing(3)
            .fixedSize(horizontal: false, vertical: true)
        }.multilineTextAlignment(size.isAccessibilitySize ? .leading : .trailing)
          .frame(maxWidth: size.isAccessibilitySize ? .infinity : 125, alignment: size.isAccessibilitySize ? .leading : .trailing)
      }
      columns {
        field("当前持有", reviewYuan(position.before))
        field(position.id.contains("IC") ? "预计占用资金" : "预计买入", review.qualified ? reviewYuan(position.buy) : "—")
        VStack(alignment: .leading, spacing: 2) {
          field("买入后占比", review.qualified ? reviewPercent(position.share) : "—")
          if review.qualified {
            let delta = position.delta
            let flat = abs(delta) < 0.05
            let change = String(format: "%.1f", abs(delta))
            Text(flat ? "持平" : (delta > 0 ? "↑" : "↓") + change + "pp")
              .font(.caption2.bold())
              .foregroundStyle(flat ? Color.secondary : delta > 0 ? Color.actionGreen : Color.lossRed)
              .accessibilityLabel(flat ? "持平" : (delta > 0 ? "上升" : "下降") + change + " 个百分点")
          }
        }
      }
      .padding(10)
      .background(scheme == .dark ? Color(red: 52/255, green: 60/255, blue: 70/255)
                                 : Color(red: 237/255, green: 237/255, blue: 238/255),
                  in: RoundedRectangle(cornerRadius: 12))
    }.padding(.vertical, 13)
  }
}

struct ExecutionRules: View {
  var body: some View {
    ScrollView {
      Panel {
        Text("磐石阶梯 · 执行顺序").font(.title3.bold())
        pair("复核日", "每月 15 日")
        pair("BTC", "较历史收盘高点回撤 60%")
        pair("BTC 达标", "本期新资金全部买 BTC")
        pair("IC 首档", "中证 500 近一年回撤 15%，按额度买整手，最多 4 手")
        pair("IC 补档", "较最新持仓均价再跌 15%，每档 4 手，累计最多 12 手")
        pair("黄金", "近一年回撤 10% 时分余额的 10%")
        pair("标普 500", "承接其余，不卖旧仓补 IC")
        caption("此页只展示执行口径；历史回放和示例不触发真实订单。")
      }.padding().frame(maxWidth: 600)
    }.background(PortfolioBackdrop()).navigationTitle("磐石执行规则").navigationBarTitleDisplayMode(.inline)
      .toolbar(.hidden, for: .tabBar)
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
      .toolbar(.hidden, for: .tabBar)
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

private struct LongStudy: View {
  let jump: () -> Void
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

        if LadderRules.saved != LadderRules() { caption("回测沿用原版规则，未套用当前配置。") }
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
