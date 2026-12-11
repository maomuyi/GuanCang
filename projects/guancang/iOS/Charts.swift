import SwiftUI

// Each asset keeps its hue in the ring, history and legend.
let palette: [Color] = [
  Color(red: 64 / 255, green: 191 / 255, blue: 120 / 255),
  Color(red: 99 / 255, green: 184 / 255, blue: 239 / 255),
  Color(red: 1, green: 193 / 255, blue: 91 / 255),
  Color(red: 179 / 255, green: 153 / 255, blue: 235 / 255),
]
let comparisonColors: [Color] = [
  .blue, .orange, .purple,
]

private struct GlassArc: Shape {
  var start: Double
  var end: Double
  var animatableData: AnimatablePair<Double, Double> {
    get { .init(start, end) }
    set {
      start = newValue.first
      end = newValue.second
    }
  }
  func path(in rect: CGRect) -> Path {
    let outer = min(rect.width, rect.height) / 2
    let inner = outer * 0.66
    let center = CGPoint(x: rect.midX, y: rect.midY)
    let gap = min(0.025, (end - start) * 0.15)
    let a = start + gap
    let b = end - gap
    guard b > a, inner > 0 else { return Path() }
    let corner = min(outer * 0.065, (b - a) * inner / 3)
    func point(_ angle: Double, _ radius: Double) -> CGPoint {
      CGPoint(x: center.x + cos(angle) * radius, y: center.y + sin(angle) * radius)
    }
    var p = Path()
    p.move(to: point(a, outer - corner))
    p.addQuadCurve(to: point(a + corner / outer, outer), control: point(a, outer))
    p.addArc(
      center: center, radius: outer, startAngle: .radians(a + corner / outer),
      endAngle: .radians(b - corner / outer), clockwise: false)
    p.addQuadCurve(to: point(b, outer - corner), control: point(b, outer))
    p.addLine(to: point(b, inner + corner))
    p.addQuadCurve(to: point(b - corner / inner, inner), control: point(b, inner))
    p.addArc(
      center: center, radius: inner, startAngle: .radians(b - corner / inner),
      endAngle: .radians(a + corner / inner), clockwise: true)
    p.addQuadCurve(to: point(a, inner + corner), control: point(a, inner))
    p.closeSubpath()
    return p
  }
}

struct AllocationDial: View {
  let labels: [String]
  let colors: [Color]
  let weights: [Double]
  @Binding var selected: Int
  @Environment(\.accessibilityReduceMotion) private var reduced
  @Environment(\.accessibilityReduceTransparency) private var opaque
  @Environment(\.colorSchemeContrast) private var contrast
  var body: some View {
    GeometryReader { bounds in
      let diameter = min(bounds.size.width, bounds.size.height)
      let radius = diameter / 2
      ZStack {
        ForEach(weights.indices, id: \.self) { i in
          let start = weights.prefix(i).reduce(0, +) * Double.pi / 50 - Double.pi / 2
          let arc = GlassArc(start: start, end: start + weights[i] * Double.pi / 50)
          let active = i == selected
          arc.fill(colors[i % colors.count].opacity(active ? 1 : 0.78))
          .padding(10)
          .scaleEffect(active ? 1.045 : 0.986)
          .animation(reduced ? nil : Motion.settle, value: active)
        }
        VStack(spacing: 2) {
          Text(labels[selected]).font(.caption.weight(.medium))
          Text(number(weights[selected]) + "%").font(.system(.headline, design: .rounded).bold())
            .monospacedDigit().contentTransition(.numericText()).lineLimit(1).minimumScaleFactor(
              0.65)
        }.frame(width: diameter * 0.53)
      }
      .contentShape(Circle())
      .onTapGesture { point in
        let dx = point.x - radius
        let dy = point.y - radius
        guard hypot(dx, dy) > radius * 0.5 else { return }
        let angle = atan2(dx, -dy)
        let target = (angle < 0 ? angle + 2 * .pi : angle) * 50 / Double.pi
        var sum = 0.0
        for i in weights.indices {
          sum += weights[i]
          if target < sum {
            withAnimation(reduced ? nil : Motion.quick) { selected = i }
            break
          }
        }
      }
    }.aspectRatio(1, contentMode: .fit)
      .accessibilityElement(children: .ignore).accessibilityIdentifier("allocationDial")
      .accessibilityLabel("配置占比")
      .accessibilityValue(labels[selected] + " " + number(weights[selected]) + "%")
      .accessibilityAdjustableAction { direction in
        selected = max(0, min(weights.count - 1, selected + (direction == .increment ? 1 : -1)))
      }
  }
}

