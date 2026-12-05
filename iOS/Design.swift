import SwiftUI

// Use the property wrapper explicitly so the same views build with Command Line Tools.
typealias ViewState<Value> = SwiftUI.State<Value>

extension Color {
  static let sprout = Color(red: 206 / 255, green: 248 / 255, blue: 71 / 255)
  static let ink = Color(red: 25 / 255, green: 32 / 255, blue: 25 / 255)
  static let pine = Color(red: 0.04, green: 0.47, blue: 0.34)
  static let coral = Color(red: 0.77, green: 0.26, blue: 0.18)
}
struct PortfolioBackdrop: View {
  @Environment(\.colorScheme) private var scheme
  @Environment(\.accessibilityReduceTransparency) private var opaque
  var body: some View {
    let dark = scheme == .dark
    ZStack {
      (dark
        ? Color(red: 0.045, green: 0.065, blue: 0.06)
        : Color(red: 0.949, green: 0.961, blue: 0.943))
      if !opaque {
        LinearGradient(
          colors: [Color.sprout.opacity(dark ? 0.12 : 0.27), .clear, Color.teal.opacity(0.09)],
          startPoint: .topLeading, endPoint: .bottomTrailing)
      }
    }.ignoresSafeArea().allowsHitTesting(false)
  }
}

extension View {
  @ViewBuilder func portfolioAction() -> some View {
    if #available(iOS 26, macOS 26, *) {
      self.buttonStyle(.glass)
    } else {
      self.buttonStyle(.bordered)
    }
  }
}

struct Panel<Content: View>: View {
  @Environment(\.colorScheme) private var scheme
  @Environment(\.accessibilityReduceTransparency) private var opaque
  @Environment(\.colorSchemeContrast) private var contrast
  @ViewBuilder var content: () -> Content
  var body: some View {
    let shape = RoundedRectangle(cornerRadius: 30, style: .continuous)
    VStack(alignment: .leading, spacing: 16, content: content)
      .padding(20).frame(maxWidth: .infinity, alignment: .leading)
      .background {
        if opaque || contrast == .increased {
          shape.fill(scheme == .dark ? Color(white: 0.14) : .white)
        } else if #available(iOS 26, macOS 26, *) {
          Color.clear.glassEffect(
            .regular.tint(Color.white.opacity(scheme == .dark ? 0.025 : 0.24)), in: shape)
        } else {
          shape.fill(.regularMaterial)
        }
      }
      .overlay(shape.strokeBorder(.primary.opacity(contrast == .increased ? 0.4 : 0)))
  }
}

// The two reflected edges echo the brand eye and stay behind the title.
private struct LensReflection: View {
  var body: some View {
    Canvas { context, size in
      for i in 0..<2 {
        let bounds = CGRect(x: i == 0 ? 32 : 62, y: i == 0 ? -115 : -70, width: 210, height: 168)
        let lens = Path(ellipseIn: bounds)
        let light = Gradient(colors: [
          .clear, Color.sprout.opacity(0.10), Color.mint.opacity(0.04), .clear,
        ])
        context.fill(
          lens,
          with: .linearGradient(
            light, startPoint: .zero, endPoint: CGPoint(x: size.width, y: size.height)))
        context.stroke(
          lens,
          with: .linearGradient(
            Gradient(colors: [.clear, .white.opacity(0.18), .clear]), startPoint: .zero,
            endPoint: CGPoint(x: size.width, y: 0)), lineWidth: 0.8)
      }
    }.accessibilityHidden(true)
  }
}

