import Foundation

/// UI offsets refer to the UTF-16 display text, not to its spoken spelling.
struct SpeechLine: Equatable {
  enum Tone: String { case ack, detail, guide, quote, caution, question }
  let range: NSRange
  let say: String
  let tone: Tone
  let pause: Int

  static func parse(_ payload: Any?, text: String) -> [SpeechLine] {
    let whole = [SpeechLine(range: NSRange(location: 0, length: text.utf16.count),
                           say: text, tone: .guide, pause: 0)]
    guard let rows = payload as? [[String: Any]], (1...12).contains(rows.count) else { return whole }
    var lines: [SpeechLine] = []
    var next = 0
    var characters = 0
    for row in rows {
      guard let at = row["at"] as? Int, let length = row["length"] as? Int,
            at == next, length > 0, length <= text.utf16.count - at,
            let say = row["say"] as? String, !say.isEmpty,
            let word = row["tone"] as? String, let tone = Tone(rawValue: word),
            let pause = row["pause"] as? Int, (0...600).contains(pause) else { return whole }
      let range = NSRange(location: at, length: length)
      characters += say.utf16.count
      guard Range(range, in: text) != nil, characters <= 480 else { return whole }
      lines.append(SpeechLine(range: range, say: say, tone: tone, pause: pause))
      next = NSMaxRange(range) + 1
    }
    return next == text.utf16.count + 1 ? lines : whole
  }

  func position(_ fraction: Double) -> Int {
    range.location + min(range.length - 1, Int(max(0, min(1, fraction)) * Double(range.length)))
  }
}

/// A second filter after echo cancellation. Only material already playing
/// is eligible for matching. Never suppress words from upcoming sentences.
struct SpeechTurn {
  private var playback = ""
  private var boundary = ""
  private(set) var yielded = false
  private var strongFrames = 0

  // With voice processing enabled the input is the near-end channel. Duck on
  // sustained energy, but only recognition can transfer the speaking turn.
  mutating func shouldLowerVolume(_ level: Float) -> Bool {
    strongFrames = level >= 0.53 ? min(3, strongFrames + 1) : 0
    return strongFrames >= 2
  }

  mutating func heard(_ words: String) {
    guard !yielded else { return }
    playback = Self.fold(words)
  }

  private static func fold(_ raw: String) -> String {
    var words = raw.lowercased()
      .replacingOccurrences(of: "两", with: "二")
      .replacingOccurrences(of: "odette", with: "奥黛特")
      .replacingOccurrences(of: "奥戴特", with: "奥黛特")
      .replacingOccurrences(of: "奥代特", with: "奥黛特")
      .replacingOccurrences(of: "星币", with: "新币")
      .replacingOccurrences(of: "新幣", with: "新币")
    // On-device dictation can return either "八位" or "8位".
    if words.utf8.contains(where: { $0 >= 48 && $0 <= 57 }) {
      words = words.replacing(#/([0-9]{1,2})[:：]([0-5][0-9])/#) { time in
        guard let hour = Int(time.1), hour <= 23 else { return String(time.0) }
        let minute = String(time.2)
        let period = hour >= 18 ? "晚上" : hour > 12 ? "下午" : ""
        let minutes = ["00": "", "15": "一刻", "30": "半"][minute] ?? minute + "分"
        return period + String(hour > 12 ? hour - 12 : hour) + "点" + minutes
      }
      words = words.replacingOccurrences(of: "晚上晚上", with: "晚上")
        .replacingOccurrences(of: "下午下午", with: "下午")
        .replacingOccurrences(of: ",", with: "")
      let formatter = NumberFormatter()
      formatter.locale = Locale(identifier: "zh_CN")
      formatter.numberStyle = .spellOut
      for match in words.matches(of: #/[0-9]+/#).reversed() {
        if let number = Int(match.output), number <= 999999,
           let spoken = formatter.string(from: NSNumber(value: number)) {
          words.replaceSubrange(match.range, with: spoken.replacingOccurrences(of: "两", with: "二"))
        }
      }
    }
    return words.filter { $0.isLetter || $0.isNumber }
  }

  private static func removing(_ prefix: String, from text: String) -> String {
    guard !prefix.isEmpty else { return text }
    var chars = 0
    for i in text.indices {
      let c = text[i]
      if c.isLetter || c.isNumber {
        chars += 1
        if chars == prefix.count {
          return String(text[text.index(after: i)...])
            .trimmingCharacters(in: .punctuationCharacters.union(.whitespacesAndNewlines))
        }
      }
    }
    return ""
  }

  mutating func words(in text: String, final: Bool) -> String {
    let raw = text.lowercased().filter { $0.isLetter || $0.isNumber }
    if yielded {
      // Partial transcripts replace one another. Once the speaker has yielded
      // the floor, strip only the same leading echo, never the new request.
      return !boundary.isEmpty && raw.hasPrefix(boundary) ? Self.removing(boundary, from: text) : text
    }
    guard !raw.isEmpty else { return "" }
    let folded = Self.fold(text)
    if !playback.isEmpty && playback.contains(folded) { return "" }
    var candidate = text
    var prefix = ""
    if !playback.isEmpty && raw.count >= 3 {
      // Match before stripping punctuation. "19:30" and "2,888" can
      // each expand into a different number of spoken syllables.
      var probe = ""
      var count = 0
      for c in text.prefix(112) {
        probe.append(c)
        guard c.isLetter || c.isNumber else { continue }
        count += 1
        if count > prefix.count + 12 { break }
        guard count >= 2 else { continue }
        if count < 4 {
          // A short echo is ambiguous. Keep it unless the following words
          // clearly hand the floor back, as in “好，八位。等一下…”.
          let tail = raw.dropFirst(count)
          let starts = ["等", "停", "慢点", "改成", "不是", "不对", "先别", "打住", "wait", "stop"]
          guard starts.contains(where: { tail.hasPrefix($0) }) else { continue }
        }
        if playback.contains(Self.fold(probe)) { prefix = String(raw.prefix(count)) }
      }
      if !prefix.isEmpty { candidate = Self.removing(prefix, from: text) }
    }
    let key = Self.fold(candidate)
    guard !key.isEmpty, !["嗯","嗯嗯","啊","呃","哦","唔","好","好的","对","uh","um","mhm","ok","okay"].contains(key),
          final || key.count > 1 || ["停","等","不","别"].contains(key) else { return "" }
    boundary = prefix
    yielded = true
    return candidate
  }
}
