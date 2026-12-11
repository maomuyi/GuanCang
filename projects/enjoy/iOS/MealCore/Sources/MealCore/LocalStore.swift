import Foundation

/// One atomic document keeps catalog indices and the records referring to them together.
/// Values stay lossless, including photos, unknown fields and existing backup versions.
final class LocalStore {
  enum Failure: Error { case incompatible, notReady, verification }
  private struct Document: Codable, Equatable {
    let version: Int
    var values: [String: String]
  }
  private let file: URL
  private var current: Document?
  init(file: URL) { self.file = file }

  // Call only on the owning serial queue. Never substitute an empty store for
  // an unreadable document or repeat a first import after an intentional wipe.
  func existing() throws -> [String: String]? {
    if let current { return current.values }
    guard FileManager.default.fileExists(atPath: file.path) else { return nil }
    let doc = try load()
    guard doc.version == 1 else { throw Failure.incompatible }
    current = doc
    return doc.values
  }
  func open(legacy: [String: String]) throws -> [String: String] {
    if let loaded = try existing() { return loaded }
    let initial = Document(version: 1, values: legacy)
    try save(initial)
    guard try load() == initial else { throw Failure.verification }
    current = initial
    return initial.values
  }
  func set(_ key: String, _ value: String?) throws {
    guard var next = current else { throw Failure.notReady }
    next.values[key] = value
    try replace(next.values)
  }
  func replace(_ values: [String: String]) throws {
    guard let current else { throw Failure.notReady }
    if values == current.values { return }
    let next = Document(version: 1, values: values)
    try save(next)
    self.current = next
  }
  func backup() throws -> Data {
    guard let current else { throw Failure.notReady }
    let keys = Workflows.backupKeys
    var fields = [String]()
    for key in keys {
      let value: String
      if let raw = current.values[key] {
        if key == "lastArea" {
          value = String(decoding: try JSONEncoder().encode(raw), as: UTF8.self)
        } else {
          _ = try JSONSerialization.jsonObject(with: Data(raw.utf8), options: .fragmentsAllowed)
          value = raw
        }
      } else {
        value = "null"
      }
      fields.append("\"" + key + "\":" + value)
    }
    return Data(("{" + fields.joined(separator: ",") + "}").utf8)
  }
  private func load() throws -> Document {
    try PropertyListDecoder().decode(Document.self, from: Data(contentsOf: file))
  }
  private func save(_ doc: Document) throws {
    let folder = file.deletingLastPathComponent()
    try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
    let encoder = PropertyListEncoder()
    encoder.outputFormat = .binary
    let data = try encoder.encode(doc)
    #if os(iOS)
      try data.write(
        to: file, options: [.atomic, .completeFileProtectionUntilFirstUserAuthentication])
    #else
      try data.write(to: file, options: .atomic)
    #endif
  }
}

