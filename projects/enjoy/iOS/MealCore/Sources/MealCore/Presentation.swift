import Foundation

/// One history per running document. Sheets use the existing UIKit stack.
struct PageHistory {
  struct Page: Codable, Equatable {
    var view: String
    var id: Int?
    var y: Double = 0
  }
  struct Event: Decodable {
    let action: String
    let view: String?
    let id: Int?
    let y: Double?
  }
  struct Result: Encodable {
    let page: Page
    let changed: Bool
    let back: Bool
    let forward: Bool
  }
  private var pages = [Page(view: "home")]
  private var cursor = 0

  mutating func apply(_ event: Event) throws -> Result {
    let old = pages[cursor]
    if let y = event.y { pages[cursor].y = max(0, y) }
    switch event.action {
    case "reset": self = PageHistory()
    case "leaveShop":
      cursor = pages[..<cursor].lastIndex(where: { $0.view == "home" }) ?? 0
    case "back": cursor = max(0, cursor - 1)
    case "forward": cursor = min(pages.count - 1, cursor + 1)
    case "current": break
    case "visit":
      guard let view = event.view, ["home", "shop", "stars"].contains(view) else {
        throw Workflows.invalid
      }
      if old.view == view {
        pages[cursor].id = event.id
      } else {
        pages.removeSubrange((cursor + 1)..<pages.count)
        pages.append(Page(view: view, id: event.id))
        if pages.count > 100 { pages.removeFirst() }
        cursor = pages.count - 1
      }
    default: throw Workflows.invalid
    }
    let page = pages[cursor]
    return Result(
      page: page, changed: old.view != page.view || old.id != page.id, back: cursor > 0,
      forward: cursor + 1 < pages.count)
  }
}

/// Keep the original values of each live sheet, including parents hidden by a push.
/// Comparing the full ordered field list preserves repeated names and unchecked choices.
struct FormSessions {
  struct Event: Decodable {
    let action: String
    let id: String?
    let values: String?
    let path: [String]?
    let manual: Bool?
  }
  private struct Draft {
    var baseline: String?
    var current: String?
    var edited = false
    var dirty: Bool { baseline == nil ? edited : current != baseline }
  }
  private var drafts = [String: Draft]()
  mutating func apply(_ event: Event) throws -> Bool {
    if let path = event.path {
      let active = Set(path)
      drafts = drafts.filter { active.contains($0.key) }
    }
    if event.action == "prune" { return false }
    guard let id = event.id else { throw Workflows.invalid }
    var draft = drafts[id] ?? Draft()
    switch event.action {
    case "begin":
      if draft.baseline == nil { draft.baseline = event.values }
      draft.current = event.values
    case "mark": draft.edited = true
    case "clear": draft.edited = false
    case "sync": draft.current = event.values
    default: throw Workflows.invalid
    }
    drafts[id] = draft
    return event.manual == true || draft.dirty
  }
}

/// A delayed render cannot overwrite a newer local edit, even if UIKit rebuilt its row.
struct FieldValues {
  private var edits = [String: (revision: Int, value: String)]()
  mutating func edit(_ id: String, value: String, revision: Int) { edits[id] = (revision, value) }
  mutating func retain(_ ids: Set<String>) { edits = edits.filter { ids.contains($0.key) } }
  mutating func resolve(_ id: String, remote: String, revision: Int) -> String {
    if let edit = edits[id], edit.revision > revision { return edit.value }
    edits[id] = nil
    return remote
  }
}
