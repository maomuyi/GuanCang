import Foundation

// IDs are the existing catalog indices. Never renumber them during migration.
struct OrderState: Codable, Equatable {
  var table: [Int]
  var locks: [Int]
  var offer: Bool
  var counts: [String: Int]

  func applying(_ action: OrderAction) throws -> Self {
    var next = self
    switch action.kind {
    case "quantity":
      guard let id = action.id, table.contains(id), let delta = action.delta else { return self }
      let current = counts[String(id)] ?? 1
      guard (1...99).contains(current), (1 - current...99 - current).contains(delta), delta != 0
      else { return self }
      next.counts[String(id)] = current + delta
      if !locks.contains(id) { next.locks.append(id) }
    case "replace":
      guard let id = action.id, let old = action.old, id >= 0, !table.contains(id),
        old < 0 || table.contains(old)
      else { return self }
      next.table = old < 0 ? table + [id] : table.map { $0 == old ? id : $0 }
      next.locks = locks.filter { $0 != old } + [id]
      next.offer = false
    case "drop":
      guard let id = action.id, table.contains(id) else { return self }
      next.table.removeAll { $0 == id }
      next.offer = false
    case "change":
      guard let ids = action.table, let pins = action.locks else {
        throw MealCore.Failure.invalidInput
      }
      next.table = ids
      next.locks = pins
      if action.keepOffer != true { next.offer = false }
    default: throw MealCore.Failure.invalidInput
    }
    var seen = Set<Int>()
    next.table = next.table.filter { $0 >= 0 && seen.insert($0).inserted }
    var pinned = Set<Int>()
    next.locks = next.locks.filter { seen.contains($0) && pinned.insert($0).inserted }
    for id in table where !seen.contains(id) { next.counts.removeValue(forKey: String(id)) }
    return next
  }
}
struct OrderAction: Decodable {
  let kind: String
  var id: Int? = nil, old: Int? = nil, delta: Int? = nil, table: [Int]? = nil, locks: [Int]? = nil,
    keepOffer: Bool? = nil
}
// Only the size-specific fields cross the boundary. Preserve photos and
// unrelated metadata on the catalog object, including explicit null values.
enum PortionChange {
  static func apply(_ input: Data) throws -> Data {
    guard let p = try JSONSerialization.jsonObject(with: input) as? [String: Any],
      let current = p["current"] as? String, let target = p["target"] as? String,
      let previous = p["previous"] as? [String: Any]
    else { throw MealCore.Failure.invalidInput }
    var notes = p["notes"] as? [String: [String: Any]] ?? [:]
    notes[current] = previous
    var result =
      notes[target] ?? [
        "price": p["price"] ?? NSNull(), "priceNote": "分店菜单规格", "low": NSNull(), "high": NSNull(),
        "serves": NSNull(),
      ]
    result["portion"] = target
    result["sizeNotes"] = notes
    return try JSONSerialization.data(withJSONObject: result)
  }
}

struct Recommendation: Decodable {
  struct Item: Decodable {
    let id: Int, group: String, traits: String
    let price: Double?, servings: Double, quantity: Int, fit: Double, repeatScore: Double,
      taste: String
    let eligible: Bool
    var cost: Double { (price ?? 0) * Double(quantity) }
    var portions: Double { ["主食", "主菜"].contains(group) ? servings * Double(quantity) : 0 }
  }
  let style: Int, people: Int, store: Int, main: Int?
  let budget: Double, goal: String, focus: String
  let items: [Item], fixed: [Int], old: [Int], liked: [Int], anchor: [Int], reference: [String],
    tastes: [String]
  let sample: Bool
  private var ceiling: Double { budget > 0 ? budget * Double(people) : .infinity }

