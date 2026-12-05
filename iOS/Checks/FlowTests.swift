import XCTest

final class FlowTests: XCTestCase {
  @MainActor func testFirstVisit() {
    continueAfterFailure = false
    let app = XCUIApplication()
    app.launch()
    func tap(_ id: String) {
      let b = app.buttons[id].firstMatch
      XCTAssertTrue(b.waitForExistence(timeout: 6))
      b.tap()
    }
    tap("todayPosition")
    XCTAssertTrue(app.staticTexts["买入成本"].waitForExistence(timeout: 4))
    let detail = XCTAttachment(screenshot: XCUIScreen.main.screenshot())
    detail.name = "PositionDetail"
    detail.lifetime = .keepAlways
    add(detail)
    let chart = app.descendants(matching: .any).matching(NSPredicate(format: "label == '走势'"))
      .firstMatch
    XCTAssertTrue(chart.waitForExistence(timeout: 4))
    let start = chart.coordinate(withNormalizedOffset: CGVector(dx: 0.25, dy: 0.4))
    start.press(forDuration: 0.15, thenDragTo: start.withOffset(CGVector(dx: 85, dy: 0)))
    XCTAssertTrue(app.staticTexts["今日价差"].waitForExistence(timeout: 4))
    app.navigationBars.buttons.firstMatch.tap()
    tap("studio")
    tap("行情与核对")
    XCTAssertTrue(app.staticTexts["行情截点"].waitForExistence(timeout: 4))
    app.navigationBars.buttons.firstMatch.tap()
    tap("完成")
    tap("持仓")
    tap("quickEntry")
    let field = app.textFields.firstMatch
    field.tap()
    field.typeText("Draft")
    tap("取消")
    tap("继续填写")
    XCTAssertEqual(field.value as? String, "Draft")
    tap("取消")
    tap("放弃填写")
    XCTAssertTrue(app.buttons["quickEntry"].waitForExistence(timeout: 5))
  }
  @MainActor func testShortcuts() {
    continueAfterFailure = false
    let app = XCUIApplication()
    app.launch()
    func tap(_ id: String) {
      let button = app.buttons[id].firstMatch
      XCTAssertTrue(button.waitForExistence(timeout: 5))
      button.tap()
    }
    func shot(_ name: String) {
      let image = XCTAttachment(screenshot: XCUIScreen.main.screenshot())
      image.name = name
      image.lifetime = .keepAlways
      add(image)
    }
    tap("持仓")
    shot("Holdings")
    tap("quickEntry")
    tap("取消")
    for title in ["资产账本", "投资年册"] {
      tap(title)
      app.navigationBars.buttons.firstMatch.tap()
    }
    tap("策略")
    shot("Strategy")
    for title in ["复盘手记", "提醒"] {
      tap(title)
      app.navigationBars.buttons.firstMatch.tap()
    }
    tap("今日")
    shot("Today")
    tap("studio")
    XCTAssertTrue(app.buttons["备份与恢复"].waitForExistence(timeout: 5))
  }

