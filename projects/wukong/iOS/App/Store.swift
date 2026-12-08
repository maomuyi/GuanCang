import AVFoundation
import SwiftUI
import UniformTypeIdentifiers

let names = ["造己", "观市", "朵怡", "其他"]
let lines = ["把今天过得更有数。", "看清市场，也看清自己的仓位。", "下一顿吃什么，给你个主意。"]
let scenes = ["午饭后记下一餐，晚上再看看今天吃得怎么样。", "收盘后，对照市场走势和自己的仓位，看看哪些变化值得留意。", "两个人下班约饭，说说口味，挑一家适合聊天的小店。"]
struct Product: Codable {
  var order: Int, state: String, url = "", description = "", update = "", images: [String] = [],
    cover = ""
  var why: String?
  var version: String?, platform: String?, updated: String?, features: String?, history: String?,
    developer: String?, privacy: String?, icon: String?
  var target: URL? {
    guard ["live", "beta"].contains(state), let u = URL(string: url), u.scheme == "https",
      u.host != nil
    else { return nil }
    return u
  }
}
struct Entry: Codable, Identifiable, Equatable {
  var attachmentID: UUID?
  var created: Double?
  var submitted: Bool?
  var publish: Bool?
  var anonymous: Bool?
  var fileCount: Int?
  var id = UUID().uuidString.lowercased(), kind = "想法", product = "其他", note = "", email = "",
    files: [String] = [], status: String? = nil, reply: String? = nil
}
struct Archive: Codable {
  var owner = (UUID().uuidString + UUID().uuidString).lowercased().replacingOccurrences(
    of: "-", with: "")
  var drafts = [String: Entry](), saved = [Entry]()
}
func bytes(_ s: String) -> Data? { Data(base64Encoded: String(s.split(separator: ",").last ?? "")) }
struct Problem: LocalizedError {
  let errorDescription: String?
  init(_ s: String) { errorDescription = s }
}
final class ProgressDelegate: NSObject, URLSessionTaskDelegate, @unchecked Sendable {
  let update: @Sendable (Double) -> Void
  init(_ update: @escaping @Sendable (Double) -> Void) { self.update = update }
  func urlSession(
    _ session: URLSession, task: URLSessionTask, didSendBodyData: Int64, totalBytesSent: Int64,
    totalBytesExpectedToSend: Int64
  ) {
    if totalBytesExpectedToSend > 0 {
      update(Double(totalBytesSent) / Double(totalBytesExpectedToSend))
    }
  }
}
@MainActor @Observable final class Store {
  nonisolated static let defaultBase: URL = {
    if ProcessInfo.processInfo.environment["WK_TEST"] == "1" {
      return URL(string: "http://127.0.0.1:18411/api/")!
    }
    #if targetEnvironment(simulator)
    if Bundle.main.bundleIdentifier == "local.wukong.Wukong.demo" {
      return URL(string: "http://127.0.0.1:18420/api/")!
    }
    #endif
    if let value = Bundle.main.object(forInfoDictionaryKey: "StudioAPI") as? String,
      let url = URL(string: value), url.scheme == "https", url.host != nil
    {
      return url
    }
    return URL(string: "http://127.0.0.1:8411/api/")!
  }()
  var products = (0..<3).map { Product(order: $0, state: $0 == 2 ? "building" : "pending") }
  var archive = Archive()
  var board = Board()
  var boardRevision = 0
  var rows = [Entry]()
  var ideasSynced = false
  var error = ""
  var busy = false
  var progress = 0.0
  var online = false
  var exposed = Set<Int>()
  let directory: URL
  var file: URL {
    directory.appending(path: base.port == 18411 ? "test.json" : "ideas.json")
  }
  let base: URL
  init(base: URL = Store.defaultBase, directory: URL = .applicationSupportDirectory) {
    self.directory = directory
    self.base = base
    do {
      try FileManager.default.createDirectory(
        at: directory, withIntermediateDirectories: true)
      if FileManager.default.fileExists(atPath: file.path) {
        var disk = try JSONDecoder().decode(Archive.self, from: Data(contentsOf: file))
        func restore(_ entry: Entry) throws -> Entry {
          guard let id = entry.attachmentID else { return entry }
          var copy = entry
          copy.files = try JSONDecoder().decode(
            [String].self, from: Data(contentsOf: attachmentURL(id)))
          attachments[entry.id] = (id, copy.files)
          copy.attachmentID = nil
          return copy
        }
        disk.saved = try disk.saved.map(restore)
        disk.drafts = try disk.drafts.mapValues(restore)
        archive = disk
      } else {
        try save()
      }
    } catch {
      self.error = "无法读取我的反馈"
      locked = true
    }
  }
  var locked = false
  @ObservationIgnored private var attachments = [String: (UUID, [String])]()
  private func attachmentURL(_ id: UUID) -> URL {
    directory.appending(path: id.uuidString + ".media")
  }
  func save() throws {
    guard !locked else { throw Problem("我的反馈不可用") }
    // Publish the new index before retiring any files referenced by the previous one.
    var next = [String: (UUID, [String])]()
    var created = [UUID]()
    func compact(_ entry: Entry) throws -> Entry {
      guard !entry.files.isEmpty else { return entry }
      var copy = entry
      let id: UUID
      if let previous = attachments[entry.id], previous.1 == entry.files {
        id = previous.0
      } else {
        id = UUID()
        try JSONEncoder().encode(entry.files).write(
          to: attachmentURL(id), options: [.atomic, .completeFileProtection])
        created.append(id)
      }
      next[entry.id] = (id, entry.files)
      copy.files = []
      copy.attachmentID = id
      return copy
    }
    do {
      var disk = archive
      disk.saved = try archive.saved.map(compact)
      disk.drafts = try archive.drafts.mapValues(compact)
      try JSONEncoder().encode(disk).write(to: file, options: [.atomic, .completeFileProtection])
    } catch {
      for id in created { try? FileManager.default.removeItem(at: attachmentURL(id)) }
      throw error
    }
    let retained = Set(next.values.map { $0.0 })
    for (id, _) in attachments.values where !retained.contains(id) {
      try? FileManager.default.removeItem(at: attachmentURL(id))
    }
    attachments = next
  }
  func call(_ path: String, _ body: [String: Any]? = nil) async throws -> Data {
    var r = URLRequest(
      url: base.appending(path: path), cachePolicy: .reloadIgnoringLocalCacheData,
      timeoutInterval: 30)
    let pair: (Data, URLResponse)
    if let body {
      r.httpMethod = "POST"
      r.setValue("application/json", forHTTPHeaderField: "Content-Type")
      var origin = URLComponents(url: base, resolvingAgainstBaseURL: false)
      origin?.path = ""
      r.setValue(origin?.string, forHTTPHeaderField: "Origin")
      let data = try JSONSerialization.data(withJSONObject: body)
      pair = try await URLSession.shared.upload(
        for: r, from: data,
        delegate: ProgressDelegate { v in
          if path == "send" { Task { @MainActor in self.progress = v } }
        })
    } else {
      pair = try await URLSession.shared.data(for: r)
    }
    guard (pair.1 as? HTTPURLResponse)?.statusCode == 200 else { throw Problem("操作失败，请检查内容后重试") }
    return pair.0
  }
  func event(_ kind: String, _ key: String = UUID().uuidString.lowercased()) {
    Task { _ = try? await call("event", ["kind": kind, "key": key]) }
  }
  func load() async {
    do {
      let list = try JSONDecoder().decode([Product].self, from: try await call("products"))
      guard list.count == 3 else { throw Problem("产品配置异常") }
      products = list
      online = true
      await syncBoard()
    } catch { online = false }
  }
  private var revision = 0
  private func receipt(_ id: String, _ submitted: Bool) {
    guard let i = archive.saved.firstIndex(where: { $0.id == id }) else { return }
    archive.saved[i].submitted = submitted
    do { try save() } catch { self.error = "后台已更新，本机状态保存失败" }
  }
  func mine(silent: Bool = false) async {
    revision += 1
    let current = revision
    do {
      let incoming = try JSONDecoder().decode(
        [Entry].self, from: try await call("mine", ["owner": archive.owner, "summary": true, "includePublic": true]))
      guard current == revision else { return }
      ideasSynced = true
      rows = incoming
      let ids = Set(rows.filter { $0.kind != "公开反馈" }.map { $0.id })
      var changed = false
      for i in archive.saved.indices {
        let value = ids.contains(archive.saved[i].id)
        if archive.saved[i].submitted != value {
          archive.saved[i].submitted = value
          changed = true
        }
      }
      if changed { try save() }
    } catch { if current == revision { ideasSynced = false; if !silent { self.error = "无法读取反馈，请重试" } } }
  }
  func files(for entry: Entry) async throws -> [String] {
    if !entry.files.isEmpty || (entry.fileCount ?? 0) == 0 { return entry.files }
    return try JSONDecoder().decode(
      [String].self, from: try await call(entry.kind == "公开反馈" ? "comments/images" : "files", ["owner": archive.owner, "id": entry.id]))
  }
  func withdraw(_ x: Entry) async {
    do {
      _ = try await call(x.kind == "公开反馈" ? "comments/delete" : "withdraw", ["owner": archive.owner, "id": x.id])
      revision += 1
      if x.kind != "公开反馈" { receipt(x.id, false) }
      rows.removeAll { $0.id == x.id && $0.kind == x.kind }
    } catch { self.error = "撤回失败，请重试" }
  }
  func send(_ x: Entry) async -> Bool {
    guard !busy else { return false }
    busy = true
    progress = 0
    defer { busy = false }
    if x.kind == "想法" { event("start", x.id) }
    do {
      let data = try await call(
        "send",
        [
          "owner": archive.owner, "id": x.id, "kind": x.kind, "product": x.product, "note": x.note,
          "email": x.email, "files": x.files,
        ])
      guard (try JSONSerialization.jsonObject(with: data) as? [String: Bool])?["ok"] == true else {
        throw Problem("未收到确认")
      }
      revision += 1
      receipt(x.id, true)
      if !rows.contains(where: { $0.id == x.id && $0.kind == x.kind }) { rows.insert(x, at: 0) }
      return true
    } catch {
      self.error = "未确认收到，请从我的反馈重试"
      return false
    }
  }
}