struct Hero<Content: View>: View {
  let title: String
  let badge: String
  var spacing: CGFloat = 12
  @ViewBuilder var content: () -> Content
  @Environment(\.accessibilityReduceTransparency) private var opaque
  @Environment(\.colorSchemeContrast) private var contrast
  var body: some View {
    let shape = RoundedRectangle(cornerRadius: 32, style: .continuous)
    VStack(alignment: .leading, spacing: spacing) {
      HStack {
        Text(title).font(.headline).foregroundStyle(Color.sprout)
        Spacer()
        Text(badge).font(.footnote).foregroundStyle(.white.opacity(0.86))
      }
      content()
    }
    .padding(21).frame(maxWidth: .infinity, alignment: .leading)
    .foregroundStyle(.white).tint(.sprout)
    .background {
      if #available(iOS 26, macOS 26, *), !opaque, contrast != .increased {
        shape.fill(
          LinearGradient(
            colors: [
              Color(red: 0.21, green: 0.31, blue: 0.18), Color.ink,
              Color(red: 0.05, green: 0.18, blue: 0.17),
            ], startPoint: .topLeading, endPoint: .bottomTrailing)
        )
        .overlay(alignment: .topTrailing) {
          LensReflection().frame(width: 148, height: 112).clipShape(shape).allowsHitTesting(false)
        }
        .glassEffect(.clear.tint(Color.ink.opacity(0.24)), in: shape)
      } else {
        shape.fill(Color.ink)
      }
    }
    .environment(\.colorScheme, .dark)
  }
}
func amount(_ value: String) -> some View {
  Text(value).font(.system(size: 46, weight: .semibold, design: .rounded)).tracking(-1.6)
    .monospacedDigit().lineLimit(1).minimumScaleFactor(0.52).contentTransition(.numericText())
}
func caption(_ value: String) -> some View {
  Text(value).font(.footnote).foregroundStyle(.primary.opacity(0.74)).fixedSize(
    horizontal: false, vertical: true)
}
func pair(_ name: String, _ value: String) -> some View {
  ViewThatFits(in: .horizontal) {
    HStack(alignment: .firstTextBaseline, spacing: 14) {
      Text(name).foregroundStyle(.primary.opacity(0.78)).fixedSize()
      Spacer(minLength: 0)
      Text(value).fontWeight(.medium).fixedSize()
    }
    VStack(alignment: .leading, spacing: 5) {
      Text(name).foregroundStyle(.primary.opacity(0.78))
      Text(value).fontWeight(.medium)
    }.frame(maxWidth: .infinity, alignment: .leading)
  }.font(.subheadline).monospacedDigit().fixedSize(horizontal: false, vertical: true)
}
func ledgerLine(_ title: String, _ detail: String, _ value: String) -> some View {
  let label = VStack(alignment: .leading, spacing: 3) {
    Text(title).font(.subheadline.weight(.medium))
    Text(detail).font(.caption).foregroundStyle(.primary.opacity(0.68))
  }
  let figure = Text(value).font(.system(.body, design: .rounded, weight: .semibold))
    .monospacedDigit()
  return ViewThatFits(in: .horizontal) {
    HStack(spacing: 12) {
      label.fixedSize()
      Spacer(minLength: 0)
      figure.fixedSize()
    }
    VStack(alignment: .leading, spacing: 6) {
      label
      figure
    }
  }.frame(maxWidth: .infinity, alignment: .leading).padding(.vertical, 4)
}
func metric(_ name: String, _ value: String) -> some View {
  VStack(alignment: .leading, spacing: 5) {
    caption(name)
    Text(value).font(.headline).monospacedDigit().lineLimit(1).minimumScaleFactor(0.62)
  }
  .frame(maxWidth: .infinity, alignment: .leading)
}
struct Candle: Equatable {
  let open, close, high, low: Double
  init(_ values: [Double], _ i: Int, range: Double? = nil) {
    close = values[i]
    open = i == 0 ? close * 0.998 : values[i - 1]
    let wick = (range ?? (values.max()! - values.min()!)) * 0.028
    high = max(open, close) + wick
    low = min(open, close) - wick
  }
}
struct Plot: View {
  let lines: [[Double]]
  let colors: [Color]
  let labels: [String]
  let candles: [Candle]?
  let stacked: Bool
  let height: CGFloat
  let expandable: Bool
  let dashedBenchmark: Bool
  @ViewState private var presenting = false
  let domain: ChartDomain
  let markerIndices: [Int]?
  let spokenSummary: String?
  let readout: Binding<Int?>
  let detail: (Int) -> String
  init(
    lines: [[Double]], colors: [Color], labels: [String], candles: [Candle]? = nil,
    stacked: Bool = false, height: CGFloat = 148, expandable: Bool = true,
    dashedBenchmark: Bool = false,
    markerIndices: [Int]? = nil,
    spokenSummary: String? = nil, readout: Binding<Int?>,
    detail: @escaping (Int) -> String
  ) {
    self.lines = lines
    self.colors = colors
    self.labels = labels
    self.candles = candles
    self.stacked = stacked
    self.height = height
    self.expandable = expandable
    self.dashedBenchmark = dashedBenchmark
    self.markerIndices = markerIndices
    self.spokenSummary = spokenSummary
    self.readout = readout
    self.detail = detail
    domain = ChartDomain(lines, stacked: stacked, candles: candles)
  }
  @ViewState private var revealed = false
  @AccessibilityFocusState private var focused: Bool
  @ViewState private var scrub: Int?
  @ViewState private var accessibleIndex: Int?
  @ViewState private var hover: Int?
  @Environment(\.accessibilityReduceMotion) private var reduced
  var body: some View {
    let last = lines[0].count - 1
    let selection = (scrub ?? hover ?? accessibleIndex).map { min(last, max(0, $0)) }
    VStack(spacing: 0) {
      HStack(spacing: 4) {
        GeometryReader { geo in
          let width = max(1, geo.size.width - 18)
          Trace(
            lines: lines, colors: colors, candles: candles, stacked: stacked,
            markerIndices: markerIndices, inspecting: selection != nil,
            dashedBenchmark: dashedBenchmark
          )
          .equatable()
          .mask(alignment: .leading) {
            Rectangle().scaleEffect(x: revealed || reduced ? 1 : 0, y: 1, anchor: .leading)
          }
          .onAppear {
            guard !revealed else { return }
            withAnimation(reduced ? nil : .easeOut(duration: 0.34)) { revealed = true }
          }
          .overlay(alignment: .leading) {
            if let selection {
              let x = 9 + width * CGFloat(selection) / CGFloat(max(1, last))
              Canvas { ctx, size in
                let beam = CGRect(x: x - 14, y: 0, width: 28, height: size.height)
                ctx.fill(
                  Path(beam),
                  with: .linearGradient(
                    Gradient(colors: [.clear, colors[0].opacity(0.15), .clear]),
                    startPoint: CGPoint(x: x - 14, y: 0), endPoint: CGPoint(x: x + 14, y: 0)))
                ctx.fill(
                  Path(CGRect(x: x - 0.5, y: 0, width: 1, height: size.height)),
                  with: .color(.secondary))
                var sum = 0.0
                for k in lines.indices {
                  let value = lines[k][selection]
                  let y = domain.y(stacked ? 100 - sum - value / 2 : value, height: size.height)
                  sum += value
                  let circle = Path(ellipseIn: CGRect(x: x - 4, y: y - 4, width: 8, height: 8))
                  ctx.fill(
                    Path(ellipseIn: CGRect(x: x - 8, y: y - 8, width: 16, height: 16)),
                    with: .color(colors[k].opacity(0.24)))
                  ctx.fill(circle, with: .color(colors[k]))
                  ctx.stroke(circle, with: .color(.white), lineWidth: 1.5)
                }
              }.allowsHitTesting(false)
            }
          }
          .contentShape(Rectangle())
          #if os(iOS)
            .overlay {
              HorizontalScrubber { x in
                scrub = x.map { Int((($0 - 9) / width * CGFloat(last)).rounded()) }
              }
            }
          #endif
          .onContinuousHover { phase in
            switch phase {
            case .active(let point): hover = Int(((point.x - 9) / width * CGFloat(last)).rounded())
            case .ended: hover = nil
            }
          }
        }.frame(height: height)
        VStack(alignment: .trailing, spacing: 0) {
          Text(number(domain.high))
          Spacer()
          Text(number((domain.high + domain.low) / 2))
          Spacer()
          Text(number(domain.low))
        }.font(.caption2).monospacedDigit().foregroundStyle(.primary.opacity(0.75)).padding(
          .vertical, 6
        ).frame(height: height)
      }
      .animation(reduced ? nil : Motion.press, value: selection != nil)
      .accessibilityElement(children: .ignore).accessibilityLabel("走势")
      .onChange(of: selection) { _, value in readout.wrappedValue = value }
      .onDisappear { readout.wrappedValue = nil }
      .accessibilityFocused($focused)
      .onChange(of: focused) { _, active in if !active { accessibleIndex = nil } }
      .onChange(of: scrub != nil) { _, active in if active { accessibleIndex = nil } }
      .accessibilityValue(Text(selection.map(detail) ?? spokenSummary ?? detail(last)))
      .accessibilityAdjustableAction { direction in
        accessibleIndex = max(
          0, min(last, (selection ?? last) + (direction == .increment ? 1 : -1)))
      }
      if expandable {
        HStack {
          ForEach(labels.indices, id: \.self) { i in
            if i > 0 { Spacer() }
            caption(labels[i])
          }
          Spacer()
          Button {
            presenting = true
          } label: {
            Image(systemName: "arrow.up.left.and.arrow.down.right").frame(width: 44, height: 44)
          }
          .accessibilityLabel("全屏图表")
        }.fullScreenCover(isPresented: $presenting) {
          ChartViewer(
            lines: lines, colors: colors, candles: candles, stacked: stacked,
            dashedBenchmark: dashedBenchmark, detail: detail)
        }
      }
    }

  }
}

