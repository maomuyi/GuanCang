import XCTest

final class Flow: XCTestCase {
  @MainActor func testFeedback() throws {
    let app = XCUIApplication()
    app.launchEnvironment["WK_TEST"] = "1"
    continueAfterFailure = false
    app.launch()
    if app.buttons["进入首页"].waitForExistence(timeout: 2) { app.buttons["进入首页"].tap() }
    XCTAssertTrue(app.buttons["card0"].waitForExistence(timeout: 5))
    let shot = XCTAttachment(screenshot: app.screenshot())
    shot.name = "首页"
    shot.lifetime = .keepAlways
    add(shot)
    app.buttons["card0"].tap()
    app.buttons["写反馈"].firstMatch.tap()
    let note = "Native" + UUID().uuidString.prefix(6)
    let field = app.descendants(matching: .any)["ideaNote"].firstMatch
    XCTAssertTrue(field.waitForExistence(timeout: 4))
    app.buttons["添加附件"].tap()
    XCTAssertTrue(app.buttons["录音"].isHittable)
    XCTAssertTrue(app.buttons["文件"].isHittable)
    app.terminate()
    app.launch()
    app.buttons["card0"].tap()
    app.buttons["写反馈"].firstMatch.tap()
    XCTAssertTrue(field.waitForExistence(timeout: 4))
    let form = XCTAttachment(screenshot: app.screenshot())
    form.name = "反馈"
    form.lifetime = .keepAlways
    add(form)
    field.tap()
    field.typeText(String(note))
    app.navigationBars.buttons.firstMatch.tap()
    app.buttons["写反馈"].firstMatch.tap()
    XCTAssertTrue(field.waitForExistence(timeout: 3))
    XCTAssertTrue(String(describing: field.value).contains(note))
    app.buttons["提交反馈"].tap()
    let record = app.buttons.matching(NSPredicate(format: "label CONTAINS %@", String(note))).firstMatch
    XCTAssertTrue(record.waitForExistence(timeout: 8), app.debugDescription)
    XCTAssertTrue(app.navigationBars["我的反馈"].exists)
    app.buttons["刷新"].tap()
    record.tap()
    app.buttons["撤回"].firstMatch.tap()
    app.buttons["确认"].tap()
    XCTAssertTrue(record.waitForExistence(timeout: 4))
    app.buttons["ideas-已提交"].tap()
    XCTAssertTrue(record.waitForNonExistence(timeout: 4), app.debugDescription)
  }

  @MainActor func testReservation() {
    continueAfterFailure = false
    let app = XCUIApplication()
    app.launchEnvironment["WK_TEST"] = "1"
    app.launch()
    if app.buttons["进入首页"].waitForExistence(timeout: 1) { app.buttons["进入首页"].tap() }
    app.swipeUp()
    app.buttons["card2"].tap()
    app.buttons["预约体验"].tap()
    let email = app.textFields.firstMatch
    email.tap()
    let address = "review" + UUID().uuidString.prefix(6).lowercased() + "@example.org"
    email.typeText(address)
    app.buttons["确认预约"].tap()
    XCTAssertTrue(app.navigationBars["我的反馈"].waitForExistence(timeout: 8))
    let reservation = app.buttons.matching(NSPredicate(format: "label CONTAINS %@", "希望参加体验")).firstMatch
    XCTAssertTrue(reservation.waitForExistence(timeout: 4))
    let originalID = reservation.identifier
    XCTAssertTrue(originalID.hasPrefix("record-"))
    app.navigationBars.buttons.firstMatch.tap()
    app.buttons["预约体验"].tap()
    email.tap()
    if email.value as? String != address { email.typeText(address) }
    app.buttons["确认预约"].tap()
    XCTAssertTrue(app.navigationBars["我的反馈"].waitForExistence(timeout: 8))
    XCTAssertTrue(reservation.waitForExistence(timeout: 4))
    XCTAssertEqual(reservation.identifier, originalID)
    reservation.tap()
    XCTAssertTrue(app.staticTexts[address].waitForExistence(timeout: 4))
    app.buttons["撤回"].firstMatch.tap()
    app.buttons["确认"].tap()
    app.buttons["ideas-已提交"].tap()
    XCTAssertTrue(app.staticTexts[address].waitForNonExistence(timeout: 4), app.debugDescription)
  }