struct ChartDomain: Equatable {
  let low: Double
  let high: Double
  // Keep the visible data extrema separate from the padded plotting scale.
  private let padding: Double
  var axisLow: Double { low - padding }
  var axisHigh: Double { high + padding }

  init(_ lines: [[Double]], stacked: Bool, candles: [Candle]?) {
    if stacked {
      low = 0
      high = 100
      padding = 0
      return
    }
    var minimum = lines.compactMap { $0.min() }.min() ?? 0
    var maximum = lines.compactMap { $0.max() }.max() ?? 1
    if let candles {
      minimum = candles.map(\.low).min() ?? minimum
      maximum = candles.map(\.high).max() ?? maximum
    }
    padding = (maximum > minimum ? maximum - minimum : 1) * 0.11
    low = minimum
    high = maximum
  }
  func y(_ value: Double, height: CGFloat) -> CGFloat {
    let inset = min(12, height * 0.12)
    return inset + (axisHigh - value) / (axisHigh - axisLow) * (height - 2 * inset)
  }
}

// Rounded joins stay inside each pair of sample values. Dense traces retain every turn.
private func curve(_ points: [CGPoint]) -> Path {
  var p = Path()
  guard let first = points.first else { return p }
  p.move(to: first)
  for i in points.indices.dropFirst() {
    let a = points[i - 1]
    let b = points[i]
    let dx = b.x - a.x
    if dx < 2 {
      p.addLine(to: b)
      continue
    }
    func slope(_ j: Int) -> CGFloat {
      guard j > 0, j + 1 < points.count else { return 0 }
      let left = points[j].y - points[j - 1].y
      let right = points[j + 1].y - points[j].y
      return left * right > 0 ? 2 * left * right / (left + right) : 0
    }
    p.addCurve(
      to: b, control1: CGPoint(x: a.x + dx / 3, y: a.y + slope(i - 1) / 3),
      control2: CGPoint(x: b.x - dx / 3, y: b.y - slope(i) / 3))
  }
  return p
}