struct Meter: View {
  let fraction: Double
  let color: Color
  var body: some View {
    GeometryReader { geo in
      Capsule().fill(.secondary.opacity(0.14))
        .overlay(alignment: .leading) {
          Capsule().fill(
            LinearGradient(
              colors: [color.opacity(0.68), color], startPoint: .leading, endPoint: .trailing)
          )
          .overlay(
            Capsule().strokeBorder(
              LinearGradient(
                colors: [.white.opacity(0.55), .clear], startPoint: .top, endPoint: .bottom),
              lineWidth: 1)
          )
          .frame(width: geo.size.width * min(1, max(0, fraction)))
        }
    }.frame(height: 9).accessibilityHidden(true)
  }
}
struct Choices<Value: Hashable>: View {
  @Binding var selection: Value
  let options: [(Value, String)]
  @Environment(\.accessibilityReduceMotion) private var reduced
  var body: some View {
    Picker("切换视图", selection: $selection.animation(reduced ? nil : Motion.quick)) {
      ForEach(options.indices, id: \.self) { i in
        Text(options[i].1).tag(options[i].0)
      }
    }.pickerStyle(.segmented).frame(minHeight: 44)
  }
}

// Discrete changes settle quickly. Continuous input never inherits a spring.
enum Motion {
  static let settle = Animation.smooth(duration: 0.22, extraBounce: 0)
  static let quick = Animation.easeOut(duration: 0.14)
  static let press = Animation.easeOut(duration: 0.08)
}

