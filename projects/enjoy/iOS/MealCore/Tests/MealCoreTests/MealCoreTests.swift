import XCTest

@testable import MealCore

final class MealCoreTests: XCTestCase {
  private func dish(
    _ name: String = "饭", _ price: Decimal? = 10, _ qty: Int = 1, _ serves: Decimal? = 1,
    _ group: String = "主食", _ traits: String = ""
  ) -> MealCore.Dish {
    .init(name: name, price: price, quantity: qty, servings: serves, group: group, traits: traits)
  }
  private func bill(_ dishes: [MealCore.Dish], people: Int = 2, compound: Bool = false) throws
    -> MealCore.Estimate
  {
    try MealCore.estimate(
      .init(people: people, currency: "SGD", budget: 12, dishes: dishes),
      .init(tax: 9, service: 10, rate: 5, compound: compound, unit: "CNY"))
  }
  func testCompoundAndQuantity() throws {
    let items = [dish("饭", 10, 3)]
    XCTAssertEqual(try bill(items).payment, "预计 S$35.7 · 人均 S$17.85 · 约 CNY 178.50")
    let result = try bill(items, compound: true)
    XCTAssertEqual(result.total, Decimal(string: "35.97"))
    XCTAssertEqual(result.perPerson, Decimal(string: "17.99"))
    XCTAssertEqual(result.converted, Decimal(string: "179.85"))
    XCTAssertTrue(result.notes.contains { $0.contains("超预算") })
    XCTAssertTrue(result.notes.contains { $0.contains("3 人份") })
  }
  func testUnknownIsNotFree() throws {
    let unknown = dish("鱼", nil)
    XCTAssertNil(try bill([unknown]).total)
    XCTAssertEqual(try bill([unknown]).summary, "2 人 · 1 道 · 总价待核")
    let partial = try bill([dish("水", 0), unknown])
    XCTAssertEqual(partial.total, 0)
    XCTAssertTrue(partial.payment.hasPrefix("仅计已知菜品"))
    XCTAssertTrue(partial.notes.contains("未计价：鱼。"))
    XCTAssertEqual(try bill([]).subtotal, 0)
  }
  func testAssessment() throws {
    let result = try bill([dish("甲", 2, 2, 2, "主食", "香辣"), dish("乙", 3, 1, nil, "主食", "香辣")])
    for note in ["偏多", "多道香辣", "多道主食", "未标份量", "蔬菜"] {
      XCTAssertTrue(result.notes.contains { $0.contains(note) })
    }
    XCTAssertTrue(try bill([dish()]).notes.contains { $0.contains("少于用餐人数") })
    XCTAssertThrowsError(try bill([dish()], people: 0))
  }
  func testReadingOrder() {
    let blocks: [MealCore.Block] = [
      .init(text: "Rice", x: 0, y: 0.2, height: 0.04),
      .init(text: "12", x: 0.8, y: 0.81, height: 0.04),
      .init(text: "Chicken", x: 0, y: 0.8, height: 0.04),
    ]
    XCTAssertEqual(MealCore.lines(blocks), "Chicken 12\nRice")
    XCTAssertEqual(MealCore.lines([]), "")
  }
  func testReadingConfidenceFollowsTheLeastCertainBlock() {
    let readings = MealCore.readings([
      .init(text: "Tea", x: 0, y: 0.3, height: 0.04, confidence: 0.95),
      .init(text: "$19", x: 0.8, y: 0.81, height: 0.04, confidence: 0.45),
      .init(text: "Rice", x: 0, y: 0.8, height: 0.04, confidence: 0.99),
      .init(text: "$4", x: 0.8, y: 0.29, height: 0.04),
      .init(text: "Soup $12", x: 0, y: 0.1, height: 0.04, confidence: 0.97),
    ])
    XCTAssertEqual(readings.map(\.text), ["Rice $19", "Tea $4", "Soup $12"])
    XCTAssertEqual(readings.map(\.confidence), [0.45, nil, 0.97])
  }
  func testMenuRowKeepsBothNameAndPriceInPhoto() throws {
    let rows = MealCore.readings([
      .init(text: "Tea", x: 0.1, y: 0.1, height: 0.18),
      .init(text: "$5", x: 0.9, y: 0.81, height: 0.06),
      .init(text: "Soup", x: 0.1, y: 0.80, height: 0.04)
    ])
    XCTAssertEqual(rows.map(\.text), ["Soup $5", "Tea"])
    let area = try XCTUnwrap(rows.first?.imageBand)
    XCTAssertEqual(area.lowerBound, 0.16, accuracy: 0.0001)
    XCTAssertEqual(area.upperBound, 0.22, accuracy: 0.0001)
    XCTAssertEqual(try XCTUnwrap(rows.last?.imageBand).upperBound, 0.99, accuracy: 0.0001)
  }
  func testOutOfBoundsObservationsCannotInventAPosition() throws {
    let rows = MealCore.readings([
      .init(text: "Title", x: 0.1, y: 0.995, height: 0.04),
      .init(text: "Bad", x: 0.1, y: 0.64, height: 0),
      .init(text: "Price", x: 0.7, y: 0.01, height: 0.04)
    ])
    XCTAssertEqual(rows[0].imageBand?.lowerBound, 0)
    XCTAssertNil(rows[1].imageBand)
    XCTAssertEqual(rows[2].imageBand?.upperBound, 1)
  }
  func testMenuFrameCoversEveryColumnAndRejectsIncompleteWidths() throws {
    let rows = MealCore.readings([
      .init(text: "Tea", x: 0.09, y: 0.69, height: 0.04, width: 0.23),
      .init(text: "$4", x: 0.82, y: 0.70, height: 0.025, width: 0.12),
      .init(text: "Soup", x: 0.09, y: 0.23, height: 0.06),
      .init(text: "Test", x: -0.2, y: 0.08, height: 0.03, width: 0.24),
    ])
    XCTAssertEqual(rows.count, 3)
    let span = try XCTUnwrap(rows.first?.imageSpan)
    XCTAssertEqual(span.lowerBound, 0.09, accuracy: 0.0001)
    XCTAssertEqual(span.upperBound, 0.94, accuracy: 0.0001)
    XCTAssertNil(rows[1].imageSpan)
    XCTAssertNil(rows[2].imageSpan)
  }
  func testTranslatedNameStopsBeforeSeparateCurrencyAndAmount() throws {
    let rows = MealCore.readings([
      .init(text: "Chicken", x: 0.10, y: 0.90, height: 0.04, width: 0.17),
      .init(text: "Rice", x: 0.30, y: 0.90, height: 0.04, width: 0.10),
      .init(text: "15.50", x: 0.79, y: 0.90, height: 0.04, width: 0.15),
      .init(text: "S$", x: 0.71, y: 0.90, height: 0.04, width: 0.07),
      .init(text: "Tea", x: 0.08, y: 0.63, height: 0.04, width: 0.16),
      .init(text: "$5.80", x: 0.45, y: 0.63, height: 0.04, width: 0.19),
      .init(text: "Cake 2 pcs", x: 0.09, y: 0.40, height: 0.04, width: 0.20),
      .init(text: "Juice", x: 0.10, y: 0.22, height: 0.04, width: 0.40),
      .init(text: "$8", x: 0.38, y: 0.22, height: 0.04, width: 0.12),
    ])
    XCTAssertEqual(rows.map(\.priceStart), [0.71, 0.45, nil, nil])
    XCTAssertEqual(rows.first?.text, "Chicken Rice S$ 15.50")
  }

