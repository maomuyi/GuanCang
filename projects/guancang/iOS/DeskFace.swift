import SwiftUI

struct DeskFace: View {
  let wide: Bool
  static let background = LinearGradient(
    colors: [Color(red: 0.12, green: 0.23, blue: 0.17), Color(red: 0.03, green: 0.12, blue: 0.13)],
    startPoint: .topLeading, endPoint: .bottomTrailing)
  var body: some View {
    VStack(alignment: .leading, spacing: 6) {
      HStack {
        Text("观 市").font(.headline)
        Spacer(minLength: 2)
        Text(dateLabel(0)).font(.caption2).monospacedDigit()
      }
      Spacer(minLength: 2)
      HStack {
        VStack(alignment: .leading, spacing: 4) {
          Text("当日回报").font(.caption)
          Text(Book.dailyRate.map { signed($0) + "%" } ?? "待核实").font(
            .system(.title, design: .rounded, weight: .medium)
          ).foregroundStyle(Color(red: 0.80, green: 0.97, blue: 0.32)).privacySensitive()
        }
        if wide {
          Spacer()
          VStack(alignment: .leading, spacing: 6) {
            Text("今日归因").font(.caption)
            Text(Book.headline).font(.subheadline).privacySensitive()
          }
        }
      }
      Spacer(minLength: 2)
      Text("日终记录").font(.caption2).opacity(0.75)
    }.lineLimit(1).minimumScaleFactor(0.7).foregroundStyle(.white)
  }
}
