import XCTest

final class FlowTests: XCTestCase {
  @MainActor private func selectAppearance(_ name: String, in app: XCUIApplication) {
    app.buttons["studio"].tap()
    let picker = app.buttons["appearancePreference"].firstMatch
    XCTAssertTrue(picker.waitForExistence(timeout: 4))
    picker.tap()
    app.buttons[name].firstMatch.tap()
    app.navigationBars["设置"].buttons["完成"].tap()
    let toggle = app.buttons["appearance"]
    XCTAssertTrue(toggle.waitForExistence(timeout: 4))
    XCTAssertEqual(toggle.value as? String, name)
  }

  @MainActor func testThemeGallery() {
    let app = XCUIApplication()
    app.launchArguments = ["-startTab", "0", "-openingMotion", "NO"]
    app.launch()
    func shot(_ name: String) {
      let a = XCTAttachment(screenshot: XCUIScreen.main.screenshot())
      a.name = name
      a.lifetime = .keepAlways
      add(a)
    }
    for (theme, suffix) in [("浅色","Light"), ("深色","Dark")] {
      selectAppearance(theme, in: app)
      for (tab, name) in [("今日","Today"),("持仓","Holdings"),("策略","Strategy")] {
        let target = app.tabBars.buttons[tab].firstMatch
        XCTAssertTrue(target.waitForExistence(timeout: 4))
        target.tap()
        XCTAssertTrue(target.isSelected)
        XCTAssertTrue(app.buttons["appearance"].waitForExistence(timeout: 3))
        shot(name + suffix)
      }
      scrollToStrategyControl(app, "磐石执行规则").tap()
      XCTAssertTrue(app.navigationBars["磐石执行规则"].waitForExistence(timeout: 4))
      shot("Rules" + suffix)
      app.navigationBars["磐石执行规则"].buttons.firstMatch.tap()
      XCTAssertTrue(app.navigationBars["磐石执行规则"].waitForNonExistence(timeout: 4))
      if suffix == "Light" {
        app.swipeDown()
        XCTAssertTrue(app.staticTexts["monthlyCountdown"].firstMatch.isHittable)
      }
    }
    selectAppearance("跟随系统", in: app)
  }

  @MainActor func testFirstVisit() {
    continueAfterFailure = false
    let app = XCUIApplication()
    app.launch()
    func tap(_ id: String) {
      let b = app.buttons[id].firstMatch
      XCTAssertTrue(b.waitForExistence(timeout: 6))
      b.tap()
    }
    let home = XCTAttachment(screenshot: XCUIScreen.main.screenshot())
    home.name = "Today"
    home.lifetime = .keepAlways
    add(home)
    tap("todayGroup-标普500")
    tap("todayPosition-标普 500 ETF")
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
    XCTAssertTrue(app.staticTexts["持仓市值 · 2026.12.04"].waitForExistence(timeout: 4))
    tap("todayPosition-标普 500 ETF")
    XCTAssertTrue(app.staticTexts["买入成本"].firstMatch.waitForNonExistence(timeout: 3))
    tap("dataDetails")
    XCTAssertTrue(app.staticTexts["行情截点"].waitForExistence(timeout: 4))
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
    for title in ["资产账本", "投资年册", "里程碑"] {
      tap(title)
      app.navigationBars.buttons.firstMatch.tap()
    }
    tap("策略")
    shot("Strategy")
    for title in ["复盘手记", "提醒"] {
      scrollToStrategyControl(app, title).tap()
      app.navigationBars.buttons.firstMatch.tap()
    }
    tap("今日")
    shot("Today")
    tap("studio")
    tap("备份与恢复")
    XCTAssertTrue(app.buttons["导出本机备份"].waitForExistence(timeout: 5))
  }

  @MainActor private func scrollToStrategyControl(_ app: XCUIApplication, _ label: String) -> XCUIElement {
    let control = app.buttons[label].firstMatch
    XCTAssertTrue(control.waitForExistence(timeout: 5), label)
    for _ in 0..<14 {
      if control.isHittable && control.frame.midY > 110 && control.frame.midY < app.frame.maxY - 100 { break }
      let distance = min(330, max(-330, control.frame.midY - app.frame.midY))
      let start = app.coordinate(withNormalizedOffset: CGVector(dx: 0.04, dy: distance > 0 ? 0.72 : 0.28))
      start.press(forDuration: 0.08, thenDragTo: start.withOffset(CGVector(dx: 0, dy: -distance)),
                  withVelocity: .slow, thenHoldForDuration: 0.2)
    }
    XCTAssertTrue(control.isHittable, label)
    return control
  }

