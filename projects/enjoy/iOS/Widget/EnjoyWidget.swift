import WidgetKit
import SwiftUI

private struct Entry: TimelineEntry { let date = Date() }
private struct Provider: TimelineProvider {
  func placeholder(in context: Context) -> Entry { Entry() }
  func getSnapshot(in context: Context, completion: @escaping (Entry) -> Void) { completion(Entry()) }
  func getTimeline(in context: Context, completion: @escaping (Timeline<Entry>) -> Void) {
    completion(Timeline(entries: [Entry()], policy: .never))
  }
}

private struct MealActions: View {
  @Environment(\.widgetFamily) var family
  private static let logo: UIImage? = {
    guard let url = Bundle.main.url(forResource: "mark", withExtension: "png"),
          let image = UIImage(contentsOfFile: url.path) else { return nil }
    return image.preparingThumbnail(of: CGSize(width: 90, height: 90)) ?? image
  }()
  var zh: Bool { Locale.preferredLanguages.first?.hasPrefix("zh") == true }

  func item(_ key: String, _ icon: String, _ label: String) -> some View {
    Link(destination: URL(string: "enjoy-meal://\(key)")!) {
      VStack(spacing: 8) {
        Image(systemName: icon).font(.title2.weight(.medium)).foregroundStyle(.orange)
        Text(label).font(.caption.weight(.semibold)).minimumScaleFactor(0.75)
      }.frame(maxWidth: .infinity, maxHeight: .infinity)
    }
  }
  var body: some View {
    VStack(alignment: .leading, spacing: 6) {
      HStack(spacing: 6) {
        if let logo = Self.logo {
          Image(uiImage: logo).renderingMode(.original).resizable().frame(width: 28, height: 28)
        }
        Text("ENJOY").font(.system(.subheadline, design: .rounded, weight: .bold))
      }
      if family == .systemSmall {
        Spacer()
        Image(systemName: "viewfinder").font(.largeTitle).foregroundStyle(.orange)
        Text(zh ? "拍菜单" : "Scan menu").font(.headline)
      } else {
        HStack(spacing: 0) {
          item("scan", "viewfinder", zh ? "拍菜单" : "Scan")
          item("find", "magnifyingglass", zh ? "找餐厅" : "Find")
          item("log", "square.and.pencil", zh ? "记一顿" : "Log")
          item("saved", "heart", zh ? "想吃" : "Saved")
        }
      }
    }
    .frame(maxWidth: .infinity, alignment: .leading)
    .containerBackground(.background, for: .widget)
    .widgetURL(URL(string: "enjoy-meal://scan"))
  }
}
@main struct EnjoyWidget: Widget {
  var body: some WidgetConfiguration {
    StaticConfiguration(kind: "EnjoyMealActions", provider: Provider()) { _ in MealActions() }
      .configurationDisplayName("ENJOY")
      .description(Locale.preferredLanguages.first?.hasPrefix("zh") == true ? "拍菜单、找餐厅或记录一顿饭。" : "Scan menus, find places and log meals.")
      .supportedFamilies([.systemSmall,.systemMedium])
  }
}