  @MainActor func testDeepLink() {
    continueAfterFailure = false
    let app = XCUIApplication()
    app.launchEnvironment["WK_TEST"] = "1"
    app.launch()
    app.open(URL(string: "wukongstudio://product/1")!)
    let spring = XCUIApplication(bundleIdentifier: "com.apple.springboard")
    let confirm = spring.buttons.matching(NSPredicate(format: "label IN %@", ["打开", "Open"]))
      .firstMatch
    if confirm.waitForExistence(timeout: 2) { confirm.tap() }
    XCTAssertTrue(app.staticTexts["观市"].waitForExistence(timeout: 5))
    XCTAssertTrue(app.buttons["写反馈"].firstMatch.isHittable)
    let shot = XCTAttachment(screenshot: app.screenshot())
    shot.name = "专题"
    shot.lifetime = .keepAlways
    add(shot)
    app.buttons["写反馈"].firstMatch.tap()
    XCTAssertTrue(app.textFields["ideaNote"].waitForExistence(timeout: 3))
    XCTAssertFalse(app.buttons["提交反馈"].isEnabled)
    let editor = XCTAttachment(screenshot: app.screenshot())
    editor.name = "反馈抽屉"
    editor.lifetime = .keepAlways
    add(editor)
    XCTAssertTrue(
      app.buttons["产品"].value as? String == "观市",
      app.debugDescription
    )
  }

  @MainActor func testLargeType() {
    continueAfterFailure = false
    let app = XCUIApplication()
    app.launchEnvironment["WK_TEST"] = "1"
    app.launchArguments = [
      "-UIPreferredContentSizeCategoryName", "UICTContentSizeCategoryAccessibilityL",
    ]
    app.launch()
    if app.buttons["进入首页"].waitForExistence(timeout: 1) { app.buttons["进入首页"].tap() }
    XCTAssertTrue(app.buttons["个人中心"].waitForExistence(timeout: 4))
    func capture(_ name: String) {
      let shot = XCTAttachment(screenshot: app.screenshot())
      shot.name = name
      shot.lifetime = .keepAlways
      add(shot)
    }
    capture("大字首页")
    app.buttons["card0"].tap()
    XCTAssertTrue(app.buttons["写反馈"].firstMatch.waitForExistence(timeout: 3))
    capture("大字专题")
    app.buttons["写反馈"].firstMatch.tap()
    XCTAssertTrue(app.buttons["添加附件"].waitForExistence(timeout: 3))
    capture("大字反馈")
    app.swipeUp()
    XCTAssertTrue(app.buttons["提交反馈"].isHittable)
  }

  @MainActor func testProfileAndAnonymousDraft() {
    continueAfterFailure = false
    let app = XCUIApplication()
    app.launchEnvironment["WK_TEST"] = "1"
    app.launch()
    func capture(_ name: String) {
      let shot = XCTAttachment(screenshot: app.screenshot())
      shot.name = name
      shot.lifetime = .keepAlways
      add(shot)
    }
    if app.buttons["进入首页"].waitForExistence(timeout: 1) { app.buttons["进入首页"].tap() }
    capture("Home")
    app.buttons["个人中心"].tap()
    XCTAssertTrue(app.buttons["个人资料"].waitForExistence(timeout: 4))
    capture("Center")
    for (title, image) in [("我的反馈", "Mine"), ("最近更新", "Updates"), ("隐私与使用说明", "Privacy"), ("关于悟空造物", "About")] {
      app.buttons[title].firstMatch.tap()
      XCTAssertTrue(app.navigationBars[title].waitForExistence(timeout: 5))
      capture(image)
      app.navigationBars.buttons.firstMatch.tap()
    }
    app.buttons["个人资料"].tap()
    let field = app.textFields["输入昵称"]
    XCTAssertTrue(field.waitForExistence(timeout: 4))
    if (field.value as? String) == "输入昵称" || (field.value as? String ?? "").isEmpty {
      field.tap()
      field.typeText("Mia")
    }
    let name = field.value as? String
    app.buttons["保存"].tap()
    app.buttons["个人资料"].tap()
    XCTAssertTrue(field.waitForExistence(timeout: 4))
    XCTAssertEqual(field.value as? String, name)
    capture("Profile")
    app.buttons["取消"].tap()
    app.navigationBars.buttons.firstMatch.tap()
    app.buttons["card0"].tap()
    app.buttons["写反馈"].firstMatch.tap()
    app.buttons["谁可以看"].tap()
    app.buttons["公开反馈"].tap()
    let anonymous = app.buttons["匿名发布"]
    XCTAssertTrue(anonymous.waitForExistence(timeout: 4))
    XCTAssertFalse(field.exists)
    capture("Composer")
    if anonymous.value as? String == "未选" { anonymous.tap() }
    XCTAssertEqual(anonymous.value as? String, "已选")
    capture("Anonymous")
  }

