import SwiftUI
import UIKit

/// The same bundled artwork used by the in-app carousel. No network, meal
/// history, location or shared storage is required to draw the widget.
struct MealWidgetCover: View {
  private static let image: UIImage? = {
    guard let url = Bundle.main.url(forResource: "xiao-long-bao", withExtension: "jpg"),
          let original = UIImage(contentsOfFile: url.path) else { return nil }
    return original.preparingThumbnail(of: CGSize(width: 1152, height: 1728)) ?? original
  }()

  var body: some View {
    Color.black
      .overlay {
        if let image = Self.image {
          // Align the focal point of the portrait shot with the visible
          // area above the links, for both square and panoramic sizes.
          GeometryReader { box in
            let size = box.size
            let wide = size.width > size.height * 1.45
            let width = wide ? size.width * 0.75 : size.width
            let filledHeight = max(size.height, width * image.size.height / image.size.width)
            let focus = size.height * (wide ? 0.50 : 0.56)
            let crop = min(filledHeight - size.height, max(0, filledHeight * 0.435 - focus))
            Image(uiImage: image)
              .resizable()
              .scaledToFill()
              .frame(width: width, height: filledHeight)
              .mask {
                LinearGradient(
                  colors: wide ? [.clear, .black] : [.black, .black],
                  startPoint: .leading, endPoint: UnitPoint(x: 0.26, y: 0.5)
                )
              }
              .offset(x: size.width - width, y: -crop)
          }
        }
      }
      .clipped()
      .overlay {
        LinearGradient(
          stops: [
            .init(color: .black.opacity(0.54), location: 0),
            .init(color: .black.opacity(0.06), location: 0.35),
            .init(color: .black.opacity(0.48), location: 0.62),
            .init(color: .black.opacity(0.96), location: 1)
          ],
          startPoint: .top, endPoint: .bottom
        )
      }
      .overlay {
        LinearGradient(colors: [.black.opacity(0.66), .clear], startPoint: .topLeading, endPoint: .center)
      }
      .accessibilityHidden(true)
  }
}