  @MainActor func testMonthlyExecution() {
    continueAfterFailure = false
    let app = XCUIApplication()
    app.launchArguments = ["-startTab", "2", "-openingMotion", "NO"]
    app.launch()
    XCTAssertTrue(app.staticTexts["monthlyCountdown"].waitForExistence(timeout: 5))
    XCTAssertTrue(app.staticTexts["monthlySignal"].exists)
    XCTAssertTrue(app.staticTexts["每月 15 日 · ¥100万"].exists)
    XCTAssertFalse(app.buttons["planDesk"].exists)
    scrollToStrategyControl(app, "磐石执行规则").tap()
    XCTAssertTrue(app.staticTexts["本期新资金全部买 BTC"].firstMatch.waitForExistence(timeout: 4))
    XCTAssertTrue(app.staticTexts["承接其余，不卖旧仓补 IC"].firstMatch.exists)
    XCTAssertFalse(app.tabBars.firstMatch.exists)
    XCTAssertFalse(app.buttons["自定义"].exists)
    app.navigationBars.buttons.firstMatch.tap()
    scrollToStrategyControl(app, "提醒").tap()
    XCTAssertTrue(app.switches["每日复盘"].firstMatch.waitForExistence(timeout: 4))
    XCTAssertFalse(app.tabBars.firstMatch.exists)
    XCTAssertFalse(app.switches["策略状态提醒"].exists)
    app.buttons["执行规则"].firstMatch.tap()
    XCTAssertTrue(app.navigationBars["磐石执行规则"].waitForExistence(timeout: 4))
  }

