import XCTest

@testable import MealCore

final class RecoveryTests: XCTestCase {
  typealias Row = Workflows.Row
  let empty: Row = [
    "meals": NSNull(), "taste": NSNull(), "favorites": [], "lastArea": "新加坡", "catalog": NSNull(),
  ]
  func input(_ data: Row) throws -> Row {
    [
      "raw": String(decoding: try JSONSerialization.data(withJSONObject: data), as: UTF8.self),
      "units": ["SGD"], "tastes": ["清淡"],
    ]
  }
  func testCommitRequiresCurrentPreviewAndSurvivesRestart() throws {
    let dir = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
    defer { try? FileManager.default.removeItem(at: dir) }
    let file = dir.appendingPathComponent("store")
    let runtime = NativeRuntime(file: file)
    @discardableResult func call(_ op: String, _ args: Row) throws -> Any {
      var p = args
      p["op"] = op
      return try JSONSerialization.jsonObject(
        with: runtime.run(JSONSerialization.data(withJSONObject: p)), options: .fragmentsAllowed)
    }
    try call("open", ["values": ["menuSource": "en", "other": "keep"]])
    try call("sessionOpen", ["values": ["tables": "old", "phoneDay": "keep"]])
    func preview() throws -> Row { try XCTUnwrap(call("prepareRestore", input(empty)) as? Row) }
    let cancelled = try preview()
    try call("cancelRestore", cancelled)
    XCTAssertThrowsError(try call("commitRestore", cancelled))
    let stale = try preview()
    try call("write", ["key": "meals", "value": "[]"])
    XCTAssertThrowsError(try call("commitRestore", stale))
    XCTAssertEqual(try LocalStore(file: file).existing()?["meals"], "[]")
    let valid = try preview()
    try call("commitRestore", valid)
    XCTAssertThrowsError(try call("commitRestore", valid))
    XCTAssertEqual(
      try LocalStore(file: file).existing(),
      ["lastArea": "新加坡", "favorites": "[]", "other": "keep"])
    XCTAssertEqual(try call("sessionOpen", [:]) as? [String: String], ["phoneDay": "keep"])
  }
  func testRejectInvalidReferencesAndDates() throws {
    var data = empty
    var meal: Row = [
      "s": 0, "n": 2, "table": [0], "date": "2024-02", "paid": "12.50",
      "snapshot": ["0": ["饭", "Rice", NSNull()] as [Any]],
    ]
    func prepare() throws -> Workflows.Restore {
      data["meals"] = [meal]
      return try Workflows.prepare(input(data), previous: [:])
    }
    XCTAssertEqual(try prepare().meals, 1)
    for (key, value) in [
      ("date", "2025-02-29" as Any), ("table", [8]), ("liked", [1]), ("counts", ["0": 100]),
      ("image", "https://example.org"), ("n", true),
    ] {
      let old = meal[key]
      meal[key] = value
      XCTAssertThrowsError(try prepare(), key)
      meal[key] = old
    }
  }
  func testAnniversaryBoundaries() throws {
    let result = try Workflows.anniversaries([
      "today": "2028-02-29", "dates": ["2024-02-29", "2028-02-29", "2026-03-01", "2026-03"],
    ])
    XCTAssertEqual(result["2024-02-29"] as? Int, 0)
    XCTAssertEqual(result["2028-02-29"] as? Int, 1461)
    XCTAssertEqual(result["2026-03-01"] as? Int, 1)
    XCTAssertNil(result["2026-03"])
  }
  func testPreviewPreservesFirstOrder() throws {
    func option(_ ids: [Int], _ cost: Double = 20, _ eligible: Bool = true) -> Row {
      ["ids": ids, "cost": cost, "eligible": eligible]
    }
    let options = [
      option([1, 2]), option([2, 1]), option([3]), option([1, 4], 21), option([1, 5], 19, false),
      option([1, 6]),
    ]
    XCTAssertEqual(
      try Workflows.previews(["fixed": [1], "limit": 20, "options": options]), [0, 5])
  }
  func testComparisonRequiresActualSavingsAndPortionChange() throws {
    let options: [Row] = [
      ["k": 1, "ids": [1], "eligible": true, "cost": 8, "priced": false],
      ["k": 1, "ids": [2], "eligible": true, "cost": 20, "priced": true],
      ["k": 1, "ids": [3], "eligible": true, "cost": 12, "priced": true],
      ["k": 3, "ids": [2, 3], "eligible": true],
      ["k": 6, "ids": [2, 3, 4], "eligible": true],
    ]
    XCTAssertEqual(
      try Workflows.previews([
        "fixed": [Int](), "currentCount": 2, "currentCost": 20, "options": options,
      ]), [2, 4])
  }
}