struct TouchFeedback: ButtonStyle {
  @Environment(\.accessibilityReduceMotion) private var reduced
  @Environment(\.isEnabled) private var enabled
  func makeBody(configuration: Configuration) -> some View {
    configuration.label
      .contentShape(Rectangle())
      .scaleEffect(configuration.isPressed && !reduced ? 0.985 : 1)
      .opacity(!enabled ? 0.48 : configuration.isPressed ? 0.68 : 1)
      .animation(
        reduced ? nil : configuration.isPressed ? Motion.press : Motion.quick,
        value: configuration.isPressed
      )
      .hoverEffectIfAvailable()
  }
}
extension View {
  @ViewBuilder func hoverEffectIfAvailable() -> some View {
    #if os(iOS)
      self.hoverEffect(.highlight)
    #else
      self
    #endif
  }
}

struct DetailExpansion: DisclosureGroupStyle {
  @Environment(\.accessibilityReduceMotion) private var reduced
  func makeBody(configuration: Configuration) -> some View {
    VStack(alignment: .leading, spacing: 0) {
      Button {
        withAnimation(reduced ? nil : Motion.settle) { configuration.isExpanded.toggle() }
      } label: {
        HStack {
          configuration.label
          Spacer(minLength: 4)
          Image(systemName: "chevron.right").font(.caption.bold())
            .rotationEffect(.degrees(configuration.isExpanded ? 90 : 0))
            .accessibilityHidden(true)
        }.frame(minHeight: 44).contentShape(Rectangle())
      }.buttonStyle(TouchFeedback()).accessibilityValue(configuration.isExpanded ? "已展开" : "已收起")
      if configuration.isExpanded {
        VStack(alignment: .leading, spacing: 12) { configuration.content }
          .frame(maxWidth: .infinity, alignment: .leading)
          .padding(.vertical, 6).transition(.opacity)
      }
    }.clipped()
  }
}

