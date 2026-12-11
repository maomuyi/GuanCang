import SwiftUI

struct Eye: View {
  var side: CGFloat = 32
  var body: some View {
    Image("MarketMark").resizable().interpolation(.high)
      .frame(width: side, height: side)
      .accessibilityHidden(true)
  }
}

struct BrandOpening: View {
  let revealed: Bool

  var body: some View {
    ZStack {
      Color("CanvasBase")
      Eye(side: 78)
        .offset(y: -24)
        .overlay {
          Text("观市")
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