struct Trace: View, Equatable {
  let lines: [[Double]]
  let colors: [Color]
  var candles: [Candle]? = nil
  var stacked = false
  var markerIndices: [Int]? = nil
  var inspecting = false
  var dashedBenchmark = false
  @Environment(\.accessibilityReduceTransparency) private var opaque
  @Environment(\.colorSchemeContrast) private var contrast
  static func == (lhs: Self, rhs: Self) -> Bool {
    lhs.lines == rhs.lines && lhs.colors == rhs.colors && lhs.candles == rhs.candles
      && lhs.stacked == rhs.stacked && lhs.markerIndices == rhs.markerIndices
      && lhs.inspecting == rhs.inspecting && lhs.dashedBenchmark == rhs.dashedBenchmark
  }
  var body: some View {
    Canvas { ctx, size in
      let mini = size.height < 55
      let inset: CGFloat = mini ? 4 : 9
      let domain = ChartDomain(lines, stacked: stacked, candles: candles)
      let effects = !opaque && contrast == .standard
      func point(_ i: Int, _ value: Double, _ count: Int) -> CGPoint {
        CGPoint(
          x: inset + CGFloat(i) / CGFloat(max(1, count - 1)) * (size.width - 2 * inset),
          y: domain.y(value, height: size.height))
      }
      if stacked {
        guard let count = lines.first?.count else { return }
        let bounds = CGRect(
          x: inset, y: domain.y(100, height: size.height), width: size.width - 2 * inset,
          height: domain.y(0, height: size.height) - domain.y(100, height: size.height))
        ctx.clip(to: Path(roundedRect: bounds, cornerRadius: 15))
        var totals = Array(repeating: 100.0, count: count)
        var previous = totals.indices.map { point($0, 100, count) }
        for (k, line) in lines.enumerated() {
          for i in line.indices { totals[i] -= line[i] }
          let boundary = totals.indices.map { point($0, totals[$0], count) }
          var band = Path()
          band.addLines(boundary + previous.reversed())
          band.closeSubpath()
          ctx.fill(band, with: .color(colors[k]))
          ctx.stroke(
            curve(previous), with: .color(contrast == .increased ? .primary : .white.opacity(0.75)),
            lineWidth: 1)
          previous = boundary
        }
        return
      }
      if !mini {
        var guides = Path()
        for value in [domain.axisLow, (domain.low + domain.high) / 2, domain.axisHigh] {
          let y = domain.y(value, height: size.height)
          guides.move(to: CGPoint(x: inset, y: y))
          guides.addLine(to: CGPoint(x: size.width - inset, y: y))
        }
        ctx.stroke(guides, with: .color(.secondary.opacity(0.22)),
                   style: StrokeStyle(lineWidth: 0.8, dash: [2, 4]))
      }
      if !mini && domain.axisLow < 0 && domain.axisHigh > 0 {
        let y = domain.y(0, height: size.height)
        var baseline = Path()
        baseline.move(to: CGPoint(x: inset, y: y))
        baseline.addLine(to: CGPoint(x: size.width - inset, y: y))
        ctx.stroke(
          baseline, with: .color(.secondary.opacity(0.48)),
          style: StrokeStyle(lineWidth: 0.8, dash: [3, 5]))
      }
      for k in lines.indices.reversed() where !lines[k].isEmpty {
        let line = lines[k]
        let color = colors[k]
        let points = line.indices.map { point($0, line[$0], line.count) }
        if let candles {
          let width = max(2, (size.width - 2 * inset) / CGFloat(line.count) * 0.65)
          for i in line.indices {
            let bar = candles[i]
            let tint: Color = bar.close >= bar.open ? .actionGreen : .lossRed
            var wick = Path()
            wick.move(to: point(i, bar.low, line.count))
            wick.addLine(to: point(i, bar.high, line.count))
            ctx.stroke(wick, with: .color(tint), lineWidth: 1)
            let a = point(i, bar.open, line.count)
            let b = points[i]
            let rect = CGRect(
              x: a.x - width / 2, y: min(a.y, b.y), width: width, height: max(1.4, abs(a.y - b.y)))
            ctx.fill(
              Path(roundedRect: rect, cornerRadius: min(2, rect.height / 2)),
              with: .color(tint))
          }
          continue
        }
        let path = curve(points)
        let primary = k == 0
        let stroke: GraphicsContext.Shading = .color(color)
        if primary && effects && !mini && lines.count == 1 {
          let base = domain.low <= 0 && domain.high >= 0 ? domain.y(0, height: size.height) : size.height
          var area = path
          area.addLine(to: CGPoint(x: size.width - inset, y: base))
          area.addLine(to: CGPoint(x: inset, y: base))
          area.closeSubpath()
          ctx.fill(area, with: .color(color.opacity(0.055)))
        }
        let width: CGFloat = mini ? 1.65 : primary ? 2.6 : 1.8
        ctx.stroke(
          path, with: stroke,
          style: StrokeStyle(
            lineWidth: width, lineCap: .round, lineJoin: .round,
            dash: !primary && (k == 2 || (dashedBenchmark && k == 1)) ? [5, 4] : []))
        if inspecting { continue }
        let end = points[markerIndices?[k] ?? points.count - 1]
        func dot(_ radius: CGFloat) -> Path {
          Path(
            ellipseIn: CGRect(
              x: end.x - radius, y: end.y - radius, width: radius * 2, height: radius * 2))
        }
        if effects { ctx.fill(dot(mini ? 4 : 9), with: .color(color.opacity(0.17))) }
        ctx.fill(dot(mini ? 2 : 4.3), with: .color(color))
        if !mini { ctx.fill(dot(1.9), with: .color(.white)) }
      }
    }
  }
}

struct ContributionBar: View {
  let value: Double
  let gains: Double
  let losses: Double
  var body: some View {
    GeometryReader { geo in
      let scale = geo.size.width / max(0.01, gains + losses)
      let zero = losses * scale
      let color: Color =
        value < 0 ? .lossRed : .actionGreen
      ZStack(alignment: .leading) {
        Capsule().fill(.secondary.opacity(0.10)).frame(height: 7)
        Capsule().fill(color)
        .frame(width: abs(value) * scale, height: 7).offset(x: zero + min(0, value) * scale)
        Rectangle().fill(.secondary).frame(width: 1, height: 13).offset(x: zero)
      }
    }.frame(height: 13).accessibilityHidden(true)
  }
}