#if os(iOS)
  // Decide the axis before recognition so a vertical swipe can scroll the parent.
  private struct HorizontalScrubber: UIViewRepresentable {
    let changed: (CGFloat?) -> Void
    func makeUIView(context: Context) -> Surface { Surface() }
    func updateUIView(_ view: Surface, context: Context) { view.changed = changed }

    final class Surface: UIView, UIGestureRecognizerDelegate {
      var changed: ((CGFloat?) -> Void)?
      override init(frame: CGRect) {
        super.init(frame: frame)
        let pan = UIPanGestureRecognizer(target: self, action: #selector(track(_:)))
        pan.maximumNumberOfTouches = 1
        pan.delegate = self
        addGestureRecognizer(pan)
      }
      required init?(coder: NSCoder) { nil }
      override func gestureRecognizerShouldBegin(_ recognizer: UIGestureRecognizer) -> Bool {
        guard recognizer.view === self, let pan = recognizer as? UIPanGestureRecognizer else {
          return true
        }
        let velocity = pan.velocity(in: self)
        return abs(velocity.x) > abs(velocity.y)
      }
      func gestureRecognizer(
        _ recognizer: UIGestureRecognizer, shouldBeRequiredToFailBy other: UIGestureRecognizer
      ) -> Bool {
        guard let scroll = other.view as? UIScrollView else { return false }
        return other === scroll.panGestureRecognizer
      }
      @objc private func track(_ pan: UIPanGestureRecognizer) {
        switch pan.state {
        case .began, .changed: changed?(pan.location(in: self).x)
        default: changed?(nil)
        }
      }
    }
  }
#endif

/// A quiet colophon at the end of a section, outside the interactive controls.
struct LedgerNote: View {
  @AppStorage("showNotes") private var visible = true
  let seal: String
  let text: String
  @ScaledMetric(relativeTo: .footnote) private var unit: CGFloat = 14
  @Environment(\.colorScheme) private var scheme
  var body: some View {
    if visible { note }
  }
  private var note: some View {
    HStack(alignment: .top, spacing: 13) {
      Text(seal.map(String.init).joined(separator: "\n"))
        .font(.system(.footnote, design: .serif, weight: .semibold))
        .lineSpacing(1).foregroundStyle(.white)
        .frame(width: unit * 1.75, height: unit * 3.1)
        .background(
          Color(red: 0.64, green: 0.20, blue: 0.14), in: RoundedRectangle(cornerRadius: 4)
        )
        .overlay(
          RoundedRectangle(cornerRadius: 2).stroke(.white.opacity(0.72), lineWidth: 0.6).padding(2)
        )
        .accessibilityHidden(true)
      Text(text).font(.system(.body, design: .serif))
        .tracking(0.55).lineSpacing(6).fixedSize(horizontal: false, vertical: true)
        .foregroundStyle(
          scheme == .dark
            ? Color(red: 0.94, green: 0.89, blue: 0.78) : Color(red: 0.25, green: 0.20, blue: 0.14)
        )
        .frame(maxWidth: .infinity, alignment: .leading)
    }.padding(.vertical, 10).padding(.horizontal, 2)
      .accessibilityElement(children: .ignore).accessibilityLabel(seal + "。" + text)
      .accessibilityIdentifier("note-" + seal)
  }
}

struct ShortcutStrip<Content: View>: View {
  @Environment(\.dynamicTypeSize) private var size
  @ViewBuilder var content: () -> Content
  var body: some View {
    let layout =
      size >= .xxLarge ? AnyLayout(VStackLayout(spacing: 6)) : AnyLayout(HStackLayout(spacing: 6))
    layout { content() }
      .font(.subheadline.weight(.semibold))
      .labelStyle(ShortcutLabel())
      .buttonStyle(TouchFeedback())
      .padding(5)
      .background(.regularMaterial, in: RoundedRectangle(cornerRadius: 22, style: .continuous))
  }
}
private struct ShortcutLabel: LabelStyle {
  func makeBody(configuration: Configuration) -> some View {
    VStack(spacing: 6) {
      configuration.icon.font(.title3)
      configuration.title
    }.frame(maxWidth: .infinity, minHeight: 58)
      .contentShape(Rectangle())
  }
}

struct ReturnTag: View {
  let value: String
  var body: some View {
    Text(value).font(.subheadline.weight(.semibold)).monospacedDigit()
      .foregroundStyle(Color.sprout).padding(.horizontal, 10).padding(.vertical, 5)
      .background(Color.sprout.opacity(0.11), in: Capsule())
  }
}

func seriesLabel(_ name: String, _ value: Double, _ color: Color) -> some View {
  VStack(alignment: .leading, spacing: 4) {
    HStack(spacing: 6) {
      Capsule().fill(color).frame(width: 16, height: 3)
      Text(name).font(.subheadline)
    }
    Text(signed(value) + "%").font(.title3.weight(.semibold)).monospacedDigit()
  }.frame(maxWidth: .infinity, alignment: .leading)
}
