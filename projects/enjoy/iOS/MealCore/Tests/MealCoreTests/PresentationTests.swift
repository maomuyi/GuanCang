import XCTest

@testable import MealCore

final class PresentationTests: XCTestCase {
  func testBackForwardAndBranch() throws {
    var pages = PageHistory()
    @discardableResult func go(
      _ action: String, _ view: String? = nil, _ id: Int? = nil, _ y: Double? = nil
    ) throws -> PageHistory.Result {
      try pages.apply(.init(action: action, view: view, id: id, y: y))
    }
    XCTAssertFalse(try go("back").changed)
    try go("visit", "shop", 4, 312)
    try go("visit", "shop", 6)
    XCTAssertEqual(try go("back", nil, nil, 144).page.y, 312)
    XCTAssertEqual(try go("forward").page, .init(view: "shop", id: 6, y: 144))
    try go("back")
    XCTAssertFalse(try go("visit", "stars", -1).forward)
    XCTAssertFalse(try go("reset").back)
    XCTAssertThrowsError(try go("visit", "external"))
  }
  func testDraftLifetimeAndRevert() throws {
    var forms = FormSessions()
    func send(_ action: String, _ id: String, _ value: String? = nil, _ path: [String]? = nil)
      throws -> Bool
    {
      try forms.apply(.init(action: action, id: id, values: value, path: path, manual: false))
    }
    XCTAssertFalse(try send("begin", "parent", "original"))
    XCTAssertTrue(try send("sync", "parent", "edited"))
    XCTAssertTrue(try send("mark", "child", nil, ["parent", "child"]))
    XCTAssertTrue(try send("sync", "parent", "edited", ["parent"]))
    XCTAssertFalse(try send("sync", "child"))
    XCTAssertFalse(try send("sync", "parent", "original"))
  }
  func testOutOfOrderFields() {
    var fields = FieldValues()
    fields.edit("name", value: "新值", revision: 4)
    XCTAssertEqual(fields.resolve("name", remote: "旧值", revision: 3), "新值")
    XCTAssertEqual(fields.resolve("name", remote: "确认", revision: 4), "确认")
    fields.edit("date", value: "draft", revision: 6)
    fields.retain([])
    XCTAssertEqual(fields.resolve("date", remote: "reset", revision: 5), "reset")
  }
}