  @MainActor func testStrategyReadingOrder() {
    continueAfterFailure = false
    let app = XCUIApplication()
    app.launchArguments = ["-startTab", "2", "-openingMotion", "NO"]
    app.launch()
    func shot(_ name: String) {
      let a = XCTAttachment(screenshot: XCUIScreen.main.screenshot())
      a.name = name
      a.lifetime = .keepAlways
      add(a)
    }
    func align(_ label: String) {
      let element = (label == "阶段业绩" ? app.buttons[label] : app.staticTexts[label]).firstMatch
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
    XCTAssertTrue(app.staticTexts["monthlyCountdown"].waitForExistence(timeout: 4))
    selectAppearance("跟随系统", in: app)
    shot("Strategy")
    let rules = scrollToStrategyControl(app, "磐石执行规则")
    let core = app.staticTexts["承接其余，不卖旧仓补 IC"].firstMatch
    XCTAssertFalse(core.exists)
    rules.tap()
    XCTAssertTrue(core.waitForExistence(timeout: 3))
    let page = app.navigationBars["磐石执行规则"]
    XCTAssertTrue(page.waitForExistence(timeout: 3))
    shot("Rules")
    page.buttons.firstMatch.tap()
    XCTAssertTrue(core.waitForNonExistence(timeout: 3))
    align("磐石与标普 500")
    shot("Study")
    app.buttons["回撤曲线"].firstMatch.tap()
    XCTAssertTrue(app.buttons["磐石修复"].waitForExistence(timeout: 4))
    align("磐石与标普 500")
    shot("RiskCurve")
    app.buttons["标普 500修复"].tap()
    XCTAssertTrue(app.buttons["标普 500修复"].isSelected)
    shot("BenchmarkRecovery")
    XCTAssertTrue(app.buttons["回撤曲线"].firstMatch.isSelected)
    app.buttons["收益曲线"].firstMatch.tap()
    XCTAssertTrue(app.buttons["5 年"].firstMatch.isSelected)
    align("阶段业绩")
    shot("Periods")
    scrollToStrategyControl(app, "dailyStudy").tap()
    XCTAssertTrue(app.navigationBars["标普与中证"].waitForExistence(timeout: 4))
    XCTAssertFalse(app.tabBars.firstMatch.exists)
    app.buttons["30 日"].firstMatch.tap()
    shot("Daily")
    app.navigationBars.buttons.firstMatch.tap()
    app.buttons["periodMonth-3"].tap()
    XCTAssertTrue(app.buttons["3 个月"].firstMatch.isSelected)
    app.buttons["5 年"].firstMatch.tap()
    align("阶段业绩")
    app.buttons["区间明细"].tap()
    XCTAssertTrue(app.buttons["riskDrawdown"].waitForExistence(timeout: 3))
    XCTAssertTrue(app.descendants(matching: .any).matching(NSPredicate(format: "label CONTAINS %@", "夏普比率")).firstMatch.exists)
    shot("Risk")
    app.buttons["riskDrawdown"].tap()
    XCTAssertTrue(app.buttons["回撤曲线"].firstMatch.isSelected)
    align("阶段业绩")

    app.buttons["阶段业绩"].tap()
    app.buttons["periodRow-1"].tap()
    XCTAssertTrue(app.buttons["1 年"].firstMatch.isSelected)
    align("阶段业绩")
    app.buttons["滚动持有"].tap()
    shot("Holding")
    app.buttons["持有 3 年"].firstMatch.tap()
    XCTAssertTrue(app.staticTexts["近十年逐月起算 · 85 个重叠区间"].waitForExistence(timeout: 3))
    shot("Rolling")
    app.buttons["worstYear"].tap()
    XCTAssertTrue(app.buttons["3 年"].firstMatch.isSelected)
    scrollToStrategyControl(app, "studyMethod").tap()
    XCTAssertTrue(app.sliders["单边费用基点"].waitForExistence(timeout: 4))
    shot("Costs")
    app.buttons["完成"].firstMatch.tap()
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
    tap("更早调仓")
    XCTAssertTrue(app.staticTexts.matching(identifier: "成交单价").count > 1)
    shot("Trades")
    tap("更早调仓")
    tap("策略")
    shot("Strategy")
    scrollToStrategyControl(app, "磐石执行规则").tap()
    XCTAssertTrue(app.staticTexts["较历史收盘高点回撤 60%"].firstMatch.waitForExistence(timeout: 4))
    XCTAssertTrue(app.staticTexts["近一年回撤 10% 时分余额的 10%"].firstMatch.exists)
    shot("ExecutionRules")
    app.navigationBars.buttons.firstMatch.tap()
    app.swipeUp()
    shot("Rules")
    tap("5 年")
    app.swipeUp()
    shot("Study")
    tap("3 年")
    tap("10 年")
    tap("区间明细")
    shot("Results")
    scrollToStrategyControl(app, "studyMethod").tap()
    let fee = app.sliders["单边费用基点"]
    let previous = fee.value as? String
    fee.adjust(toNormalizedSliderPosition: 0.5)
    XCTAssertNotEqual(fee.value as? String, previous)
    shot("Costs")
    tap("完成")
    tap("滚动持有")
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
  @MainActor func testQuickChoice() {
    continueAfterFailure = false
    let app = XCUIApplication()
    app.launch()
    app.buttons["持仓"].firstMatch.tap()
    app.buttons["quickEntry"].tap()
    XCTAssertFalse(app.buttons["存入待对账"].isEnabled)
    app.buttons["pickHolding"].tap()
    app.buttons["标普 500 ETF"].firstMatch.tap()
    XCTAssertEqual(app.textFields.firstMatch.value as? String, "标普 500 ETF")
    app.textFields.element(boundBy: 1).typeText("125")
    XCTAssertTrue(app.buttons["存入待对账"].isEnabled)
    let a = XCTAttachment(screenshot: XCUIScreen.main.screenshot())
    a.name = "QuickChoice"
    a.lifetime = .keepAlways
    add(a)
    app.buttons["取消"].tap()
    app.buttons["放弃填写"].tap()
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
    tap("备份与恢复")
    XCTAssertTrue(app.buttons["从文件恢复"].exists)
    for action in ["导出本机备份", "从文件恢复"] {
      tap(action)
      let cancel = app.buttons.matching(NSPredicate(format: "label == '取消' OR label == 'Cancel'")).firstMatch
      XCTAssertTrue(cancel.waitForExistence(timeout: 6), action)
      cancel.tap()
    }
    app.navigationBars["备份与恢复"].buttons.firstMatch.tap()
    tap("桌面小组件")
    XCTAssertTrue(app.staticTexts["在桌面小组件中搜索「观市」。"].exists)
    tap("桌面小组件")
    tap("完成")
    tap("持仓")
    tap("资产账本")
    snap("Books")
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
    tap("撤销")
    XCTAssertTrue(row.waitForExistence(timeout: 4))
    cell.swipeLeft()
    tap("删除")
    app.buttons["删除"].firstMatch.tap()
    XCTAssertTrue(row.waitForNonExistence(timeout: 3))
  }

  @MainActor func testSharePreview() {
    let app = XCUIApplication()
    app.launch()
    app.buttons["持仓"].tap()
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
    tap("持仓")
    tap("投资年册")
    XCTAssertTrue(app.buttons["制作长图"].waitForExistence(timeout: 5))
    snap("Year")
    tap("制作长图")
    XCTAssertTrue(app.buttons["存到文件"].waitForExistence(timeout: 6))
    snap("Print")
    let inscription = app.textFields.firstMatch
    inscription.tap()
    inscription.typeText("Keep this line")
    if app.buttons["完成"].exists { tap("完成") }
    app.navigationBars.buttons.firstMatch.tap()
    tap("制作长图")
    XCTAssertTrue(inscription.waitForExistence(timeout: 4))
    XCTAssertEqual(inscription.value as? String, "Keep this line")
    tap("松墨")
    XCTAssertTrue(app.buttons["存到文件"].waitForExistence(timeout: 6))
    app.navigationBars.buttons.firstMatch.tap()
    tap("periodMenu")
    app.buttons.matching(NSPredicate(format: "label CONTAINS '12 月'")).firstMatch.tap()
    snap("Month")
    tap("制作长图")
    XCTAssertNotEqual(inscription.value as? String, "Keep this line")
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
    app.buttons["全部"].tap()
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
    app.navigationBars.buttons.firstMatch.tap()
    XCTAssertEqual(slider.value as? String, selected)
    app.buttons["历史配置与目标偏离"].firstMatch.tap()
    app.buttons["全部"].tap()
    app.buttons["90 日"].tap()
    app.navigationBars.buttons.firstMatch.tap()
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
    XCTAssertTrue(app.otherElements["historicalPositions"].waitForExistence(timeout: 4))
    app.otherElements["historicalPositions"].buttons["按账户"].tap()
    XCTAssertTrue(match("数字资产账户").exists)
    capture("Accounts")
    app.buttons.matching(NSPredicate(format: "label == '策略'")).firstMatch.tap()
    app.swipeUp()
    scrollToStrategyControl(app, "执行依据与概率说明").tap()
    XCTAssertTrue(match("Bitstamp BTC/USD").waitForExistence(timeout: 4))
    capture("ExecutionEvidence")
  }

  @MainActor func testAppearancePreference() {
    continueAfterFailure = false
    let app = XCUIApplication()
    app.launchArguments = ["-openingMotion", "NO"]
    app.launch()
    selectAppearance("跟随系统", in: app)
    let toggle = app.buttons["appearance"]
    let systemAction = toggle.label
    XCTAssertTrue(["切换到浅色模式", "切换到深色模式"].contains(systemAction))
    let opposite = systemAction == "切换到深色模式" ? "深色" : "浅色"
    toggle.tap()
    XCTAssertEqual(toggle.value as? String, opposite)
    XCTAssertNotEqual(toggle.label, systemAction)
    app.terminate()
    app.launch()
    XCTAssertTrue(toggle.waitForExistence(timeout: 4))
    XCTAssertEqual(toggle.value as? String, opposite)
    XCTAssertNotEqual(toggle.label, systemAction)
    selectAppearance("跟随系统", in: app)
    XCTAssertTrue(toggle.wait(for: \.label, toEqual: systemAction, timeout: 5))
    app.terminate()
    app.launch()
    XCTAssertTrue(toggle.waitForExistence(timeout: 4))
    XCTAssertEqual(toggle.value as? String, "跟随系统")
    XCTAssertEqual(toggle.label, systemAction)
    app.buttons["cover"].tap()
    XCTAssertTrue(app.buttons["reveal"].waitForExistence(timeout: 3))
    app.buttons["reveal"].tap()
    XCTAssertTrue(toggle.waitForExistence(timeout: 3))
  }

  @MainActor func testThemeAndDate() {
    continueAfterFailure = false
    let app = XCUIApplication()
    app.launch()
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
    XCTAssertTrue(app.descendants(matching: .any)["allocation-标普 500 ETF"].waitForExistence(timeout: 4))
    capture("Targets")
    app.buttons["策略"].firstMatch.tap()
    scrollToStrategyControl(app, "磐石执行规则").tap()
    XCTAssertTrue(app.staticTexts["本期新资金全部买 BTC"].firstMatch.waitForExistence(timeout: 4))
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
    XCTAssertFalse(app.buttons["初识观市"].exists)
    shot("Studio")
    tap("完成")
    tap("策略")
    XCTAssertTrue(app.staticTexts["monthlySignal"].waitForExistence(timeout: 4))
    scrollToStrategyControl(app, "recordDecision").tap()
    XCTAssertTrue(app.textViews.firstMatch.waitForExistence(timeout: 5))
    XCTAssertTrue((app.textViews.firstMatch.value as? String)?.contains("磐石阶梯") == true)
    shot("Decision")
    tap("取消")
    tap("studio")
    app.swipeUp()
    tap("暂时遮住账户")
    tap("reveal")
    scrollToStrategyControl(app, "复盘手记").tap()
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
    tap("策略")
    scrollToStrategyControl(app, "复盘手记").tap()
    let row = app.buttons.matching(NSPredicate(format: "label CONTAINS %@", token)).firstMatch
    XCTAssertTrue(row.waitForExistence(timeout: 5))
    row.swipeLeft()
    tap("删除")
    app.buttons.matching(identifier: "删除").firstMatch.tap()
    XCTAssertFalse(row.waitForExistence(timeout: 1))
    tap("撤销")
    XCTAssertTrue(row.waitForExistence(timeout: 4))
    row.swipeLeft()
    tap("删除")
    app.buttons["删除"].firstMatch.tap()
    XCTAssertTrue(row.waitForNonExistence(timeout: 3))
  }

  @MainActor func testNotes() {
    let app = XCUIApplication()
    app.launchArguments += ["-showNotes", "YES"]
    app.launch()
    for (tab, seal) in [("今日", "收笔"), ("持仓", "流年"), ("策略", "守约")] {
      app.buttons[tab].firstMatch.tap()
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

  @MainActor func testHoldingContributionPeriods() {
    continueAfterFailure = false
    let app = XCUIApplication()
    app.launchArguments = ["-startTab", "1", "-openingMotion", "NO"]
    app.launch()
    let picker = app.buttons["contributionDays"].firstMatch
    for _ in 0..<10 where !picker.isHittable { app.swipeUp() }
    XCTAssertTrue(picker.isHittable)
    let total = app.staticTexts["contributionTotal"]
    XCTAssertEqual(total.label, "+$524.34")
    for (period, expected) in [("30 日", "+$275.59"), ("360 日", "+$3,223.85"), ("7 日", "+$524.34")] {
      picker.tap()
      app.buttons[period].firstMatch.tap()
      XCTAssertEqual(total.label, expected)
    }
  }

  @MainActor func testCompactHoldings() {
    continueAfterFailure = false
    let app = XCUIApplication()
    app.launchArguments = ["-startTab", "1", "-openingMotion", "NO"]
    app.launch()
    func shot(_ name: String) {
      let image = XCTAttachment(screenshot: XCUIScreen.main.screenshot())
      image.name = name
      image.lifetime = .keepAlways
      add(image)
    }
    func button(_ prefix: String) -> XCUIElement {
      app.buttons.matching(NSPredicate(format: "label BEGINSWITH %@", prefix)).firstMatch
    }
    let profit = button("盈利明细")
    XCTAssertTrue(profit.waitForExistence(timeout: 5))
    profit.tap()
    let income = button("现金收入")
    XCTAssertTrue(income.waitForExistence(timeout: 3))
    shot("ProfitOpen")
    income.tap()
    XCTAssertTrue(app.staticTexts["按到账日计入"].waitForExistence(timeout: 3))
    shot("IncomeOpen")
    income.tap()
    profit.tap()
    XCTAssertFalse(income.exists)
    let closed = button("已平仓 ·")
    for _ in 0..<7 where !closed.isHittable { app.swipeUp() }
    closed.tap()
    XCTAssertTrue(closed.isSelected)
    shot("ClosedList")
    button("当前持有 ·").tap()
    XCTAssertFalse(closed.isSelected)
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
    app.navigationBars.buttons.firstMatch.tap()
    app.swipeUp()
    app.buttons.matching(NSPredicate(format: "label BEGINSWITH %@", "已平仓")).firstMatch.tap()
    XCTAssertTrue(element("纳斯达克").exists)
    app.buttons.matching(NSPredicate(format: "label == '策略'")).firstMatch.tap()
    capture("Strategy")
    scrollToStrategyControl(app, "dailyStudy").tap()
    app.buttons["30 日"].firstMatch.tap()
    app.buttons["1 年"].firstMatch.tap()
    XCTAssertTrue(element("领先 4.40").waitForExistence(timeout: 4))
    XCTAssertTrue(element("落后 1.50").exists)
    inspectCurve()
    XCTAssertTrue(element("领先 4.40").exists)
    app.buttons["30 日"].firstMatch.tap()
    XCTAssertFalse(element("领先 4.40").exists)
    XCTAssertTrue(element("最大回撤").exists)
    app.buttons["回撤走势"].firstMatch.tap()
    XCTAssertTrue(element("触底").exists)
    capture("Drawdown")
    inspectCurve()
    XCTAssertTrue(element("触底于").exists)
    tap("recovery-1")
    XCTAssertTrue(element("标普 500 · 最大回撤").exists)
    capture("Episodes")
    app.navigationBars.buttons.firstMatch.tap()
    XCTAssertFalse(element("订单状态测试").exists)
    XCTAssertTrue(element("磐石执行规则").exists)
  }
}

extension FlowTests {
  @MainActor func testRecoveryHistory() {
    continueAfterFailure = false
    let app = XCUIApplication()
    app.launchArguments = ["-startTab","2","-openingMotion","NO"]
    app.launch()
    func shot(_ name: String) {
      let a = XCTAttachment(screenshot: XCUIScreen.main.screenshot())
      a.name = name
      a.lifetime = .keepAlways
      add(a)
    }
    scrollToStrategyControl(app, "dailyStudy").tap()
    let title = app.staticTexts["回撤与修复"]
    XCTAssertTrue(title.waitForExistence(timeout: 4))
    func align() {
      let delta = title.frame.minY / app.frame.height - 0.19
      if abs(delta) < 0.04 { return }
      let y = delta > 0 ? 0.8 : 0.24
      app.coordinate(withNormalizedOffset: CGVector(dx: 0.04, dy: y)).press(forDuration: 0.08,
        thenDragTo: app.coordinate(withNormalizedOffset: CGVector(dx: 0.04, dy: y - min(0.60, max(-0.5, delta)))),
        withVelocity: .slow, thenHoldForDuration: 0.2)
    }
    align()
    shot("Open")
    app.buttons["recovery-1"].tap()
    XCTAssertTrue(app.buttons["recovery-1"].isSelected)
    XCTAssertTrue(app.staticTexts["标普 500 · 最大回撤"].exists)
    shot("Recovered")
    app.buttons["recovery-0"].tap()
    app.buttons.matching(NSPredicate(format: "label BEGINSWITH %@", "已收复的其他回撤")).firstMatch.tap()
    app.buttons["episode-225"].tap()
    XCTAssertTrue(app.staticTexts.matching(NSPredicate(format: "label BEGINSWITH %@", "下跌 ")).firstMatch.exists)
    app.swipeUp()
    shot("History")
    app.buttons.matching(NSPredicate(format: "label BEGINSWITH %@", "已收复的其他回撤")).firstMatch.tap()
    app.buttons["90 日"].firstMatch.tap()
    app.buttons["recovery-2"].tap()
    XCTAssertTrue(app.staticTexts["当前回撤"].exists)
    app.buttons["30 日"].firstMatch.tap()
    XCTAssertFalse(app.staticTexts["磐石相对收益最低的 30 天"].exists)
  }
}