  @MainActor func testStrategyReadingOrder() {
    continueAfterFailure = false
    let app = XCUIApplication()
    app.launch()
    app.buttons["策略"].firstMatch.tap()
    func shot(_ name: String) {
      let a = XCTAttachment(screenshot: XCUIScreen.main.screenshot())
      a.name = name
      a.lifetime = .keepAlways
      add(a)
    }
    func align(_ label: String) {
      let element = app.staticTexts[label].firstMatch
      XCTAssertTrue(element.waitForExistence(timeout: 4), label)
      for _ in 0..<4 {
        let distance = (element.frame.minY - app.frame.minY) / app.frame.height - 0.19
        if abs(distance) < 0.05 { break }
        let start = distance > 0 ? 0.77 : 0.28
        let a = app.coordinate(withNormalizedOffset: CGVector(dx: 0.045, dy: start))
        let b = app.coordinate(
          withNormalizedOffset: CGVector(dx: 0.045, dy: start - min(0.48, max(-0.45, distance))))
        a.press(forDuration: 0.08, thenDragTo: b, withVelocity: .slow, thenHoldForDuration: 0.22)
      }
    }
    XCTAssertTrue(app.buttons["planDesk"].waitForExistence(timeout: 4))
    shot("Strategy")
    align("执行规则")
    shot("Rules")
    align("磐石与标普 500")
    shot("Study")
    app.buttons["回撤曲线"].firstMatch.tap()
    XCTAssertTrue(app.staticTexts["磐石 · 最大回撤"].waitForExistence(timeout: 4))
    align("磐石与标普 500")
    shot("RiskCurve")
    XCTAssertTrue(app.buttons["回撤曲线"].firstMatch.isSelected)
    app.buttons["收益曲线"].firstMatch.tap()
    XCTAssertTrue(app.buttons["5 年"].firstMatch.isSelected)
    app.buttons["收益与费用明细"].firstMatch.tap()
    align("期末金额")
    shot("Results")
    align("滚动一年")
    shot("Rolling")
    app.buttons["费用敏感性"].firstMatch.tap()
    app.swipeUp()
    shot("Costs")
  }
  @MainActor func testPagesAndStudy() {
    continueAfterFailure = false
    let app = XCUIApplication()
    app.launch()
    func tap(_ name: String) {
      let b = app.buttons[name].firstMatch
      XCTAssertTrue(b.waitForExistence(timeout: 5), name)
      b.tap()
    }
    func shot(_ n: String) {
      let a = XCTAttachment(screenshot: XCUIScreen.main.screenshot())
      a.name = n
      a.lifetime = .keepAlways
      add(a)
    }
    XCTAssertTrue(app.staticTexts["我的资产"].waitForExistence(timeout: 6))
    shot("Today")
    tap("持仓")
    shot("Holdings")
    tap("今年以来")
    XCTAssertTrue(app.buttons["今年以来"].firstMatch.isSelected)
    tap("全部")
    tap("查看调仓历史")
    shot("Trades")
    app.navigationBars.buttons.firstMatch.tap()
    tap("策略")
    shot("Strategy")
    tap("planDesk")
    shot("Plan")
    tap("4 手")
    XCTAssertTrue(app.staticTexts["第 2 档触发价待确认"].exists)
    tap("按本档所需预算推演")
    XCTAssertTrue(app.staticTexts["预算已足，仍待确认触发价"].exists)
    tap("8 手")
    XCTAssertTrue(app.staticTexts["第 3 档触发价待确认"].exists)
    tap("12 手")
    XCTAssertTrue(app.staticTexts["已到 12 手上限，暂停加仓"].exists)
    tap("还原条件")
    tap("到观察价")
    XCTAssertTrue(app.staticTexts["复核 BTC 价格"].exists)
    tap("按 $72,000 推演")
    XCTAssertTrue(app.staticTexts["还需下跌 16.67%"].exists)
    tap("按本档所需预算推演")
    XCTAssertTrue(app.staticTexts["价格和预算已满足，仍需人工复核"].exists)
    app.navigationBars.buttons.firstMatch.tap()
    app.swipeUp()
    shot("Rules")
    tap("5 年")
    app.swipeUp()
    shot("Study")
    tap("3 年")
    tap("10 年")
    tap("收益与费用明细")
    tap("图表选段")
    tap("十年全期")
    app.swipeUp()
    shot("Results")
    tap("费用敏感性")
    let fee = app.sliders["单边费用基点"]
    app.swipeUp()
    let previous = fee.value as? String
    fee.adjust(toNormalizedSliderPosition: 0.5)
    XCTAssertNotEqual(fee.value as? String, previous)
    shot("Costs")
    tap("worstYear")
    XCTAssertTrue(app.buttons["1 年"].firstMatch.isSelected)
  }

