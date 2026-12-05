import SwiftUI

struct Eye: View {
  var side: CGFloat = 32
  var backing = true
  var body: some View {
    Canvas { context, size in
      context.scaleBy(x: size.width / 100, y: size.height / 100)
      if backing {
        context.fill(
          Path(roundedRect: CGRect(x: 0, y: 0, width: 100, height: 100), cornerRadius: 23),
          with: .color(.ink))
      }
      var p = Path()
      p.move(to: .init(x: 16, y: 34))
      p.addCurve(
        to: .init(x: 85, y: 29), control1: .init(x: 40, y: 13), control2: .init(x: 58, y: 30))
      p.move(to: .init(x: 15, y: 49))
      p.addCurve(
        to: .init(x: 84, y: 46), control1: .init(x: 48, y: 27), control2: .init(x: 50, y: 52))
      p.move(to: .init(x: 15, y: 49))
      p.addCurve(
        to: .init(x: 74, y: 47), control1: .init(x: 45, y: 70), control2: .init(x: 54, y: 48))
      p.move(to: .init(x: 34, y: 57))
      p.addQuadCurve(to: .init(x: 31, y: 79), control: .init(x: 35, y: 70))
      p.move(to: .init(x: 48, y: 57))
      p.addCurve(
        to: .init(x: 82, y: 65), control1: .init(x: 56, y: 54), control2: .init(x: 69, y: 92))
      p.addCurve(
        to: .init(x: 73, y: 67), control1: .init(x: 85, y: 57), control2: .init(x: 74, y: 59))
      context.stroke(
        p, with: .color(.sprout), style: .init(lineWidth: 3.2, lineCap: .round, lineJoin: .round))
      context.fill(
        Path(ellipseIn: .init(x: 31, y: 42, width: 12, height: 12)), with: .color(.sprout))
    }.frame(width: side, height: side).accessibilityHidden(true)
  }
}

struct GlassOpening: View {
  let drawn: Bool
  let lit: Bool
  @Environment(\.accessibilityReduceTransparency) private var opaque
  private let glass = RoundedRectangle(cornerRadius: 35, style: .continuous)
  private let jade = Color(red: 0.29, green: 0.78, blue: 0.62)

  var body: some View {
    GeometryReader { proxy in
      let short = min(proxy.size.width, proxy.size.height)
      let scale = min(1.18, max(0.68, short / 400))
      ZStack {
        Color("LaunchInk")
        ZStack {
          Color(red: 0.022, green: 0.062, blue: 0.055)
          RadialGradient(
            colors: [jade.opacity(0.21), .clear], center: .center,
            startRadius: 0, endRadius: short * 0.90)
          if !opaque {
            silk(short).frame(width: short * 2.5, height: short * 1.8)
              .offset(x: lit ? 0 : -24, y: lit ? -14 : 2)
            RadialGradient(
              colors: [jade.opacity(0.095), .clear], center: .trailing, startRadius: 0,
              endRadius: short * 0.86
            ).offset(y: short * 0.30)
          }
        }.opacity(drawn ? 1 : 0)
        ZStack {
          Image("LaunchGlass").opacity(drawn ? 0 : 1)
          lens.opacity(drawn ? 1 : 0)
          Eye(side: 100, backing: false)
            .shadow(color: .black.opacity(drawn ? 0.28 : 0), radius: 2, y: 2)
            .opacity(drawn ? 1 : 0)
          Text("观仓").font(.system(size: 28, weight: .medium, design: .serif))
            .tracking(6).padding(.leading, 6).foregroundStyle(Color.white.opacity(0.94))
            .offset(y: drawn ? 110 : 119).opacity(drawn ? 1 : 0)
        }.scaleEffect(drawn ? scale : 1).offset(y: drawn ? -36 * scale : 0)
      }.frame(width: proxy.size.width, height: proxy.size.height).clipped()
    }.ignoresSafeArea()
  }

  private func silk(_ short: CGFloat) -> some View {
    ZStack {
      Ellipse().fill(
        LinearGradient(
          colors: [.clear, .sprout.opacity(0.22), jade.opacity(0.10), .clear], startPoint: .leading,
          endPoint: .trailing)
      )
      .scaleEffect(x: 0.9, y: 0.20).blur(radius: 36).offset(y: -50)
      Ellipse().fill(
        LinearGradient(
          colors: [.black.opacity(0.55), .black.opacity(0.97)], startPoint: .top, endPoint: .bottom)
      )
      .overlay(
        Ellipse().stroke(
          LinearGradient(
            colors: [.clear, .sprout.opacity(0.34), jade.opacity(0.15), .clear],
            startPoint: .leading, endPoint: .trailing), lineWidth: 1.2)
      )
      .blur(radius: 1.4).offset(y: short * 0.9).scaleEffect(y: 0.86)
    }.rotationEffect(.degrees(-28))
  }

  @ViewBuilder private var material: some View {
    if opaque {
      glass.fill(Color.ink)
    } else if #available(iOS 26, *) {
      Color.clear.glassEffect(.clear.tint(.black.opacity(0.23)), in: glass)
    } else {
      glass.fill(.ultraThinMaterial).environment(\.colorScheme, .dark)
    }
  }

  private var lens: some View {
    ZStack {
      material
      glass.fill(
        LinearGradient(
          colors: [.white.opacity(0.16), .clear, jade.opacity(0.09)], startPoint: .topLeading,
          endPoint: .bottomTrailing))
      glass.strokeBorder(
        AngularGradient(
          colors: [
            .white.opacity(0.12), jade.opacity(0.94), .white.opacity(0.09), .white.opacity(0.13),
            .white.opacity(0.95), .white.opacity(0.16), .white.opacity(0.12),
          ], center: .center), lineWidth: 1.3)
      glass.strokeBorder(
        LinearGradient(
          colors: [.white.opacity(0.28), .clear, jade.opacity(0.23)], startPoint: .topLeading,
          endPoint: .bottomTrailing), lineWidth: 5
      ).blur(radius: 3).clipShape(glass)
      if !opaque {
        LinearGradient(
          colors: [.clear, .white.opacity(0.21), .clear], startPoint: .leading, endPoint: .trailing
        )
        .frame(width: 52, height: 210).rotationEffect(.degrees(25)).offset(x: lit ? 160 : -145)
        .frame(width: 132, height: 132).clipShape(glass)
      }
    }.frame(width: 132, height: 132).shadow(color: .black.opacity(0.46), radius: 21, y: 15)
      .scaleEffect(drawn ? 1 : 0.98)
  }
}
