import XCTest

@testable import MealCore

final class WorkflowTests: XCTestCase {
  typealias R = Workflows.Row
  func testJournalTransaction() throws {
    let dir = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
    defer { try? FileManager.default.removeItem(at: dir) }
    let file = dir.appendingPathComponent("records")
    let runtime = NativeRuntime(file: file)
    func run(_ op: String, _ args: R) throws -> R {
      var p = args
      p["op"] = op
      return try XCTUnwrap(
        JSONSerialization.jsonObject(with: runtime.run(JSONSerialization.data(withJSONObject: p)))
          as? R)
    }
    _ = try run("open", ["values": [String: String]()])
    let item: R = ["id": "a", "image": "photo", "liked": [1]]
    XCTAssertEqual(
      try run("commitJournal", ["item": item, "pending": "expired"])["conflict"] as? Bool, true)
    _ = try run("commitJournal", ["item": item])
    XCTAssertEqual(try run("commitJournal", ["original": ["id": "a"]])["conflict"] as? Bool, true)
    XCTAssertTrue(try XCTUnwrap(LocalStore(file: file).existing()?["meals"]).contains("photo"))
    XCTAssertEqual(try run("commitJournal", ["original": item])["raw"] as? String, "[]")
    _ = try run("commitJournal", ["item": item, "position": 3])
  }
  func testJournalScope() throws {
    let rows: [R] = [
      ["s": 2, "date": "2026-01-03", "city": "A"],
      ["s": 1, "date": "2026-01-04", "city": "A", "again": true],
    ]
    let result = try Workflows.query(["rows": rows, "again": true, "period": "2026"])
    XCTAssertEqual(result["scope"] as? [Int], [0, 1])
    XCTAssertEqual(result["visible"] as? [Int], [1])
  }
  func testVoteValidationAndVeto() throws {
    let room = try Workflows.invitation([
      "s": 1, "shop": "A", "unit": "SGD", "dishes": [["id": 1], ["id": 2]],
    ])
    let invite = try XCTUnwrap(room["value"] as? R)
    let first = try Workflows.reply(["invite": invite, "fields": ["alias": "A", "vote1": "yes"]])
    let second = try Workflows.reply([
      "invite": invite, "fields": ["alias": "B", "vote1": "no", "vote2": "yes"],
    ])
    let one = try Workflows.receive(["room": room, "packet": first])
    let two = try Workflows.receive(["room": one, "packet": second])
    let rank = try Workflows.rank(["votes": two["votes"]!, "candidates": [1, 2]])
    XCTAssertEqual(rank["ids"] as? [Int], [2])
    XCTAssertEqual((rank["missing"] as? [R])?.first?["alias"] as? String, "A")
    var bad = first
    bad["no"] = [1]
    XCTAssertThrowsError(try Workflows.receive(["room": one, "packet": bad]))
    bad["token"] = "other"
    bad["no"] = [2]
    XCTAssertThrowsError(try Workflows.receive(["room": one, "packet": bad]))
  }
  func testBatchRightsAndDuplicates() throws {
    var shop: R = [
      "name": "A", "city": "B", "address": "C", "source": "D", "owner": "E", "evidence": "F",
      "currency": "SGD", "checked": "2026-02-28", "rights": "个人自用",
      "dishes": [["raw": "Rice", "group": "主食"]],
    ]
    func batch() throws -> [R] { try Workflows.batch(["units": ["SGD"], "rows": [shop]]) }
    let rows = try batch()
    let result = try Workflows.merge(["places": [R](), "dishes": [R](), "batch": rows + rows])
    XCTAssertEqual(result["added"] as? Int, 1)
    shop["checked"] = "2026-02-30"
    XCTAssertThrowsError(try batch())
    shop["checked"] = "2026-02-28"
    shop["dishes"] = [
      ["raw": "Rice", "group": "主食", "photo": "data:image/png;base64,AA==", "photoCredit": "A"]
    ]
    XCTAssertThrowsError(try batch())
  }
  func testScanKeepsLayersAndPrices() throws {
    let row: R = [
      "store": 4, "raw": "Rice", "price": NSNull(), "translations": ["en": "Rice"],
      "generatedImage": "old",
    ]
    var next = row
    next["translations"] = ["zh": "米饭"]
    next["generatedImage"] = ""
    var priced = next
    priced["price"] = 0
    let result = try Workflows.scan(["store": 4, "dishes": [row], "entries": [next, priced]])
    XCTAssertEqual(result.count, 2)
    XCTAssertEqual(result[0]["generatedImage"] as? String, "old")
    XCTAssertEqual((result[0]["translations"] as? R)?.count, 2)
  }
  func testModelBoundary() throws {
    let r = try Workflows.intent([
      "request": "3人 总预算 S$90", "ids": [2],
      "result": ["people": 6, "amount": 999, "favorIds": [2, 999]] as R,
    ])
    XCTAssertEqual(r["cap"] as? Double, 30)
    XCTAssertEqual(r["favor"] as? [Int], [2])
    XCTAssertThrowsError(
      try Workflows.modelBody(["task": "unknown", "data": R(), "photos": [String]()]))
    let body = try Workflows.modelBody([
      "task": "menu", "data": ["ocr": "Rice"], "photos": ["data:image/jpeg;base64,AA=="],
    ])
    XCTAssertEqual(
      (try JSONSerialization.jsonObject(with: body) as? R)?["max_tokens"] as? Int, 6500)
  }
}

extension WorkflowTests {
  func testPortablePrivacyAndVariants() throws {
    let branch = ["name": "A", "currency": "SGD", "address": "B", "private": "secret"]
    let dish: R = [
      "raw": "Rice", "group": "主食", "price": 3, "photo": "private", "portion": "small",
    ]
    let result = try Workflows.portable(["place": branch, "rows": [dish], "units": ["SGD"]])
    let bytes = try JSONSerialization.data(withJSONObject: result)
    XCTAssertFalse(String(decoding: bytes, as: UTF8.self).contains("private"))
    let imported = try Workflows.importBranch([
      "places": [branch], "branch": branch,
      "variants": [["store": 4, "raw": "Rice", "portion": "small"] as R], "selected": [dish],
    ])
    XCTAssertEqual((imported["additions"] as? [R])?.count, 0)
  }
  func testHistoryAndAmbiguousMatches() throws {
    let rows: [R] = [
      ["date": "2025", "table": [1], "liked": [1]],
      ["date": "2026", "table": [1], "ratings": ["1": "不会再点"]],
    ]
    let result = try Workflows.history(["rows": rows])
    XCTAssertEqual((result["ratings"] as? [String: String])?["1"], "不会再点")
    let menu: [R] = [["raw": "Rice", "id": 1], ["raw": "Rice", "id": 2]]
    let match = try Workflows.matchShared([
      "menu": menu, "dishes": [["raw": "Rice", "qty": 1] as R],
    ])
    XCTAssertEqual(match["ids"] as? [Int], [])
  }
}
