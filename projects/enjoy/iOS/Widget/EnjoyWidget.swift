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
  @Environment(\.widgetFamily) private var family
  @Environment(\.widgetRenderingMode) private var rendering
  @Environment(\.showsWidgetContainerBackground) private var showsBackground

  var body: some View {
    let showPhoto = rendering == .fullColor && showsBackground
    MealWidgetFace(small: family == .systemSmall, usesArtwork: showPhoto)
      .containerBackground(for: .widget) {
        if showPhoto { MealWidgetCover() } else { Color.clear }
      }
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