final class NativeRuntime: @unchecked Sendable {
  private let queue = DispatchQueue(label: "enjoy.domain", qos: .userInitiated)
  private let store: LocalStore
  private var pages = PageHistory()
  private var forms = FormSessions()
  private var staged: Workflows.Restore?
  private var history = OrderHistory()
  private struct Undo: Decodable { let token: String }
  private var session: [String: String]?
  init(file: URL) { store = LocalStore(file: file) }
  func handle(_ message: String, completion: @escaping @MainActor @Sendable (String?) -> Void) {
    queue.async {
      let reply: String?
      do {
        let bytes = try self.run(Data(message.utf8))
        reply = String(decoding: bytes, as: UTF8.self)
      } catch { reply = nil }
      DispatchQueue.main.async { completion(reply) }
    }
  }
  func backup() async throws -> Data {
    try await withCheckedThrowingContinuation { continuation in
      queue.async { continuation.resume(with: Result { try self.store.backup() }) }
    }
  }
  private struct Envelope: Decodable { let op: String }
  private struct Values: Decodable { let values: [String: String] }
  private struct Write: Decodable {
    let key: String
    let value: String?
  }
  func run(_ data: Data) throws -> Data {
    let decoder = JSONDecoder()
    let encoder = JSONEncoder()
    let op = try decoder.decode(Envelope.self, from: data).op
    switch op {
    case "page":
      let event=try decoder.decode(PageHistory.Event.self,from:data)
      if event.action=="reset" {forms=FormSessions()}
      return try encoder.encode(pages.apply(event))
    case "form":
      return try encoder.encode(forms.apply(decoder.decode(FormSessions.Event.self,from:data)))
    case "prepareRestore", "anniversaries", "previews":
      guard let p = try JSONSerialization.jsonObject(with: data) as? Workflows.Row else {
        throw Workflows.invalid
      }
      if op == "anniversaries" {
        return try JSONSerialization.data(withJSONObject: Workflows.anniversaries(p))
      }
      if op == "previews" { return try encoder.encode(Workflows.previews(p)) }
      staged = nil
      guard let previous = try store.existing() else { throw LocalStore.Failure.notReady }
      let plan = try Workflows.prepare(p, previous: previous)
      staged = plan
      return try JSONSerialization.data(
        withJSONObject: ["token": plan.token, "places": plan.places, "meals": plan.meals]
          as Workflows.Row)
    case "commitRestore", "cancelRestore":
      let token = try decoder.decode(Undo.self, from: data).token
      guard let plan = staged, plan.token == token else { throw Workflows.invalid }
      staged = nil
      if op == "cancelRestore" { return Data("true".utf8) }
      guard try store.existing() == plan.previous else { throw Workflows.invalid }
      try store.replace(plan.replacement)
      history = OrderHistory()
      for key in ["tables", "conditions", "enjoyInvite", "enjoyCity"] {
        session?.removeValue(forKey: key)
      }
      return Data("true".utf8)
    case "commitJournal":
      // Read, compare and persist on the same serial queue. Never send the
      // entire photo history back to the device just to edit a single meal.
      guard let values = try store.existing(),
        var fields = try JSONSerialization.jsonObject(with: data) as? Workflows.Row
      else { throw LocalStore.Failure.notReady }
      fields["rows"] = try JSONSerialization.jsonObject(with: Data((values["meals"] ?? "[]").utf8))
      if let pending = fields["pending"] as? String {
        let orders =
          try JSONSerialization.jsonObject(with: Data((values["pendingMeals"] ?? "[]").utf8))
          as? [Workflows.Row]
        fields["expired"] = !(orders ?? []).contains { $0["id"] as? String == pending }
      }
      let result = try Workflows.edit(fields)
      guard let rows = result["rows"] else {
        return try JSONSerialization.data(withJSONObject: result)
      }
      let raw = String(
        decoding: try JSONSerialization.data(
          withJSONObject: rows, options: [.withoutEscapingSlashes, .sortedKeys]), as: UTF8.self)
      let response = try encoder.encode(["raw": raw])
      try store.set("meals", raw)
      return response
    case "sessionOpen":
      if session == nil { session = try decoder.decode(Values.self, from: data).values }
      return try encoder.encode(session)
    case "sessionWrite":
      let write = try decoder.decode(Write.self, from: data)
      session?[write.key] = write.value
      return Data("true".utf8)
    case "history", "matchShared", "adjustments", "portable", "importBranch", "scanMerge",
      "invitation", "validatePacket", "voteReply",
      "modelIntent", "modelMenu",
      "journalEdit", "journalQuery", "menuBatch", "menuMerge",
      "voteReceive", "voteRank", "voteApply":
      return try Workflows.run(op, data)
    case "mealEstimate": return try MealRequest.run(op, data)
    case "resume": return try encoder.encode(decoder.decode(ResumeOrder.self, from: data).resolve())
    case "policy": return try encoder.encode(decoder.decode(MenuPolicy.self, from: data).evaluate())
    case "load": return try encoder.encode(store.existing())
    case "open":
      return try encoder.encode(store.open(legacy: decoder.decode(Values.self, from: data).values))
    case "write":
      let write = try decoder.decode(Write.self, from: data)
      try store.set(write.key, write.value)
      return Data("true".utf8)
    case "replace":
      try store.replace(decoder.decode(Values.self, from: data).values)
      history = OrderHistory()
      return Data("true".utf8)
    case "order":
      return try encoder.encode(history.edit(decoder.decode(OrderHistory.Edit.self, from: data)))
    case "undo":
      return try encoder.encode(history.undo(token: decoder.decode(Undo.self, from: data).token))
    case "sameTable":
      let pair = try decoder.decode(MealIdentity.Pair.self, from: data)
      return try encoder.encode(pair.order.matches(pair.draft))
    case "recommend":
      return try encoder.encode(decoder.decode(Recommendation.self, from: data).choose())
    case "portion": return try PortionChange.apply(data)
    default: throw MealCore.Failure.invalidInput
    }
  }
}
