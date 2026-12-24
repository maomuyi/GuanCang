import Foundation
import Translation
import Vision

// Both app and local Mac preview use the same line grouping, price boundaries and image coordinates.
func recognizedBlocks(_ data: Data, checkPriceMarks: Bool = false) throws -> [MealCore.Block] {
  let r = VNRecognizeTextRequest()
  r.recognitionLevel = .accurate
  r.automaticallyDetectsLanguage = !checkPriceMarks
  r.recognitionLanguages = checkPriceMarks ? ["ja-JP", "zh-Hans", "en-US"] : [
    "en-US", "zh-Hans", "zh-Hant", "ja-JP", "fr-FR", "es-ES", "it-IT", "de-DE",
  ]
  try VNImageRequestHandler(data: data).perform([r])
  return (r.results ?? []).compactMap { item in
    guard let match = item.topCandidates(1).first else { return nil }
    return MealCore.Block(
      text: match.string, x: item.boundingBox.minX, y: item.boundingBox.midY,
      height: item.boundingBox.height, confidence: Double(match.confidence), width: item.boundingBox.width)
  }
}

// Vision can read ¥ as a middle dot on English menus. Check only a single
// dot before a final amount. A confirmed glyph still doesn't identify a currency.
private func menuReadings(_ data: Data) throws -> [MealCore.Reading] {
  var rows = MealCore.readings(try recognizedBlocks(data))
  let marks = rows.map { row in
    row.text.range(of: #"(?<![.·])·(?=\s*\d+(?:[.,]\d+)*\s*$)"#, options: .regularExpression)
  }
  guard marks.contains(where: { $0 != nil }),
        let check = try? MealCore.readings(recognizedBlocks(data, checkPriceMarks: true)),
        check.count == rows.count else { return rows }
  for (index, mark) in marks.enumerated() {
    guard let mark, let first = rows[index].confidence, let second = check[index].confidence else { continue }
    let proposed = rows[index].text.replacingCharacters(in: mark, with: "¥")
    let observed = check[index].text.replacingOccurrences(of: "￥", with: "¥")
    guard proposed.filter({ !$0.isWhitespace }) == observed.filter({ !$0.isWhitespace }) else { continue }
    rows[index] = MealCore.Reading(
      text: proposed, confidence: min(first, second), imageBand: rows[index].imageBand,
      imageSpan: rows[index].imageSpan, priceStart: rows[index].priceStart)
  }
  return rows
}


func menuObservations(_ bytes: Data) throws -> [[String: Any]] {
  let rows = try menuReadings(bytes)
  return rows.map { row in
    var value: [String: Any] = ["text": row.text, "confidence": row.confidence ?? 0]
    if let band = row.imageBand {
      value["imageBand"] = [band.lowerBound, band.upperBound]
    }
    if let span=row.imageSpan {
      value["imageSpan"] = [span.lowerBound, span.upperBound]
    }
    if let priceStart = row.priceStart { value["priceStart"] = priceStart }
    return value
  }
}

@available(iOS 26.0, macOS 26.0, *)
@MainActor func translateMenu(_ body: [String:Any]) async throws -> [String:Any] {
  guard let language = body["source"] as? String, let destination = body["target"] as? String,
        ["en","zh-Hans","ja","ko","fr","de","es","it"].contains(language),
        ["zh-Hans","en"].contains(destination), language != destination,
        let lines = body["lines"] as? [String], !lines.isEmpty, lines.count <= 40,
        lines.allSatisfy({ !$0.isEmpty && $0.count <= 200 }) else { throw MealCore.Failure.invalidInput }
  let source = Locale.Language(identifier: language)
  let target = Locale.Language(identifier: destination)
  guard await LanguageAvailability().status(from: source, to: target) == .installed else {
    return ["installed": false]
  }
  let session = TranslationSession(installedSource: source, target: target)
  var result = [String]()
  for text in lines { result.append(try await session.translate(text).targetText) }
  return ["installed": true, "lines": result]
}
