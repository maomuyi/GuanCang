import SwiftUI
import WidgetKit

struct MealWidgetFace: View {
  let small: Bool
  let usesArtwork: Bool
  @Environment(\.locale) private var locale
  private var zh: Bool { locale.language.languageCode?.identifier == "zh" }
  private var ink: Color { usesArtwork ? .white : .primary }

  private static let logo: UIImage? = {
    guard let url = Bundle.main.url(forResource: "mark", withExtension: "png"),
          let image = UIImage(contentsOfFile: url.path) else { return nil }
    return image.preparingThumbnail(of: CGSize(width: 84, height: 84)) ?? image
  }()

  var body: some View {
    VStack(alignment: .leading, spacing: 4) {
      HStack(spacing: 5) {
        if let logo = Self.logo {
          Image(uiImage: logo)
            .renderingMode(usesArtwork ? .original : .template)
            .resizable()
            .foregroundStyle(ink)
            .scaledToFit()
            .frame(width: 23, height: 23)
            .accessibilityHidden(true)
        }
        Text(verbatim: "ENJOY")
          .font(.headline.weight(.heavy))
          .tracking(-0.7)
          .lineLimit(1)
          .minimumScaleFactor(0.68)
      }
      .foregroundStyle(ink)
      .shadow(color: .black.opacity(usesArtwork ? 0.52 : 0), radius: 3, y: 1)
      .widgetAccentable()
      Spacer(minLength: 1)
      if small {
        ViewThatFits(in: .horizontal) {
          Label(zh ? "拍菜单" : "Scan menu", systemImage: "viewfinder")
            .fixedSize()
          Label(zh ? "拍菜单" : "Scan", systemImage: "viewfinder")
            .lineLimit(1)
            .minimumScaleFactor(0.66)
        }
        .font(.subheadline.weight(.semibold))
        .accessibilityLabel(zh ? "拍菜单" : "Scan menu")
        .padding(.horizontal, 11)
        .foregroundStyle(usesArtwork ? Color.black : Color.primary)
        .frame(maxWidth: .infinity, minHeight: 44)
        .background(usesArtwork ? Color.white : .primary.opacity(0.13), in: .capsule)
      } else {
        HStack(spacing: 7) {
          item("scan", "viewfinder", zh ? "拍菜单" : "Scan")
          item("find", "magnifyingglass", zh ? "找餐厅" : "Find")
          item("log", "square.and.pencil", zh ? "记一顿" : "Log")
          item("saved", "heart", zh ? "想吃" : "Saved")
        }
      }
    }
    .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
  }

  private func item(_ action: String, _ symbol: String, _ title: String) -> some View {
    let primary = action == "scan" && usesArtwork
    return Link(destination: URL(string: "enjoy-meal://\(action)")!) {
      VStack(spacing: 5) {
        Image(systemName: symbol)
          .font(.title3.weight(.medium))
          .accessibilityHidden(true)
        Text(title)
          .font(.caption.weight(.semibold))
          .lineLimit(1)
          .minimumScaleFactor(0.73)
      }
      .foregroundStyle(primary ? .black : ink)
      .frame(maxWidth: .infinity, minHeight: 48)
      .padding(.vertical, 6)
      .background(primary ? Color.white : ink.opacity(0.15), in: .rect(cornerRadius: 19))
    }
    .accessibilityLabel(title)
  }
}
