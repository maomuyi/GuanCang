import UIKit
import UniformTypeIdentifiers
import XCTest

final class Media: XCTestCase {
  @MainActor func testNativeUploads() async throws {
    let store = Store(base: URL(string: "http://127.0.0.1:18411/api/")!)
    let bundle = Bundle(for: Media.self)
    func data(_ name: String, _ ext: String) throws -> Data {
      try Data(contentsOf: XCTUnwrap(bundle.url(forResource: name, withExtension: ext)))
    }
    let image = UIGraphicsImageRenderer(size: CGSize(width: 10, height: 10)).jpegData(
      withCompressionQuality: 0.9
    ) { ctx in ctx.fill(CGRect(x: 0, y: 0, width: 10, height: 10)) }
    let photo = try await addingMedia(image, .jpeg, to: [])
    let audio = try await addingMedia(data("tone", "m4a"), .mpeg4Audio, to: [])
    let video = try await addingMedia(data("clip", "mp4"), .mpeg4Movie, to: [])
    do {
      _ = try await addingMedia(data("long", "mp4"), .mpeg4Movie, to: [])
      XCTFail("accepted long video")
    } catch let e as Problem { XCTAssertTrue(e.localizedDescription.contains("30")) }
    do {
      _ = try await addingMedia(image, .jpeg, to: photo + photo + photo)
      XCTFail("accepted fourth photo")
    } catch let e as Problem { XCTAssertTrue(e.localizedDescription.contains("三张")) }
    for files in [photo, audio, video, photo + audio + video] {
      let entry = Entry(note: files.count > 1 ? "混合测试" : "", files: files)
      for _ in 0..<2 {
        let ok = await store.send(entry)
        XCTAssertTrue(ok, store.error)
      }
      await store.mine()
      let matches = store.rows.filter { $0.id == entry.id }
      XCTAssertEqual(matches.count, 1)
      XCTAssertEqual(matches.first?.status, "新收")
      let row = try XCTUnwrap(matches.first)
      XCTAssertEqual(row.fileCount, files.count)
      XCTAssertTrue(row.files.isEmpty)
      let fetched = try await store.files(for: row)
      XCTAssertEqual(fetched, files)
      await store.withdraw(entry)
      await store.mine()
      XCTAssertFalse(store.rows.contains { $0.id == entry.id })
    }
  }

  func testProductGates() {
    for state in ["live", "beta"] {
      XCTAssertNotNil(Product(order: 1, state: state, url: "https://example.org").target)
      XCTAssertNil(Product(order: 1, state: state, url: "http://example.org").target)
    }
    for state in ["pending", "building"] {
      XCTAssertNil(Product(order: 1, state: state, url: "https://example.org").target)
    }
  }
  @MainActor func testOfflineRetry() async throws {
    let local = URL(string: "http://127.0.0.1:18411/api/")!
    let failed = Store(base: local.appending(path: "unavailable"))
    let entry = Entry(note: "重试测试")
    failed.archive.saved.insert(entry, at: 0)
    try failed.save()
    let sent = await failed.send(entry)
    XCTAssertFalse(sent)
    let restored = Store(base: local)
    let copy = try XCTUnwrap(restored.archive.saved.first)
    XCTAssertEqual(copy.id, entry.id)
    let ok = await restored.send(copy)
    XCTAssertTrue(ok, restored.error)
    await restored.mine()
    XCTAssertTrue(restored.rows.contains { $0.id == entry.id })
    await restored.withdraw(copy)
    restored.archive.saved.removeAll { $0.id == entry.id }
    try restored.save()
  }

  @MainActor func testLegacyAttachmentsAndReceipts() async throws {
    let dir = URL.temporaryDirectory.appending(path: UUID().uuidString)
    try FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
    defer { try? FileManager.default.removeItem(at: dir) }
    let base = URL(string: "http://127.0.0.1:18411/api/")!
    let file = dir.appending(path: "test.json")
    let owner =
      String(repeating: "a", count: 32)
      + UUID().uuidString.lowercased().replacingOccurrences(of: "-", with: "")
    let url = try XCTUnwrap(Bundle(for: Media.self).url(forResource: "tone", withExtension: "m4a"))
    let media = "data:audio/mp4;base64," + (try Data(contentsOf: url)).base64EncodedString()
    let id = UUID().uuidString.lowercased()
    let legacy: [String: Any] = [
      "owner": owner,
      "drafts": [
        "3-false": [
          "id": id, "kind": "想法", "product": "其他", "email": "", "note": "旧稿", "files": [media],
        ]
      ], "saved": [],
    ]
    try JSONSerialization.data(withJSONObject: legacy).write(to: file)
    let store = Store(base: base, directory: dir)
    XCTAssertEqual(store.archive.owner, owner)
    try store.save()
    let first = try JSONDecoder().decode(Archive.self, from: Data(contentsOf: file))
    let ref = try XCTUnwrap(first.drafts["3-false"]?.attachmentID)
    let blob = dir.appending(path: ref.uuidString + ".media")
    XCTAssertTrue(FileManager.default.fileExists(atPath: blob.path))
    XCTAssertLessThan(try Data(contentsOf: file).count, 1000)
    store.archive.drafts["3-false"]?.note = "继续编辑"
    try store.save()
    let again = try JSONDecoder().decode(Archive.self, from: Data(contentsOf: file))
    XCTAssertEqual(again.drafts["3-false"]?.attachmentID, ref)
    let reopened = Store(base: base, directory: dir)
    let entry = try XCTUnwrap(reopened.archive.drafts.removeValue(forKey: "3-false"))
    XCTAssertEqual(entry.files, [media])
    XCTAssertEqual(entry.note, "继续编辑")
    reopened.archive.saved = [entry]
    try reopened.save()
    let ok = await reopened.send(entry)
    XCTAssertTrue(ok, reopened.error)
    let after = Store(base: base, directory: dir)
    XCTAssertEqual(after.archive.saved.first?.submitted, true)
    await after.withdraw(entry)
    let withdrawn = Store(base: base, directory: dir)
    XCTAssertEqual(withdrawn.archive.saved.first?.submitted, false)
    XCTAssertEqual(withdrawn.archive.saved.first?.files, [media])
    withdrawn.archive.saved = []
    try withdrawn.save()
    XCTAssertFalse(FileManager.default.fileExists(atPath: blob.path))
  }
}