  func choose() throws -> [Int] {
    guard (0...6).contains(style), (1...100).contains(people),
      Set(items.map(\.id)).count == items.count
    else { throw MealCore.Failure.invalidInput }
    let byID = Dictionary(uniqueKeysWithValues: items.map { ($0.id, $0) })
    let pinned = fixed.compactMap { byID[$0] }
    let candidates = items.filter { $0.eligible && !fixed.contains($0.id) }
    if sample { return try samplePlan(pinned, candidates) }
    let goalCount = people == 1 ? 1 : people + 1
    let target = max(
      pinned.count,
      [
        goalCount, goalCount, goalCount, max(1, old.count - 1), goalCount + 1,
        max(1, goalCount - 1), pinned.count + 1,
      ][style])
    let oldCost = old.reduce(0.0) { $0 + (byID[$1]?.cost ?? 0) }
    let scores = Dictionary(uniqueKeysWithValues: candidates.map { ($0.id, score($0)) })
    let pool = candidates.sorted { scores[$0.id]! > scores[$1.id]! }.prefix(55)
    struct Row {
      var ids: [Int], score: Double, last: Int, cost: Double, portions: Double, groups: Set<String>,
        flavours: Set<String>
    }
    let repeated = ["油炸", "浓郁", "炭烤"]
    let flavours = Dictionary(
      uniqueKeysWithValues: items.map { item in
        (item.id, Set(repeated.filter { item.traits.contains($0) }))
      })
    let seed = Row(
      ids: pinned.map(\.id), score: 0, last: -1, cost: pinned.reduce(0) { $0 + $1.cost },
      portions: pinned.reduce(0) { $0 + $1.portions }, groups: Set(pinned.map(\.group)),
      flavours: Set(pinned.flatMap { flavours[$0.id]! }))
    var beam = [seed]
    var best = seed.ids
    while !beam.isEmpty && best.count < target {
      var next = [Row]()
      for row in beam {
        for k in (row.last + 1)..<pool.count {
          let item = pool[k]
          let cost = row.cost + item.cost
          if cost > ceiling + 1e-7 { continue }
          if style == 1 && !old.isEmpty && (item.price == nil || cost >= oldCost) { continue }
          var child = row
          child.last = k
          child.cost = cost
          child.ids.append(item.id)
          child.portions += item.portions
          child.score += scores[item.id]!
          child.score += child.groups.insert(item.group).inserted ? 4 : -4
          if !child.flavours.isDisjoint(with: flavours[item.id]!) { child.score -= 3 }
          child.flavours.formUnion(flavours[item.id]!)
          child.score -= max(0, child.portions - Double(people)) * 2
          next.append(child)
        }
      }
      // Stable sorting preserves the menu order when scores tie.
      beam = Array(next.sorted { $0.score > $1.score }.prefix(40))
      if let first = beam.first { best = first.ids }
    }
    return best
  }
  private func score(_ x: Item) -> Double {
    var value = 0.0
    if ["聚会", "商务", "生日", "纪念"].contains(where: { goal.contains($0) })
      && (x.servings > 1 || x.traits.contains("分享"))
    {
      value = 3
    } else if goal.contains("一人") && x.servings > 1 {
      value = -6
    }
    value += x.fit
    value += x.group == "主菜" ? 5 : x.group == "蔬菜" ? 2 : 0
    if x.id == main { value += 3 }
    if focus == "多些蔬菜" && x.group == "蔬菜" { value += 6 }
    if focus == "鱼虾优先" && x.traits.contains("海鲜") { value += 6 }
    if x.price == nil { value -= 5 }
    for text in reference {
      value += 4 * Double(tastes.filter { text.contains($0) && x.traits.contains($0) }.count)
    }
    if anchor.contains(x.id) { value += 8 }
    if style == 2 { value += old.contains(x.id) ? -9 : liked.contains(x.id) ? 0 : 4 }
    if style == 3 && old.contains(x.id) { value += 6 }
    if style == 5 && x.group == "甜品" { value -= 10 }
    if style == 1 { value += x.price.map { -14 * log1p($0) } ?? -35 }
    return value
  }
  private func samplePlan(_ pinned: [Item], _ choices: [Item]) throws -> [Int] {
    guard choices.count <= 12 else { throw MealCore.Failure.invalidInput }
    var best = pinned.map(\.id)
    var high = -Double.infinity
    for mask in 0..<(1 << choices.count) {
      let selected = pinned + choices.indices.filter { mask & (1 << $0) != 0 }.map { choices[$0] }
      if selected.isEmpty || selected.count > max(people == 1 ? 1 : people + 1, pinned.count)
        || selected.reduce(0, { $0 + $1.cost }) > ceiling
      {
        continue
      }
      let ids = selected.map(\.id)
      var score = Double(ids.count * 12)
      if let main, ids.contains(main) { score += 18 }
      if ids.contains(5) { score += 5 }
      if ids.contains(4) && store != 2 { score += 4 }
      if ids.contains(4) && (ids.contains(2) || ids.contains(3)) { score -= 9 }
      for x in selected {
        var part = min(4, x.repeatScore) + x.fit
        part += x.taste == "喜欢" ? 6 : x.taste == "不喜欢" ? -15 : 0
        if focus == "多些蔬菜" && [3, 5].contains(x.id) { part += 10 }
        if focus == "鱼虾优先" && [0, 6].contains(x.id) { part += 10 }
        score += part
      }
      if score > high {
        best = ids
        high = score
      }
    }
    return best
  }
}

