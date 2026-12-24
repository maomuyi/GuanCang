import XCTest
@testable import MealCore

final class SpeechTurnTests: XCTestCase {
  func testDisplayOffsetsSurviveSpokenNumbers() {
    let lines = SpeechLine.parse([
      ["at": 0, "length": 4, "say": "好，八位", "tone": "ack", "pause": 100],
      ["at": 5, "length": 5, "say": "晚上七点半", "tone": "detail", "pause": 170],
    ], text: "好，8人 19:30")
    XCTAssertEqual(lines.map(\.say), ["好，八位", "晚上七点半"])
    XCTAssertEqual(lines.last?.position(1), 9)
    XCTAssertEqual(lines.last?.position(0), 5)
  }

  func testMalformedPlanReadsOriginalAndDoesNotFollowPartialMap() {
    let invalid = SpeechLine.parse([
      ["at": 0, "length": 8, "say": "错误", "tone": "quote", "pause": 210]
    ], text: "2888")
    XCTAssertEqual(invalid.first?.say, "2888")
    XCTAssertEqual(SpeechLine.parse(nil, text: "Bonjour.").count, 1)
  }

  func testVoiceDucksOnSustainedSoundOnly() {
    var turn = SpeechTurn()
    XCTAssertFalse(turn.shouldLowerVolume(0.75))
    XCTAssertFalse(turn.shouldLowerVolume(0.10))
    XCTAssertFalse(turn.shouldLowerVolume(0.82))
    XCTAssertTrue(turn.shouldLowerVolume(0.67))
    XCTAssertFalse(turn.yielded)
    XCTAssertFalse(turn.shouldLowerVolume(0.2))
  }

  func testSuppressEchoButKeepSelfCorrection() {
    var turn = SpeechTurn()
    turn.heard("明晚六位，奥黛特有单独的素食菜单。")
    XCTAssertEqual(turn.words(in: "明晚6位", final: false), "")
    XCTAssertEqual(turn.words(in: "奥戴特有单独的素食菜单", final: false), "")
    XCTAssertFalse(turn.yielded)
    XCTAssertEqual(turn.words(in: "明晚6位，等一下", final: false), "等一下")
    XCTAssertTrue(turn.yielded)
    XCTAssertEqual(turn.words(in: "明晚6位，等一下，还是六位", final: true), "等一下，还是六位")
    XCTAssertEqual(turn.words(in: "还是六位", final: true), "还是六位")
  }

  func testDoNotDiscardTheGuestsWordsAfterInterruption() {
    var turn = SpeechTurn()
    turn.heard("时间改到晚上七点半。")
    XCTAssertEqual(turn.words(in: "嗯", final: false), "")
    XCTAssertEqual(turn.words(in: "呃", final: false), "")
    XCTAssertEqual(turn.words(in: "等", final: false), "等")
    XCTAssertEqual(turn.words(in: "时间改到晚上七点半，改成六位", final: true), "时间改到晚上七点半，改成六位")
  }

  func testFutureSpeechIsNotEcho() {
    var turn = SpeechTurn()
    turn.heard("奥黛特")
    XCTAssertEqual(turn.words(in: "六位", final: false), "六位")
    var other = SpeechTurn()
    other.heard("That would be six guests.")
    XCTAssertEqual(other.words(in:"six guests, actually eight",final:true),"actually eight")
  }

  func testNumberSpellingAndBackchannels() {
    var turn = SpeechTurn()
    turn.heard("这桌的菜单是两千八百八十八新币。")
    XCTAssertEqual(turn.words(in: "2888新币", final: true), "")
    XCTAssertEqual(turn.words(in: "2888新币，停", final: false), "停")
  }

  func testRecognizedCurrencyAndClockPreserveTheCorrection() {
    var turn = SpeechTurn()
    turn.heard("这桌的菜单是两千八百八十八新币。")
    XCTAssertEqual(turn.words(in: "2,888 星币", final: false), "")
    XCTAssertEqual(turn.words(in: "2,888 新币，不对，改到周三", final: false), "不对，改到周三")
    var time = SpeechTurn()
    time.heard("时间改到晚上七点半。")
    XCTAssertEqual(time.words(in: "19:30", final: false), "")
    XCTAssertEqual(time.words(in: "时间改到 19:30。等一下，改到八点", final: true), "等一下，改到八点")
  }

  func testShortEchoWithAnExplicitInterruption() {
    var turn = SpeechTurn()
    turn.heard("好，八位。")
    XCTAssertEqual(turn.words(in: "好，8位。等一下", final: false), "等一下")
    XCTAssertEqual(turn.words(in: "好，8位。等一下，六位", final: true), "等一下，六位")
    var changed = SpeechTurn()
    changed.heard("好，八位。")
    XCTAssertEqual(changed.words(in: "六位", final: false), "六位")
  }
}
