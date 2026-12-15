import Foundation

// Pure domain rules. No UI, storage or browser types cross this boundary.
enum MealCore {
  enum Failure: Error { case invalidInput }
  struct Dish: Decodable {
    let name: String
    let price: Decimal?
    let quantity: Int
    let servings: Decimal?
    let group: String
    let traits: String
    var main: Bool { group == "主食" || group == "主菜" }
  }
  struct Table: Decodable {
    let people: Int
    let currency: String
    let budget: Decimal?
    let dishes: [Dish]
  }
  struct Fees: Decodable {
    let tax, service, rate: Decimal
    let compound: Bool
    let unit: String
  }
  struct Estimate: Encodable {
    let summary: String
    let notes: [String]
    let payment: String
    let subtotal, total, perPerson, converted: Decimal?
  }

  private static func cents(_ amount: Decimal) -> Decimal {
    var input = amount
    var output = Decimal()
    NSDecimalRound(&output, &input, 2, .plain)
    return output
  }
  private static func amount(_ value: Decimal) -> String {
    NSDecimalNumber(decimal: value).stringValue
  }
  private static func fixed(_ value: Decimal) -> String {
    let parts = amount(value).split(separator: ".")
    let fraction = parts.count > 1 ? String(parts[1]) : ""
    return String(parts[0]) + "." + (fraction + "00").prefix(2)
  }

  static func estimate(_ table: Table, _ fees: Fees) throws -> Estimate {
    let dishes = table.dishes
    let people = Decimal(table.people)
    guard people > 0, dishes.allSatisfy({ $0.quantity > 0 && ($0.price ?? 0) >= 0 }),
      [fees.tax, fees.service, fees.rate].allSatisfy({ !$0.isNaN && $0 >= 0 })
    else { throw Failure.invalidInput }
    let unknown = dishes.filter { $0.price == nil }
    let known = dishes.reduce(Decimal.zero) { $0 + ($1.price ?? 0) * Decimal($1.quantity) }
    let unpriced = !dishes.isEmpty && unknown.count == dishes.count
    let prefix = table.currency == "SGD" ? "S$" : table.currency + " "
    func money(_ value: Decimal) -> String { prefix + amount(cents(value)) }
    let subtotalText = unpriced ? "总价待核" : (unknown.isEmpty ? "" : "已知小计 ") + money(known)
    let summary = "\(table.people) 人 · \(dishes.count) 道 · " + subtotalText
    let mains = dishes.filter(\.main)
    let portions = mains.reduce(Decimal.zero) { $0 + ($1.servings ?? 0) * Decimal($1.quantity) }
    let missing = dishes.filter { ($0.servings ?? 0) <= 0 }.count
    var notes = [String]()
    if portions > 0 {
      notes.append("已标注的主菜和主食合计约 \(amount(portions)) 人份，供 \(table.people) 人参考。配菜另计。")
    }
    if missing > 0 { notes.append("\(missing) 道未标份量，无法准确判断够不够。") }
    if portions * 2 > people * 3 { notes.append("主菜和主食可能偏多，可以先少点一份。") }
    if !mains.isEmpty && mains.allSatisfy({ ($0.servings ?? 0) > 0 }) && portions < people {
      notes.append("主菜和主食的标注人份少于用餐人数，可考虑加一道。")
    }
    for taste in ["油炸", "浓郁", "炭烤", "香辣"]
    where dishes.filter({ $0.traits.contains(taste) }).count > 1 {
      notes.append("有多道\(taste)菜，想换口味可替换其中一道。")
    }
    if dishes.filter({ $0.group == "主食" }).count > 1 { notes.append("有多道主食，可考虑分享。") }
    if dishes.count >= 2
      && !dishes.contains(where: { $0.group == "蔬菜" || $0.traits.contains("蔬菜") })
    {
      notes.append("还没有明确的蔬菜，可以搭一道时蔬。")
    }
    if !unknown.isEmpty { notes.append("未计价：" + unknown.map(\.name).joined(separator: "、") + "。") }
    if let budget = table.budget, budget > 0, known > budget * people {
      notes.append("已知小计超预算，锁定菜仍保留。")
    }
    if unpriced {
      return Estimate(
        summary: summary, notes: notes, payment: "尚无可用单价，请先核价。", subtotal: nil, total: nil,
        perPerson: nil, converted: nil)
    }
    // Round each displayed result independently, never an intermediate tax base.
    let service = known * fees.service / 100
    let total = known + service + (known + (fees.compound ? service : 0)) * fees.tax / 100
    guard !total.isNaN, !(total * fees.rate).isNaN else { throw Failure.invalidInput }
    let perPerson = cents(total / people)
    let converted = fees.rate > 0 ? cents(total * fees.rate) : nil
    var payment = unknown.isEmpty ? "" : "仅计已知菜品 · "
    payment += "预计 " + money(total) + " · 人均 " + money(perPerson)
    if let converted { payment += " · 约 " + fees.unit + " " + fixed(converted) }
    return Estimate(
      summary: summary, notes: notes, payment: payment, subtotal: cents(known), total: cents(total),
      perPerson: perPerson, converted: converted)
  }