  @MainActor func testLockedStart() {
    let app = XCUIApplication()
    app.launchArguments = ["-deviceLock", "YES", "-openingMotion", "NO"]
    app.launch()
    XCTAssertTrue(app.buttons["验证身份"].waitForExistence(timeout: 6))
    XCTAssertFalse(app.buttons["studio"].exists)
    let a = XCTAttachment(screenshot: XCUIScreen.main.screenshot())
    a.name = "Lock"
    a.lifetime = .keepAlways
    add(a)
    app.terminate()
  }
  @MainActor func testRefresh() {
    let app = XCUIApplication()
    app.launch()
    app.buttons["dataDetails"].tap()
    XCTAssertFalse(app.buttons["账户回报"].exists)
    let snapshot = XCTAttachment(screenshot: XCUIScreen.main.screenshot())
    snapshot.name = "DataStatus"
    snapshot.lifetime = .keepAlways
    add(snapshot)
    app.buttons["重新核对行情与账本"].tap()
    XCTAssertTrue(
      app.staticTexts.matching(NSPredicate(format: "label CONTAINS '暂无更新报价'")).firstMatch
        .waitForExistence(timeout: 4))
  }
  @MainActor func testLocalTools() {
    continueAfterFailure = false
    let app = XCUIApplication()
    app.launch()
    func tap(_ name: String) {
      let b = app.buttons[name].firstMatch
      XCTAssertTrue(b.waitForExistence(timeout: 5), name)
      b.tap()
    }
    func snap(_ n: String) {
      let a = XCTAttachment(screenshot: XCUIScreen.main.screenshot())
      a.name = n
      a.lifetime = .keepAlways
      add(a)
    }
    tap("studio")
    for (name, shot) in [
      ("策略与复盘提醒", "Alerts"), ("桌面小组件", "Desk"), ("备份与恢复", "Backup"), ("资产账本与导入", "Books"),
    ] {
      tap(name)
      snap(shot)
      if shot != "Books" { app.navigationBars.buttons.firstMatch.tap() }
    }
    tap("手动记一笔")
    let name = "QA" + String(UUID().uuidString.prefix(6))
    app.textFields.firstMatch.tap()
    app.textFields.firstMatch.typeText(name)
    let field = app.textFields.element(boundBy: 1)
    field.tap()
    field.typeText("123")
    tap("存入待对账")
    let row = app.staticTexts[name].firstMatch
    XCTAssertTrue(row.waitForExistence(timeout: 5))
    tap("管理")
    let cell = app.cells.containing(.staticText, identifier: name).firstMatch
    cell.buttons["删除流水"].tap()
    tap("删除")
    XCTAssertFalse(row.waitForExistence(timeout: 1))
  }

  @MainActor func testSharePreview() {
    let app = XCUIApplication()
    app.launch()
    app.buttons["studio"].tap()
    app.buttons["投资年册"].tap()
    app.buttons["制作长图"].tap()
    XCTAssertTrue(app.buttons["分享"].waitForExistence(timeout: 5))
    let amount = app.switches["在图中显示金额"]
    amount.tap()
    amount.tap()
    let inscription = app.textFields.firstMatch
    if inscription.exists {
      inscription.tap()
      inscription.typeText("2026")
      if app.buttons["完成"].exists { app.buttons["完成"].firstMatch.tap() }
    }
    XCTAssertTrue(app.buttons["分享"].wait(for: \.isEnabled, toEqual: true, timeout: 6))
    app.buttons["分享"].tap()
    let sheet = app.otherElements["ActivityListView"]
    _ = sheet.waitForExistence(timeout: 3)
    let a = XCTAttachment(screenshot: XCUIScreen.main.screenshot())
    a.name = "ShareSheet"
    a.lifetime = .keepAlways
    add(a)
  }