struct MenuPolicy: Decodable {
  struct Item: Decodable {
    let id: Int, traits: String, period: String, until: String, blocked: Bool
  }
  struct Visit: Decodable {
    let date: String, table: [Int], ratings: [String: String], liked: [Int]
  }
  struct Decision: Encodable {
    let allowed: Bool, available: Bool, score: Int, why: String, repeatScore: Double
  }
  let items: [Item], visits: [Visit], likes: [String], tastes: [String]
  let avoid: String, dislike: String, day: String, hour: Int
  func evaluate() -> [String: Decision] {
    let avoids = avoid.lowercased().replacingOccurrences(
      of: "不吃|不要|忌口|避开", with: "", options: .regularExpression
    )
    .split { $0.isWhitespace || "、，,".contains($0) }.map { $0 == "素食" ? "荤" : String($0) }
    let dislikes = dislike.lowercased().split { $0.isWhitespace || "、，,;；".contains($0) }.map(
      String.init)
    var latest = [Int: String]()
    var order = [Int]()
    var seen = Set<Int>()
    for visit in visits.sorted(by: { $0.date > $1.date }) {
      for id in visit.table {
        seen.insert(id)
        let explicit = visit.ratings[String(id)] ?? ""
        let rating = explicit.isEmpty && visit.liked.contains(id) ? "还想吃" : explicit
        if !rating.isEmpty && latest[id] == nil {
          latest[id] = rating
          order.append(id)
        }
      }
    }
    let text = Dictionary(uniqueKeysWithValues: items.map { ($0.id, $0.traits) })
    var scores = [Int: Double]()
    for visit in visits {
      for id in Set(visit.table) where latest[id] != "不会再点" {
        scores[id, default: 0] += latest[id] == "还想吃" && visit.liked.contains(id) ? 3 : 0.2
      }
    }
    var result = [String: Decision]()
    for dish in items {
      let t = dish.traits
      let allowed = !dish.blocked && !avoids.contains(where: t.contains)
      var available = dish.until.isEmpty || dish.until >= day
      if ["午市", "午餐"].contains(dish.period) { available = available && hour >= 10 && hour < 17 }
      if ["晚市", "晚餐"].contains(dish.period) { available = available && (hour >= 17 || hour < 3) }
      let positive = likes.filter { $0 != "尝鲜" && t.contains($0) }
      let negative = dislikes.filter(t.contains)
      var learned = [String]()
      for id in order where id != dish.id && latest[id] == "还想吃" {
        guard let other = text[id] else { continue }
        for tag in tastes
        where tag != "尝鲜" && t.contains(tag) && other.contains(tag) && !learned.contains(tag) {
          learned.append(tag)
        }
      }
      let rating = latest[dish.id] ?? ""
      var score = positive.count * 3 + min(2, learned.count) - negative.count * 5
      score += rating == "还想吃" ? 5 : rating == "不会再点" ? -14 : 0
      if likes.contains("尝鲜") && !seen.contains(dish.id) { score += 1 }
      var reasons = [String]()
      if !rating.isEmpty { reasons.append("上次反馈「" + rating + "」") }
      if !positive.isEmpty { reasons.append("符合你喜欢的" + positive.joined(separator: "、")) }
      if !learned.isEmpty { reasons.append("和你喜欢的菜一样有" + learned.joined(separator: "、") + "的特点") }
      if !negative.isEmpty { reasons.append("含你偏少选的特点：" + negative.joined(separator: "、")) }
      result[String(dish.id)] = Decision(
        allowed: allowed, available: available, score: score, why: reasons.joined(separator: "。"),
        repeatScore: scores[dish.id] ?? 0)
    }
    return result
  }
}

