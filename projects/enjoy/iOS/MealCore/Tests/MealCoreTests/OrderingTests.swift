import XCTest

@testable import MealCore

final class OrderingTests: XCTestCase {
  let original = OrderState(table: [8, 9], locks: [9], offer: true, counts: ["9": 2])
  func testTransitions() throws {
    let more = try original.applying(.init(kind: "quantity", id: 8, delta: 1))
    XCTAssertEqual(more.counts["8"], 2)
    XCTAssertEqual(more.locks, [9, 8])
    XCTAssertTrue(more.offer)
    XCTAssertEqual(try more.applying(.init(kind: "quantity", id: 8, delta: 98)), more)
    let swapped = try more.applying(.init(kind: "replace", id: 10, old: 8))
    XCTAssertEqual(swapped.table, [10, 9])
    XCTAssertNil(swapped.counts["8"])
    XCTAssertFalse(swapped.offer)
    let dropped = try swapped.applying(.init(kind: "drop", id: 9))
    XCTAssertEqual(dropped.locks, [10])
    XCTAssertTrue(dropped.counts.isEmpty)
  }
  func testUndoIsBoundedAndRejectsStaleTokens() throws {
    var history = OrderHistory()
    var state = original
    var tokens = [String]()
    for i in 0..<32 {
      let edit = try history.edit(
        .init(state: state, action: .init(kind: "quantity", id: 8, delta: 1), previous: tokens.last)
      )
      XCTAssertEqual(edit.depth, min(i + 1, 30))
      tokens.append(try XCTUnwrap(edit.token))
      state = edit.state
    }
    XCTAssertThrowsError(try history.undo(token: tokens[0]))
    for token in tokens.suffix(30).reversed() { state = try history.undo(token: token) }
    XCTAssertEqual(state.counts["8"], 3)
    XCTAssertThrowsError(try history.undo(token: tokens[1]))
  }
  func testSameTableIgnoresOrderButChecksQuantity() {
    let original = MealIdentity(n: 2, table: [3, 4], counts: ["3": 2])
    XCTAssertTrue(original.matches(.init(n: 2, table: [4, 3], counts: ["3": 2, "4": 1])))
    XCTAssertFalse(original.matches(.init(n: 2, table: [3, 4], counts: [:])))
  }
  func testResumePreservesLocksButHonoursExclusions() {
    let result = ResumeOrder(
      prior: original,
      items: [
        .init(id: 8, allowed: false, available: true, price: 3),
        .init(id: 9, allowed: true, available: false, price: 5),
      ], conditionsChanged: false, menuAdded: false, pricesChanged: false, partyChanged: false,
      budget: 20
    ).resolve()
    XCTAssertFalse(result.replan)
    XCTAssertEqual(result.state.table, [9])
    XCTAssertEqual(result.state.locks, [9])
    let changed = ResumeOrder(
      prior: original,
      items: [
        .init(id: 8, allowed: true, available: true, price: 12),
        .init(id: 9, allowed: true, available: true, price: 5),
      ], conditionsChanged: false, menuAdded: false, pricesChanged: true, partyChanged: false,
      budget: 20
    ).resolve()
    XCTAssertTrue(changed.replan)
    XCTAssertFalse(changed.state.offer)
  }
  func testSizeRoundTrip() throws {
    let input =
      #"{"current":"大","target":"小","price":12,"previous":{"price":30,"priceNote":"核价","serves":2},"notes":{"小":{"price":9,"priceNote":"旧价","serves":1}}}"#
    let result = try XCTUnwrap(
      JSONSerialization.jsonObject(with: PortionChange.apply(Data(input.utf8))) as? [String: Any])
    XCTAssertEqual(result["portion"] as? String, "小")
    XCTAssertEqual(result["price"] as? Int, 9)
    let notes = try XCTUnwrap(result["sizeNotes"] as? [String: [String: Any]])
    XCTAssertEqual(notes["大"]?["priceNote"] as? String, "核价")
  }
  func testPolicy() {
    let rules = MenuPolicy(
      items: [
        .init(id: 8, traits: "油炸 荤", period: "晚市", until: "2026-12-10", blocked: false),
        .init(id: 9, traits: "油炸", period: "午市", until: "2026-12-08", blocked: false),
        .init(id: 10, traits: "蔬菜", period: "", until: "", blocked: true),
      ],
      visits: [
        .init(date: "2026-12-02", table: [8], ratings: ["8": "还想吃"], liked: [8]),
        .init(date: "2026-01-01", table: [8], ratings: ["8": "不会再点"], liked: []),
      ], likes: ["尝鲜"], tastes: ["油炸", "尝鲜"], avoid: "素食", dislike: "油炸", day: "2026-12-09", hour: 1
    ).evaluate()
    XCTAssertEqual(rules["8"]?.allowed, false)
    XCTAssertEqual(rules["8"]?.available, true)
    XCTAssertEqual(rules["8"]?.score, 0)
    XCTAssertEqual(rules["9"]?.available, false)
    XCTAssertEqual(rules["9"]?.score, -3)
    XCTAssertEqual(rules["10"]?.allowed, false)
  }
  func testNativeRecommendationWithoutBrowser() throws {
    let dishes = [(8, "主菜", 15.0), (9, "蔬菜", 6.0), (10, "主食", 3.0), (11, "主菜", 1.0)].map {
      Recommendation.Item(
        id: $0.0, group: $0.1, traits: "", price: $0.2, servings: 1, quantity: 1, fit: 0,
        repeatScore: 0, taste: "", eligible: $0.0 != 11)
    }
    let request = Recommendation(
      style: 0, people: 2, store: 4, main: nil, budget: 10, goal: "", focus: "", items: dishes,
      fixed: [8], old: [], liked: [], anchor: [], reference: [], tastes: [], sample: false)
    XCTAssertEqual(try request.choose(), [8, 10])
  }
}

