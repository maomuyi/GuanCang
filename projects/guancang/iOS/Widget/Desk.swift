import SwiftUI
import WidgetKit

struct DayEntry: TimelineEntry { let date: Date }
struct Provider: TimelineProvider {
  func placeholder(in context: Context) -> DayEntry { DayEntry(date: Date()) }
  func getSnapshot(in context: Context, completion: @escaping (DayEntry) -> Void) {
    completion(DayEntry(date: Date()))
  }
  func getTimeline(in context: Context, completion: @escaping (Timeline<DayEntry>) -> Void) {
    completion(Timeline(entries: [DayEntry(date: Date())], policy: .never))
  }
}
struct Desk: View {
  @Environment(\.widgetFamily) var family
  var body: some View {
    DeskFace(wide: family == .systemMedium)
      .containerBackground(for: .widget) { DeskFace.background }
      .widgetURL(URL(string: "guancang://today"))
  }
}
@main struct DeskWidget: Widget {
  var body: some WidgetConfiguration {
    StaticConfiguration(kind: "GuanCangDay", provider: Provider()) { _ in Desk() }
      .configurationDisplayName("观市 · 日终").description("查看最近一天的回报和盈亏归因，不显示资产金额。").supportedFamilies(
        [.systemSmall, .systemMedium])
  }
}