func addingMedia(_ input: Data, _ type: UTType, to existing: [String]) async throws -> [String] {
  guard !input.isEmpty else { throw Problem("附件为空") }
  if !type.conforms(to: .image) && input.count > 24 * 1024 * 1024 { throw Problem("单个附件最多 24 MB") }
  var data = input
  var mime = "image/jpeg"
  if type.conforms(to: .image) {
    guard let jpeg = UIImage(data: data)?.jpegData(compressionQuality: 0.88) else {
      throw Problem("图片无法读取")
    }
    data = jpeg
    if existing.filter({ $0.hasPrefix("data:image") }).count >= 3 { throw Problem("最多三张图片") }
  } else {
    let u = URL.temporaryDirectory.appending(
      path: UUID().uuidString + "." + (type.preferredFilenameExtension ?? "mp4"))
    try data.write(to: u)
    defer { try? FileManager.default.removeItem(at: u) }
    let asset = AVURLAsset(url: u)
    let video = try await !asset.loadTracks(withMediaType: .video).isEmpty
    let seconds = try await asset.load(.duration).seconds
    guard seconds > 0, seconds <= (video ? 30 : 120.5) else {
      throw Problem("视频最多 30 秒，语音最多 2 分钟")
    }
    mime =
      video
      ? (type == .quickTimeMovie ? "video/quicktime" : "video/mp4")
      : (type == .wav ? "audio/wav" : type.preferredMIMEType ?? "audio/mp4")
    guard
      ["video/quicktime", "video/mp4", "audio/mp4", "audio/x-m4a", "audio/mpeg", "audio/wav"]
        .contains(mime)
    else { throw Problem("请换用 M4A、MP3、WAV 或 MP4") }
  }
  let kind = mime.split(separator: "/")[0]
  var files = existing
  if kind != "image" { files.removeAll { $0.hasPrefix("data:" + kind + "/") } }
  let value = "data:" + mime + ";base64," + data.base64EncodedString()
  guard data.count <= 24 * 1024 * 1024,
    files.reduce(value.count, { $0 + $1.count }) < 40 * 1024 * 1024 - 100000
  else { throw Problem("附件太大，请压缩后重试") }
  return files + [value]
}