  @MainActor func testAnnual() {
    continueAfterFailure = false
    let app = XCUIApplication()
    app.launchArguments = ["-captureEdition"]
    app.launch()
    func tap(_ label: String) {
      let b = app.buttons[label].firstMatch
      XCTAssertTrue(b.waitForExistence(timeout: 6), label)
      b.tap()
    }
    func snap(_ name: String) {
      let a = XCTAttachment(screenshot: XCUIScreen.main.screenshot())
      a.name = name
      a.lifetime = .keepAlways
      add(a)
    }
    tap("studio")
    tap("投资年册")
    XCTAssertTrue(app.buttons["制作长图"].waitForExistence(timeout: 5))
    snap("Year")
    tap("制作长图")
    XCTAssertTrue(app.buttons["存到文件"].waitForExistence(timeout: 6))
    snap("Print")
    tap("松墨")
    XCTAssertTrue(app.buttons["存到文件"].waitForExistence(timeout: 6))
    app.navigationBars.buttons.firstMatch.tap()
    tap("periodMenu")
    app.buttons.matching(NSPredicate(format: "label CONTAINS '12 月'")).firstMatch.tap()
    snap("Month")
    tap("制作长图")
    XCTAssertTrue(app.buttons["存到文件"].waitForExistence(timeout: 5))
    app.navigationBars.buttons.firstMatch.tap()
    tap("里程碑")
    snap("Marks")
    app.buttons.matching(NSPredicate(format: "label CONTAINS '周年'")).firstMatch.tap()
    XCTAssertTrue(app.buttons["存到文件"].waitForExistence(timeout: 5))
    snap("Card")
    tap("存到文件")
    let cancel = app.buttons.matching(NSPredicate(format: "label == '取消' OR label == 'Cancel'"))
      .firstMatch
    _ = cancel.waitForExistence(timeout: 4)
    snap("Files")
    if cancel.exists { cancel.tap() }
  }

  @MainActor func testLongHistoryScrolling() {
    let app = XCUIApplication()
    app.launch()
    app.buttons.matching(NSPredicate(format: "label == '持仓'")).firstMatch.tap()
    XCTAssertTrue(app.sliders.firstMatch.waitForExistence(timeout: 5))
    app.scrollViews.firstMatch.swipeUp()
    app.buttons["历史配置与目标偏离"].firstMatch.tap()
    app.buttons["建仓以来"].tap()
    let options = XCTMeasureOptions()
    options.iterationCount = 3
    measure(metrics: [XCTOSSignpostMetric.scrollingAndDecelerationMetric], options: options) {
      app.swipeDown(velocity: .slow)
      app.swipeUp(velocity: .slow)
    }
  }

  @MainActor func testChartGesturesAndHistoryContinuity() {
    continueAfterFailure = false
    let app = XCUIApplication()
    app.launch()
    app.buttons["分时"].firstMatch.tap()
    let chart = app.descendants(matching: .any).matching(NSPredicate(format: "label == '走势'"))
      .firstMatch
    XCTAssertTrue(chart.waitForExistence(timeout: 5))
    let marketY = chart.frame.minY
    let before = chart.frame
    let start = chart.coordinate(withNormalizedOffset: CGVector(dx: 0.18, dy: 0.35))
    start.press(
      forDuration: 0.1,
      thenDragTo: chart.coordinate(withNormalizedOffset: CGVector(dx: 0.85, dy: 0.35)),
      withVelocity: .slow, thenHoldForDuration: 1)
    XCTAssertEqual(chart.frame.minY, before.minY, accuracy: 1)
    let origin = app.coordinate(withNormalizedOffset: .zero)
    let verticalStart = origin.withOffset(CGVector(dx: before.midX, dy: before.minY + 20))
    verticalStart.press(
      forDuration: 0.05,
      thenDragTo: origin.withOffset(CGVector(dx: before.midX, dy: before.minY - 115)))
    let afterScroll = XCTAttachment(screenshot: app.screenshot())
    afterScroll.name = "AfterScroll"
    afterScroll.lifetime = .keepAlways
    add(afterScroll)
    // The chart can leave the accessibility viewport after scrolling.
    XCTAssertLessThanOrEqual(chart.frame.minY, marketY)
    app.swipeDown()
    XCTAssertGreaterThan(chart.frame.minY, before.minY + 10)
    app.buttons.matching(NSPredicate(format: "label == '持仓'")).firstMatch.tap()
    app.swipeUp()
    let slider = app.sliders.firstMatch
    slider.adjust(toNormalizedSliderPosition: 0.35)
    let selected = slider.value as? String
    XCTAssertNotNil(selected)
    app.swipeUp()
    app.buttons["历史配置与目标偏离"].firstMatch.tap()
    app.buttons["1 年"].tap()
    XCTAssertEqual(slider.value as? String, selected)
    app.buttons["建仓以来"].tap()
    app.buttons["90 日"].tap()
    XCTAssertEqual(slider.value as? String, selected)
  }

