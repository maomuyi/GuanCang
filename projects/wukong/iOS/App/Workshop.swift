import SwiftUI

struct Topic: Decodable, Identifiable {
  let id: String, product: Int, title: String, detail: String, stage: String, count: Int,
    supported: Bool
}
struct Notice: Decodable, Identifiable {
  let id: String, product: Int, title: String, seen: Bool
}
struct ReleaseNote: Decodable, Identifiable {
  let product: Int, version: String, summary: String, created: Double
  var id: String { "\(product)-\(version)" }
}
struct Board: Decodable {
  var topics = [Topic](), notices = [Notice](), versions = [ReleaseNote](), email = ""
  var active: [Topic] { topics.filter { ["计划中", "开发中", "内测中"].contains($0.stage) } }
  var unread: [String] { notices.filter { !$0.seen }.map(\.id) }
}
extension Store {
  func workshop(_ path: String, _ values: [String: Any] = [:]) async throws -> Data {
    try await call("workshop/" + path, values.merging(["owner": archive.owner]) { _, new in new })
  }
  func syncBoard(read: Bool = false) async {
    boardRevision += 1
    let revision = boardRevision
    do {
      let next = try JSONDecoder().decode(Board.self, from: try await workshop("board"))
      guard revision == boardRevision else { return }
      board = next
      if read && !next.unread.isEmpty {
        _ = try await workshop("read", ["ids": next.unread])
        if revision == boardRevision { await syncBoard() }
      }
    } catch { if read { self.error = "进展暂时无法同步，请刷新重试" } }
  }
  var releases: [ReleaseNote] {
    var result = board.versions
    for (i, p) in products.enumerated()
    where !p.update.isEmpty
      && !result.contains(where: { $0.product == i && $0.version == (p.version ?? "") })
    {
      let date = ISO8601DateFormatter().date(from: (p.updated ?? "") + "T00:00:00Z")
      result.append(
        ReleaseNote(
          product: i, version: p.version ?? "", summary: p.update,
          created: (date?.timeIntervalSince1970 ?? 0) * 1000))
    }
    return result.sorted { $0.created > $1.created }
  }
}
