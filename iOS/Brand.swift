import SwiftUI

struct Eye: View {
  var side: CGFloat = 32
  var body: some View {
    Image("OpeningMark").resizable().interpolation(.high)
      .frame(width: side, height: side)
      .accessibilityHidden(true)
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