  func testExactPriceMatching() throws {
    let dishes: [MealCore.Candidate] = [
      .init(id: 1, names: ["Chicken Rice", "鸡饭"], multipleSizes: false),
      .init(id: 2, names: ["Tea", "茶"], multipleSizes: true),
      .init(id: 3, names: ["茶"], multipleSizes: false),
    ]
    XCTAssertEqual(
      try MealCore.match("ＣＨＩＣＫＥＮ-Rice S$12.50++\n茶 1\nTea 2\nRice 10", dishes),
      [.init(id: 1, price: 12.5)])
    XCTAssertEqual(try MealCore.match("鸡饭 12\nChicken Rice SGD 13", dishes), [])
    XCTAssertEqual(try MealCore.match("鸡饭 0", dishes), [.init(id: 1, price: 0)])
  }
  func testWireAndIndependentRounding() throws {
    let payload =
      #"{"meal":{"people":3,"currency":"USD","dishes":[{"name":"Tea","price":1,"quantity":1,"group":"","traits":""}]},"fees":{"tax":0.5,"service":0,"rate":10,"compound":false,"unit":"CNY"}}"#
    let data = try MealRequest.run("mealEstimate", Data(payload.utf8))
    let result = try XCTUnwrap(JSONSerialization.jsonObject(with: data) as? [String: Any])
    XCTAssertEqual(result["payment"] as? String, "预计 USD 1.01 · 人均 USD 0.34 · 约 CNY 10.05")
    XCTAssertThrowsError(try MealRequest.run("mealEstimate", Data("{}".utf8)))
  }
}
