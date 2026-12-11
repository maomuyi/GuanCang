import Foundation

extension Workflows {
  static let backupKeys = [
    "meals", "taste", "favorites", "lastArea", "catalog", "enjoyPrefs", "enjoyPlans",
    "pendingMeals",
  ]
  struct Restore {
    let token = UUID().uuidString
    let previous: [String: String]
    let replacement: [String: String]
    let places: Int
    let meals: Int
  }
  static func day(_ text: String, calendar: Calendar) -> Date? {
    let parts = text.split(separator: "-").compactMap { Int($0) }
    guard parts.count == 3, String(format: "%04d-%02d-%02d", parts[0], parts[1], parts[2]) == text
    else { return nil }
    let fields = DateComponents(year: parts[0], month: parts[1], day: parts[2])
    guard fields.isValidDate(in: calendar) else { return nil }
    return calendar.date(from: fields)
  }
  static func prepare(_ p: Row, previous: [String: String]) throws -> Restore {
    guard let raw = p["raw"] as? String, let units = p["units"] as? [String],
      let tastes = p["tastes"] as? [String],
      let data = try JSONSerialization.jsonObject(with: Data(raw.utf8)) as? Row,
      backupKeys.prefix(5).allSatisfy({ data[$0] != nil })
    else { throw invalid }
    var calendar = Calendar(identifier: .gregorian)
    calendar.timeZone = TimeZone(secondsFromGMT: 0)!
    func absent(_ v: Any?) -> Bool { v == nil || v is NSNull }
    func object(_ v: Any?) throws -> Row {
      if absent(v) { return [:] }
      guard let row = v as? Row else { throw invalid }
      return row
    }
    func array<T>(_ v: Any?) throws -> [T] {
      if absent(v) { return [] }
      guard let a = v as? [T] else { throw invalid }
      return a
    }
    func optionalStrings(_ x: Row, _ keys: [String]) throws {
      try require(keys.allSatisfy { absent(x[$0]) || x[$0] is String })
    }
    func amount(_ v: Any?) -> Bool { absent(v) || (number(v) ?? -1) >= 0 }
    func photo(_ v: Any?) -> Bool {
      if absent(v) { return true }
      guard let s = v as? String else { return false }
      return s.isEmpty
        || s.range(
          of: #"^data:image/(jpeg|png|webp);base64,[A-Za-z0-9+/]+=*\z"#, options: .regularExpression
        ) != nil
    }
    let catalog = try object(data["catalog"])
    if !absent(data["catalog"]) {
      try require(catalog["places"] is [Row] && catalog["dishes"] is [Row])
    }
    let places: [Row] = try array(catalog["places"])
    let dishes: [Row] = try array(catalog["dishes"])
    let meals: [Row] = try array(data["meals"])
    let pending: [Row] = try array(data["pendingMeals"])
    let plans: [Row] = try array(data["enjoyPlans"])
    func store(_ v: Any?) throws -> Int {
      let i = try id(v)
      try require((0..<(places.count + 4)).contains(i))
      return i
    }
    try optionalStrings(data, ["lastArea"])
    if !absent(data["taste"]), !(data["taste"] is [String]) {
      try require(try object(data["taste"]).isEmpty)
    }
    for v in try array(data["favorites"]) as [Any] { _ = try store(v) }
    if !absent(data["enjoyPrefs"]) {
      let x = try object(data["enjoyPrefs"])
      guard let likes = x["likes"] as? [String], likes.allSatisfy(tastes.contains),
        x["avoid"] is String, x["dislike"] is String
      else { throw invalid }
    }
    for x in places {
      try require(
        x["name"] is String && x["address"] is String && units.contains(string(x["currency"])))
      try optionalStrings(x, ["city", "phone", "url"])
      if !absent(x["lat"]) { try require(number(x["lat"]) != nil && number(x["lon"]) != nil) }
    }
    for x in dishes {
      let s = try store(x["store"])
      try require(
        s >= 4 && x["raw"] is String && x["cn"] is String
          && ["主菜", "蔬菜", "主食", "汤品", "饮品", "甜品"].contains(string(x["group"])))
      try optionalStrings(
        x, ["portion", "description", "source", "period", "updated", "ingredients", "until"])
      try require(
        ["price", "low", "high", "serves"].allSatisfy { amount(x[$0]) } && photo(x["photo"])
          && photo(x["generatedImage"]))
      if !string(x["until"]).isEmpty {
        try require(day(string(x["until"]), calendar: calendar) != nil)
      }
      for v in try object(x["sizeNotes"]).values {
        let note = try object(v)
        try require(
          note["priceNote"] is String
            && ["price", "low", "high", "serves"].allSatisfy { amount(note[$0]) })
      }
    }
    for x in pending {
      try require(
        string(x["id"]).range(of: #"^[a-fA-F0-9-]{36}\z"#, options: .regularExpression) != nil
          && number(x["orderedAt"]) != nil)
    }
    for (isPlan, rows) in [(true, plans), (false, meals + pending)] {
      for x in rows {
        let s = try store(x["s"])
        let n = try id(x["n"])
        guard n > 0, let table = x["table"] as? [Any] else { throw invalid }
        let ids = try table.map(id)
        for i in ids {
          try require(
            i >= 0 && i < 8 + dishes.count
              && (s < 4 ? i < 8 : i >= 8 && number(dishes[i - 8]["store"]) == Double(s)))
          if !isPlan && !absent(x["snapshot"]) {
            let value =
              (x["snapshot"] as? Row)?[String(i)]
              ?? (x["snapshot"] as? [Any]).flatMap { i < $0.count ? $0[i] : nil }
            guard let row = value as? [Any], row.count >= 2, row[0] is String, row[1] is String,
              row.count < 3 || amount(row[2])
            else { throw invalid }
          }
        }
        for v in try object(x["counts"]).values {
          let q = try id(v)
          try require((1...99).contains(q))
        }
        let selected: [Any] = try array(x[isPlan ? "locks" : "liked"])
        try require(Set(try selected.map(id)).isSubset(of: ids))
        if isPlan {
          try require(
            n <= 6 && (number(x["budget"]) ?? -1) >= 0 && x["locks"] is [Any] && x["counts"] is Row)
          try require(
            string(x["when"]).range(of: #"^[0-9]{2}:[0-9]{2}\z"#, options: .regularExpression)
              != nil)
          try require(
            ["date", "memo", "event", "avoid", "focusMeal"].allSatisfy { x[$0] is String })
        } else {
          let date = string(x["date"])
          try require(
            !ids.isEmpty && day(date.count == 7 ? date + "-01" : date, calendar: calendar) != nil)
          try optionalStrings(x, ["milestone", "id", "company", "occasion", "note", "trip"])
          let extra: [Any] = try array(x["extra"])
          try require(photo(x["image"]) && photo(x["receipt"]) && extra.allSatisfy(photo))
          if let paid = x["paid"] as? String {
            let value = trimmed(paid)
            try require(value.isEmpty || Double(value).map { $0.isFinite && $0 >= 0 } == true)
          } else {
            try require(amount(x["paid"]))
          }
          for v in try object(x["ratings"]).values {
            try require(v is String && ["", "还想吃", "一般", "不会再点"].contains(string(v)))
          }
        }
      }
    }
    var next = previous
    next.removeValue(forKey: "menuSource")
    for key in backupKeys {
      guard let value = data[key], !(value is NSNull) else {
        next.removeValue(forKey: key)
        continue
      }
      next[key] =
        key == "lastArea"
        ? string(value)
        : String(
          decoding: try JSONSerialization.data(
            withJSONObject: value, options: .withoutEscapingSlashes), as: UTF8.self)
    }
    return Restore(previous: previous, replacement: next, places: places.count, meals: meals.count)
  }
}

extension Workflows {
  static func anniversaries(_ p: Row) throws -> Row {
    var calendar = Calendar(identifier: .gregorian)
    calendar.timeZone = TimeZone(secondsFromGMT: 0)!
    guard let today = day(string(p["today"]), calendar: calendar),
      let dates = p["dates"] as? [String]
    else { throw invalid }
    let year = calendar.component(.year, from: today)
    var result = Row()
    for text in Set(dates) {
      guard let original = day(text, calendar: calendar) else { continue }
      var parts = calendar.dateComponents([.year, .month, .day], from: original)
      let start = max(year, (parts.year ?? year) + 1)
      guard start <= year + 8 else { continue }
      for y in start...(year + 8) {
        parts.year = y
        guard parts.isValidDate(in: calendar), let target = calendar.date(from: parts),
          target >= today
        else { continue }
        result[text] = calendar.dateComponents([.day], from: today, to: target).day
        break
      }
    }
    return result
  }
  static func previews(_ p: Row) throws -> [Int] {
    guard let fixed = p["fixed"] as? [Int], let options = p["options"] as? [Row] else {
      throw invalid
    }
    let limit = number(p["limit"]) ?? 0
    var seen = Set<Set<Int>>()
    var accepted = [Int]()
    for (index, option) in options.enumerated() {
      guard let ids = option["ids"] as? [Int], !ids.isEmpty, option["eligible"] as? Bool == true
      else { continue }
      if let current = p["currentCount"] as? Int {
        switch option["k"] as? Int {
        case 1 where current > 0:
          guard option["priced"] as? Bool == true, let cost = number(option["cost"]),
            let previous = number(p["currentCost"]), cost < previous
          else { continue }
        case 3, 5:
          if current > 0 && ids.count >= current { continue }
        case 6:
          if ids.count <= current { continue }
        default: break
        }
      }
      let set = Set(ids)
      guard set.isSuperset(of: fixed),
        limit == 0 || (number(option["cost"]) ?? .infinity) <= limit + 1e-7,
        seen.insert(set).inserted
      else { continue }
      accepted.append(index)
    }
    return accepted
  }
}