  struct Block: Decodable, Sendable {
    let text: String
    let x, y, height: Double
    var confidence: Double? = nil
  }
  struct Reading: Sendable {
    let text: String
    let confidence: Double?
  }

  // A clear dish name must not mask an uncertain price in the same row.
  static func readings(_ blocks: [Block]) -> [Reading] {
    var rows = [(y: Double, parts: [Block])]()
    for block in blocks.sorted(by: { $0.y > $1.y }) {
      let tolerance = max(0.004, block.height * 0.55)
      if let i = rows.firstIndex(where: { abs($0.y - block.y) < tolerance }) {
        rows[i].parts.append(block)
      } else {
        rows.append((block.y, [block]))
      }
    }
    return rows.map { row in
      let values = row.parts.compactMap(\.confidence).filter { (0...1).contains($0) }
      return Reading(
        text: row.parts.sorted { $0.x < $1.x }.map(\.text).joined(separator: " "),
        confidence: values.count == row.parts.count ? values.min() : nil)
    }
  }
  static func lines(_ blocks: [Block]) -> String {
    readings(blocks).map(\.text).joined(separator: "\n")
  }

  struct Candidate: Decodable {
    let id: Int
    let names: [String]
    let multipleSizes: Bool
  }
  struct Match: Encodable, Equatable {
    let id: Int
    let price: Decimal
  }
  private static func normalized(_ name: String) -> String {
    name.precomposedStringWithCompatibilityMapping.lowercased()
      .replacingOccurrences(of: "[^\\p{L}\\p{N}]", with: "", options: .regularExpression)
  }
  static func match(_ text: String, _ dishes: [Candidate]) throws -> [Match] {
    var index = [String: Set<Int>]()
    let excluded = Set(dishes.filter(\.multipleSizes).map(\.id))
    for dish in dishes {
      for name in dish.names {
        let key = normalized(name)
        if !key.isEmpty { index[key, default: []].insert(dish.id) }
      }
    }
    let pattern = try NSRegularExpression(
      pattern:
        #"^(.+?)(?:\s+(?:SGD\s*)?|(?:SGD\s*)?S?\$)\s*([0-9]{1,4}(?:\.[0-9]{1,2})?)\s*(?:\+\+)?$"#,
      options: .caseInsensitive)
    var matches = [Match]()
    var seen = Set<Int>()
    var duplicates = Set<Int>()
    for raw in text.components(separatedBy: .newlines) {
      let line = raw.trimmingCharacters(in: .whitespaces)
      guard let m = pattern.firstMatch(in: line, range: NSRange(line.startIndex..., in: line)),
        let name = Range(m.range(at: 1), in: line), let value = Range(m.range(at: 2), in: line),
        let ids = index[normalized(String(line[name]))], ids.count == 1, let id = ids.first,
        !excluded.contains(id),
        let price = Decimal(string: String(line[value]), locale: Locale(identifier: "en_US_POSIX"))
      else { continue }
      if !seen.insert(id).inserted { duplicates.insert(id) }
      matches.append(Match(id: id, price: price))
    }
    return matches.filter { !duplicates.contains($0.id) }
  }
}

// A JSON boundary also usable from command-line regression tests.
public enum MealRequest {
  private struct Bill: Decodable {
    let meal: MealCore.Table
    let fees: MealCore.Fees
  }
  private struct Scan: Decodable { let blocks: [MealCore.Block] }
  private struct Prices: Decodable {
    let text: String
    let dishes: [MealCore.Candidate]
  }
  public static func run(_ operation: String, _ input: Data) throws -> Data {
    let decoder = JSONDecoder()
    let encoder = JSONEncoder()
    switch operation {
    case "mealEstimate":
      let request = try decoder.decode(Bill.self, from: input)
      return try encoder.encode(MealCore.estimate(request.meal, request.fees))
    case "mealLines":
      return try encoder.encode(MealCore.lines(decoder.decode(Scan.self, from: input).blocks))
    case "mealPrices":
      let request = try decoder.decode(Prices.self, from: input)
      return try encoder.encode(MealCore.match(request.text, request.dishes))
    default: throw MealCore.Failure.invalidInput
    }
  }
}