final class LocalStoreTests: XCTestCase {
  private var folder: URL!
  override func setUp() {
    folder = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
  }
  override func tearDown() { try? FileManager.default.removeItem(at: folder) }
  var file: URL { folder.appendingPathComponent("records.plist") }
  func testMigrationRestartRestoreAndWipe() throws {
    let seed = [
      "catalog": "{\"places\":[],\"dishes\":[]}", "meals": String(repeating: "照片", count: 200000),
      "favorites": "[1]", "unknown": "保留",
    ]
    let first = LocalStore(file: file)
    XCTAssertEqual(try first.open(legacy: seed), seed)
    try first.set("favorites", "[2]")
    let next = LocalStore(file: file)
    XCTAssertEqual(try next.open(legacy: seed)["favorites"], "[2]")
    try next.replace(seed)
    XCTAssertEqual(try LocalStore(file: file).existing(), seed)
    try next.replace([:])
    XCTAssertEqual(try LocalStore(file: file).open(legacy: seed), [:])
  }
  func testPortableBackupPreservesTypesAndExcludesSessionSettings() throws {
    let store = LocalStore(file: file)
    _ = try store.open(legacy: [
      "catalog": "{\"places\":[],\"dishes\":[]}", "meals": "[]", "lastArea": "街区\"一",
      "menuSource": "en", "other": "private",
    ])
    let backup = try XCTUnwrap(JSONSerialization.jsonObject(with: store.backup()) as? [String: Any])
    XCTAssertEqual(backup.count, 8)
    XCTAssertNotNil(backup["catalog"] as? [String: Any])
    XCTAssertEqual(backup["lastArea"] as? String, "街区\"一")
    XCTAssertTrue(backup["favorites"] is NSNull)
    XCTAssertNil(backup["menuSource"])
    XCTAssertNil(backup["other"])
  }
  func testCorruptFileNeverOverwritten() throws {
    try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
    let bytes = Data("damaged".utf8)
    try bytes.write(to: file)
    XCTAssertThrowsError(try LocalStore(file: file).open(legacy: [:]))
    XCTAssertEqual(try Data(contentsOf: file), bytes)
  }
  func testFailedWriteDoesNotPublishNewState() throws {
    let store = LocalStore(file: file)
    _ = try store.open(legacy: ["meals": "old"])
    let preserved = folder.appendingPathComponent("previous")
    try FileManager.default.moveItem(at: file, to: preserved)
    try FileManager.default.createDirectory(at: file, withIntermediateDirectories: false)
    XCTAssertThrowsError(try store.set("meals", "new"))
    XCTAssertEqual(try store.existing()?["meals"], "old")
    XCTAssertEqual(try LocalStore(file: preserved).existing()?["meals"], "old")
  }
  func testSessionSurvivesReloadOnly() throws {
    let runtime = NativeRuntime(file: file)
    let load = Data(#"{"op":"sessionOpen","values":{}}"#.utf8)
    _ = try runtime.run(load)
    _ = try runtime.run(Data(#"{"op":"sessionWrite","key":"tables","value":"draft"}"#.utf8))
    XCTAssertEqual(
      try JSONDecoder().decode([String: String].self, from: runtime.run(load)), ["tables": "draft"])
    XCTAssertEqual(
      try JSONDecoder().decode([String: String].self, from: NativeRuntime(file: file).run(load)),
      [:])
  }
}