struct ResumeOrder: Decodable {
  struct Dish: Decodable { let id: Int, allowed: Bool, available: Bool, price: Double? }
  struct Result: Encodable { let replan: Bool, state: OrderState }
  let prior: OrderState?
  let items: [Dish]
  let conditionsChanged: Bool, menuAdded: Bool, pricesChanged: Bool, partyChanged: Bool
  let budget: Double
  func resolve() -> Result {
    guard let prior else {
      return Result(replan: true, state: .init(table: [], locks: [], offer: false, counts: [:]))
    }
    let allowed = Set(items.filter(\.allowed).map(\.id))
    let locks = prior.locks.filter { allowed.contains($0) }
    let total = items.reduce(0.0) {
      $0 + ($1.price ?? 0) * Double(prior.counts[String($1.id)] ?? 1)
    }
    let replan =
      conditionsChanged || (menuAdded && prior.table.isEmpty)
      || items.contains { !locks.contains($0.id) && !$0.available }
      || (pricesChanged && budget > 0 && total > budget)
    return Result(
      replan: replan,
      state: .init(
        table: prior.table.filter { allowed.contains($0) }, locks: locks,
        offer: !replan && (prior.offer || partyChanged), counts: prior.counts))
  }
}

/// Only tokens cross back to the UI. A stale token cannot undo an edit in a different restaurant.
struct OrderHistory {
  struct Edit: Decodable {
    let state: OrderState
    let action: OrderAction
    let previous: String?
  }
  struct Result: Encodable {
    let state: OrderState
    let token: String?
    let depth: Int
  }
  private var entries: [(token: String, state: OrderState)] = []
  mutating func edit(_ edit: Edit) throws -> Result {
    if edit.previous == nil { entries.removeAll() }
    guard edit.previous == entries.last?.token else { throw MealCore.Failure.invalidInput }
    let next = try edit.state.applying(edit.action)
    if edit.action.kind == "quantity" && next == edit.state {
      return Result(state: next, token: nil, depth: entries.count)
    }
    let token = UUID().uuidString
    entries.append((token, edit.state))
    if entries.count > 30 { entries.removeFirst() }
    return Result(state: next, token: token, depth: entries.count)
  }
  mutating func undo(token: String) throws -> OrderState {
    guard entries.last?.token == token else { throw MealCore.Failure.invalidInput }
    return entries.removeLast().state
  }
}

struct MealIdentity: Decodable {
  let n: Int, table: [Int], counts: [String: Int]
  func matches(_ other: Self) -> Bool {
    n == other.n && table.count == other.table.count && Set(table) == Set(other.table)
      && table.allSatisfy { (counts[String($0)] ?? 1) == (other.counts[String($0)] ?? 1) }
  }
  struct Pair: Decodable { let order: MealIdentity, draft: MealIdentity }
}