  @MainActor func testHistoryAndValuation() {
    continueAfterFailure = false
    let app = XCUIApplication()
    app.launch()
    app.buttons["dataDetails"].tap()
    XCTAssertTrue(app.staticTexts["行情截点"].exists)
    XCTAssertFalse(
      app.buttons.matching(NSPredicate(format: "label CONTAINS '示例'")).firstMatch.exists)
    app.buttons["完成"].tap()
    app.buttons["收益率"].firstMatch.tap()
    app.buttons["historyRange"].tap()
    app.buttons["1 日"].firstMatch.tap()
    XCTAssertTrue(app.buttons["historyRange"].label.contains("1 日"))
    let shot = XCTAttachment(screenshot: XCUIScreen.main.screenshot())
    shot.name = "History"
    shot.lifetime = .keepAlways
    add(shot)
    XCTAssertTrue(
      app.staticTexts.matching(NSPredicate(format: "label CONTAINS '561.15'")).firstMatch.exists)
  }

  @MainActor func testPositionsAndOrderStates() {
    continueAfterFailure = false
    let app = XCUIApplication()
    app.launchArguments.append("-exerciseOrderStates")
    app.launch()
    func match(_ label: String) -> XCUIElement {
      app.descendants(matching: .any).matching(NSPredicate(format: "label CONTAINS %@", label))
        .firstMatch
    }
    func capture(_ name: String) {
      let attachment = XCTAttachment(screenshot: XCUIScreen.main.screenshot())
      attachment.name = name
      attachment.lifetime = .keepAlways
      add(attachment)
    }
    app.buttons.matching(NSPredicate(format: "label == '持仓'")).firstMatch.tap()
    app.swipeUp()
    let slider = app.sliders.firstMatch
    if slider.frame.maxY > app.frame.height * 0.82 {
      let start = app.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.72))
      start.press(
        forDuration: 0.05, thenDragTo: start.withOffset(CGVector(dx: 0, dy: -160)),
        withVelocity: .slow, thenHoldForDuration: 0.15)
    }
    slider.adjust(toNormalizedSliderPosition: 0.4)
    match("查看当日持仓").tap()
    app.otherElements["historicalPositions"].buttons["按账户"].tap()
    XCTAssertTrue(match("数字资产账户").exists)
    capture("Accounts")
    app.buttons.matching(NSPredicate(format: "label == '策略'")).firstMatch.tap()
    app.swipeUp()
    match("订单状态测试").tap()
    let picker = app.buttons.matching(NSPredicate(format: "label CONTAINS '条件、'")).firstMatch
    picker.tap()
    app.buttons["仓位已满"].firstMatch.tap()
    XCTAssertTrue(match("暂停加仓").exists)
    picker.tap()
    app.buttons["部分成交"].firstMatch.tap()
    XCTAssertTrue(match("另有 2 手在挂").exists)
    app.swipeDown()
    capture("Receipt")
  }

  @MainActor func testThemeAndDate() {
    continueAfterFailure = false
    let app = XCUIApplication()
    app.launch()
    app.buttons["appearance"].tap()
    app.buttons["深色"].firstMatch.tap()
    app.buttons["appearance"].tap()
    app.buttons["跟随系统"].firstMatch.tap()
    app.buttons["持仓"].firstMatch.tap()
    app.datePickers["replayDate"].tap()
    app.buttons.matching(NSPredicate(format: "label CONTAINS '12月3日'")).firstMatch.tap()
    let history = app.staticTexts["历史配置"]
    if !history.isHittable {
      app.coordinate(withNormalizedOffset: CGVector(dx: 0.04, dy: 0.72)).tap()
    }
    XCTAssertTrue(history.waitForExistence(timeout: 3))
    XCTAssertTrue(app.staticTexts["当日净值"].exists)
    XCTAssertTrue(app.staticTexts["截至当日累计盈亏"].exists)
    XCTAssertTrue(app.staticTexts["$107,303.85"].exists)
    let image = XCTAttachment(screenshot: XCUIScreen.main.screenshot())
    image.name = "Replay"
    image.lifetime = .keepAlways
    add(image)
    app.buttons["回到最新"].tap()
    XCTAssertTrue(app.staticTexts["当前配置"].exists)
  }

  @MainActor func testExplorerAndRules() {
    continueAfterFailure = false
    let app = XCUIApplication()
    app.launch()
    func capture(_ name: String) {
      let shot = XCTAttachment(screenshot: XCUIScreen.main.screenshot())
      shot.name = name
      shot.lifetime = .keepAlways
      add(shot)
    }
    app.buttons["收益率"].firstMatch.tap()
    app.buttons["referenceMarket"].tap()
    app.buttons["黄金"].firstMatch.tap()
    XCTAssertTrue(app.buttons["referenceMarket"].label.contains("黄金"))
    capture("Benchmark")
    app.buttons["净值"].tap()
    app.buttons["全屏图表"].firstMatch.tap()
    let plot = app.descendants(matching: .any).matching(NSPredicate(format: "label == '走势'"))
      .firstMatch
    plot.pinch(withScale: 2.3, velocity: 2)
    XCTAssertTrue(app.sliders["历史位置"].waitForExistence(timeout: 3))
    app.buttons["还原"].tap()
    app.buttons["放大"].tap()
    XCTAssertTrue(app.sliders["历史位置"].exists)
    app.buttons["平移"].tap()
    app.sliders["历史位置"].adjust(toNormalizedSliderPosition: 0.2)
    capture("Zoom")
    app.buttons["还原"].tap()
    app.buttons["完成"].tap()
    app.buttons["标的 K 线"].tap()
    app.buttons["持仓"].firstMatch.tap()
    XCTAssertTrue(app.datePickers["replayDate"].exists)
    app.buttons["具体标的"].tap()
    XCTAssertTrue(app.staticTexts["标普 500 ETF"].firstMatch.exists)
    capture("Targets")
    app.buttons["策略"].firstMatch.tap()
    app.swipeUp()
    app.swipeUp()
    app.buttons["配置与调仓明细"].firstMatch.tap()
    XCTAssertTrue(app.staticTexts["调仓规则"].exists)
    capture("Rules")
  }

  @MainActor func testStudio() {
    continueAfterFailure = false
    let app = XCUIApplication()
    app.launch()
    func tap(_ label: String) {
      let button = app.buttons[label].firstMatch
      XCTAssertTrue(button.waitForExistence(timeout: 5), label)
      button.tap()
    }
    func shot(_ name: String) {
      let image = XCTAttachment(screenshot: XCUIScreen.main.screenshot())
      image.name = name
      image.lifetime = .keepAlways
      add(image)
    }
    tap("studio")
    XCTAssertTrue(app.buttons["初识观仓"].waitForExistence(timeout: 4))
    shot("Studio")
    tap("初识观仓")
    XCTAssertTrue(app.buttons["去看策略"].waitForExistence(timeout: 4))
    shot("Guide")
    tap("去看策略")
    XCTAssertTrue(app.staticTexts["磐石阶梯"].firstMatch.waitForExistence(timeout: 4))
    tap("recordDecision")
    XCTAssertTrue(app.textViews.firstMatch.waitForExistence(timeout: 5))
    XCTAssertTrue((app.textViews.firstMatch.value as? String)?.contains("磐石阶梯") == true)
    shot("Decision")
    tap("取消")
    tap("studio")
    app.swipeUp()
    tap("暂时遮住账户")
    tap("reveal")
    tap("studio")
    tap("复盘手记")
    XCTAssertTrue(app.buttons["写手记"].waitForExistence(timeout: 4))
    XCUIDevice.shared.press(.home)
    app.activate()
    XCTAssertTrue(app.buttons["写手记"].waitForExistence(timeout: 4))
    shot("Journal")
    tap("写手记")
    let editor = app.textViews.firstMatch
    editor.tap()
    let token = "QA-" + UUID().uuidString
    editor.typeText(token)
    tap("保存")
    app.terminate()
    app.launch()
    tap("studio")
    tap("复盘手记")
    let row = app.buttons.matching(NSPredicate(format: "label CONTAINS %@", token)).firstMatch
    XCTAssertTrue(row.waitForExistence(timeout: 5))
    row.swipeLeft()
    tap("删除")
    app.buttons.matching(identifier: "删除").firstMatch.tap()
    XCTAssertFalse(row.waitForExistence(timeout: 1))
  }

  @MainActor func testNotes() {
    let app = XCUIApplication()
    app.launch()
    for (tab, seal) in [("今日", "收笔"), ("持仓", "流年"), ("策略", "守约")] {
      app.buttons[tab].firstMatch.tap()
      if tab == "策略" { app.buttons["仓位与预算"].firstMatch.tap() }
      let note = app.descendants(matching: .any)["note-" + seal]
      XCTAssertTrue(note.waitForExistence(timeout: 4))
      for _ in 0..<12 {
        let y = note.frame.midY / app.frame.height
        if note.isHittable && y > 0.14 && y < 0.84 { break }
        let distance = min(0.44, max(-0.44, y - 0.5))
        let start = app.coordinate(
          withNormalizedOffset: CGVector(dx: 0.49, dy: distance > 0 ? 0.73 : 0.27))
        start.press(
          forDuration: 0.08,
          thenDragTo: start.withOffset(CGVector(dx: 0, dy: -distance * app.frame.height)),
          withVelocity: .slow, thenHoldForDuration: 0.2)
      }
      XCTAssertTrue(note.isHittable)
      let shot = XCTAttachment(screenshot: XCUIScreen.main.screenshot())
      shot.name = seal
      shot.lifetime = .keepAlways
      add(shot)
    }
  }

  @MainActor func testContributionTable() {
    let app = XCUIApplication()
    app.launch()
    app.swipeUp()
    XCTAssertTrue(app.staticTexts["盈亏贡献"].waitForExistence(timeout: 4))
    let shot = XCTAttachment(screenshot: XCUIScreen.main.screenshot())
    shot.name = "Contribution"
    shot.lifetime = .keepAlways
    add(shot)
  }

  @MainActor func testPortfolio() {
    continueAfterFailure = false
    let app = XCUIApplication()
    app.launchArguments = ["-AppleLanguages", "(zh-Hans)", "-AppleLocale", "zh_CN"]
    app.launch()
    func element(_ label: String) -> XCUIElement {
      app.descendants(matching: .any).matching(NSPredicate(format: "label CONTAINS %@", label))
        .firstMatch
    }
    func tap(_ label: String) {
      let target = element(label)
      XCTAssertTrue(target.waitForExistence(timeout: 5), label)
      target.tap()
    }
    func capture(_ name: String) {
      let shot = XCTAttachment(screenshot: XCUIScreen.main.screenshot())
      shot.name = name
      shot.lifetime = .keepAlways
      add(shot)
    }
    XCTAssertTrue(element("561.15").waitForExistence(timeout: 8))
    func inspectCurve(_ index: Int = 0) {
      let plot = app.descendants(matching: .any).matching(NSPredicate(format: "label == '走势'"))
        .element(boundBy: index)
      let start = plot.coordinate(withNormalizedOffset: CGVector(dx: 0.18, dy: 0.3))
      let end = plot.coordinate(withNormalizedOffset: CGVector(dx: 0.78, dy: 0.3))
      start.press(forDuration: 0.15, thenDragTo: end, withVelocity: .slow, thenHoldForDuration: 0.8)
    }
    capture("Today")
    let metric = app.buttons["marketMetric"]
    let initial = metric.label
    metric.tap()
    XCTAssertNotEqual(metric.label, initial)
    metric.tap()
    XCTAssertEqual(metric.label, initial)
    app.buttons["分时"].firstMatch.tap()
    inspectCurve()
    app.swipeDown()
    app.swipeDown()
    XCTAssertTrue(element("561.15").exists)
    app.buttons["marketQuote-0"].tap()
    tap("日 K")
    XCTAssertTrue(app.buttons["日 K"].isSelected)
    capture("Candles")
    tap("完成")
    app.buttons.matching(NSPredicate(format: "label == '持仓'")).firstMatch.tap()
    XCTAssertTrue(element("12,365.00").waitForExistence(timeout: 4))
    capture("Holdings")
    app.swipeUp()
    let dial = app.descendants(matching: .any)["allocationDial"]
    dial.coordinate(withNormalizedOffset: CGVector(dx: 0.80, dy: 0.53)).tap()
    XCTAssertTrue(app.buttons["allocation-0"].isSelected)
    dial.coordinate(withNormalizedOffset: CGVector(dx: 0.27, dy: 0.74)).tap()
    XCTAssertTrue(app.buttons["allocation-1"].isSelected)
    app.buttons["allocation-2"].tap()
    XCTAssertTrue(app.buttons["allocation-2"].isSelected)
    XCTAssertTrue(element("黄金目标").exists)
    capture("Dial")
    app.buttons["allocation-0"].tap()
    let slider = app.sliders.firstMatch
    slider.adjust(toNormalizedSliderPosition: 0.3)
    XCTAssertTrue(element("历史配置").waitForExistence(timeout: 3))
    app.buttons["回到最新"].tap()
    XCTAssertTrue(element("当前配置").waitForExistence(timeout: 3))
    app.swipeDown()
    app.swipeDown()
    tap("盈利明细")
    XCTAssertTrue(element("未实现盈亏").exists)
    app.buttons.matching(NSPredicate(format: "label BEGINSWITH %@", "现金收入")).firstMatch.tap()
    XCTAssertTrue(element("2026.09.30").exists)
    XCTAssertTrue(element("2026.09.30").isHittable)
    capture("Income")
    app.buttons.matching(NSPredicate(format: "label BEGINSWITH %@", "现金收入")).firstMatch.tap()
    tap("盈利明细")
    app.swipeUp()
    app.buttons["历史配置与目标偏离"].firstMatch.tap()
    app.buttons["1 年"].firstMatch.tap()
    capture("Bands")
    tap("权重走势")
    XCTAssertTrue(app.buttons["权重走势"].isSelected)
    app.buttons["配置占比"].tap()
    XCTAssertTrue(app.buttons["配置占比"].isSelected)
    app.swipeUp()
    app.buttons["已平仓"].tap()
    XCTAssertTrue(element("纳斯达克").exists)
    app.buttons.matching(NSPredicate(format: "label == '策略'")).firstMatch.tap()
    capture("Strategy")
    tap("更多对照")
    app.buttons["30 日"].firstMatch.tap()
    app.buttons.matching(identifier: "1 年").element(boundBy: 1).tap()
    XCTAssertTrue(element("领先 4.40").waitForExistence(timeout: 4))
    XCTAssertTrue(element("落后 1.50").exists)
    inspectCurve(1)
    XCTAssertTrue(element("领先 4.40").exists)
    app.buttons["30 日"].firstMatch.tap()
    XCTAssertFalse(element("领先 4.40").exists)
    XCTAssertTrue(element("最大回撤").exists)
    app.buttons["回撤走势"].firstMatch.tap()
    XCTAssertTrue(element("触底").exists)
    capture("Drawdown")
    inspectCurve(1)
    XCTAssertTrue(element("触底于").exists)
    tap("磐石阶梯 · 回撤记录")
    XCTAssertTrue(element("下跌 ").exists)
    capture("Episodes")
    tap("磐石阶梯 · 回撤记录")
    app.swipeUp()
    XCTAssertFalse(element("订单状态测试").exists)
    XCTAssertTrue(element("仓位与预算").exists)
  }
}
