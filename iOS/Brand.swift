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

struct BrandOpening: View {
  let revealed: Bool

  var body: some View {
    ZStack {
      Color("CanvasBase")
      Image("OpeningMark")
        .resizable()
        .frame(width: 84, height: 84)
        .scaleEffect(revealed ? 0.92 : 1)
        .offset(y: revealed ? -24 : 0)
        .overlay {
          Text("观仓")
            .font(.system(size: 24, weight: .semibold))
            .tracking(3).padding(.leading, 3)
            .foregroundStyle(.primary)
            .fixedSize()
            .offset(y: revealed ? 49 : 56)
            .opacity(revealed ? 1 : 0)
        }
    }.ignoresSafeArea()
  }
}