  @MainActor func testPublicComment() {
    continueAfterFailure = false
    let app = XCUIApplication()
    app.launchEnvironment["WK_TEST"] = "1"
    app.launch()
    if app.buttons["进入首页"].waitForExistence(timeout: 1) { app.buttons["进入首页"].tap() }
    app.buttons["card0"].tap()
    let detail = XCTAttachment(screenshot: app.screenshot())
    detail.name = "新版详情"
    detail.lifetime = .keepAlways
    add(detail)
    app.buttons["反馈"].tap()
    app.buttons["写反馈"].firstMatch.tap()
    app.buttons["谁可以看"].tap()
    app.buttons["公开反馈"].tap()
    let input = app.textFields["ideaNote"]
    XCTAssertTrue(input.waitForExistence(timeout: 4), app.debugDescription)
    input.tap()
    let note = "Public" + UUID().uuidString.prefix(6)
    input.typeText(String(note))
    app.buttons["更多操作"].tap()
    app.buttons["保存草稿"].tap()
    let draft = app.buttons.matching(NSPredicate(format: "label CONTAINS %@", String(note))).firstMatch
    XCTAssertTrue(draft.waitForExistence(timeout: 5))
    draft.tap()
    app.buttons["继续写"].tap()
    XCTAssertTrue(app.textFields["ideaNote"].waitForExistence(timeout: 5))
    XCTAssertTrue(String(describing: app.textFields["ideaNote"].value).contains(note))
    app.buttons["提交公开反馈"].tap()
    let row = app.buttons.matching(NSPredicate(format: "label CONTAINS %@", String(note))).firstMatch
    app.buttons["ideas-已提交"].tap()
    XCTAssertTrue(row.waitForExistence(timeout: 7), app.debugDescription)
    row.tap()
    app.buttons["删除反馈"].firstMatch.tap()
    app.buttons["确认"].tap()
    XCTAssertTrue(row.waitForNonExistence(timeout: 5))
  }

  @MainActor func testPreviewAndRelated() {
    continueAfterFailure = false
    let app = XCUIApplication()
    app.launchEnvironment["WK_TEST"] = "1"
    app.launch()
    if app.buttons["进入首页"].waitForExistence(timeout: 1) { app.buttons["进入首页"].tap() }
    app.buttons["card1"].tap()
    let first = app.buttons["preview-0"]
    XCTAssertTrue(first.waitForExistence(timeout: 4), app.debugDescription)
    let shot = XCTAttachment(screenshot: app.screenshot())
    shot.name = "产品预览"
    shot.lifetime = .keepAlways
    add(shot)
    first.tap()
    app.buttons["关闭"].tap()
    app.swipeUp()
    app.buttons.matching(NSPredicate(format: "label CONTAINS %@", "朵怡")).firstMatch.tap()
    XCTAssertTrue(app.staticTexts["朵怡"].waitForExistence(timeout: 4))
  }

  @MainActor func testWorkshop() throws {
    continueAfterFailure = false
    let app = XCUIApplication()
    app.launchEnvironment["WK_TEST"] = "1"
    app.launch()
    if app.buttons["进入首页"].waitForExistence(timeout: 1) { app.buttons["进入首页"].tap() }
    app.buttons["即将推出"].tap()
    XCTAssertFalse(app.buttons["card0"].exists)
    XCTAssertFalse(app.buttons["补充反馈"].exists)
    app.buttons["编辑推荐"].tap()
    XCTAssertTrue(app.buttons["card0"].exists)
  }
}
