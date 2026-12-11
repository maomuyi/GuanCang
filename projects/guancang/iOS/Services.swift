import LocalAuthentication
import SwiftUI
import UniformTypeIdentifiers
import UserNotifications
import WidgetKit

struct Bookshelf: View {
  @State private var managing = false
  @State private var imported = false
  @State private var rows: [Posting] = []
  @State private var pending: [Posting] = []
  @State private var preview = false
  @State private var picking = false
  @State private var template = false
  @State private var adding = false
  init(showPending: Bool = false) { _imported = State(initialValue: showPending) }
  @State private var message = ""
  @State private var search = ""
  @State private var kind = "全部"
  @State private var deleting: Posting?
  @State private var readable = true
  @State private var removed: Posting?
  private static let fixed = Posting.ledger
  var visible: [Posting] {
    let query = search.trimmingCharacters(in: .whitespacesAndNewlines)
    let digits = query.filter(\.isNumber)
    return (imported ? rows.sorted { $0.date > $1.date } : Self.fixed).filter {
      (kind == "全部" || $0.kind == kind)
        && (query.isEmpty || $0.name.localizedStandardContains(query) || $0.date.contains(query)
          || (!digits.isEmpty && query.allSatisfy { $0.isNumber || ".-/年月日 ".contains($0) }
            && $0.date.filter(\.isNumber).contains(digits)))
    }
  }
  func load() {
    do {
      rows = try LocalFiles.read(Posting.self, LocalFiles.trades)
      readable = true
    } catch {
      readable = false
      message = "暂时无法读取本机流水，请重试。"
    }
  }
  func stage(_ input: [Posting]) {
    load()
    guard readable else { return }
    var seen = Set(rows.map(\.signature))
    pending = input.filter { seen.insert($0.signature).inserted }
    let skipped = input.count - pending.count
    message = pending.isEmpty ? "这些流水已在待对账中。" : "新增 \(pending.count) 条" + (skipped > 0 ? "，已跳过 \(skipped) 条重复流水。" : "。")
    preview = !pending.isEmpty
  }
  func line(_ row: Posting) -> some View {
    ledgerLine(row.name, row.date.replacingOccurrences(of: "-", with: ".") + " · " + row.kind, "$" + number(Double(row.cents) / 100))
  }
  var body: some View {
    List {
      Picker("账本", selection: $imported) {
        Text("组合流水").tag(false)
        Text("待对账").tag(true)
      }.pickerStyle(.segmented)
      Section {
        Button("导入 CSV", systemImage: "square.and.arrow.down") { picking = true }
        Button("手动记一笔", systemImage: "plus") { adding = true }
        DisclosureGroup("文件格式与模板") {
          pair("日期", "YYYY-MM-DD")
          pair("类型", "买入、卖出、分红、费用、入金、出金")
          pair("金额", "美元正数，最多两位小数")
          Button("保存空白模板") { template = true }
        }
      } footer: {
        Text("对账前不计入组合。")
      }
      if !message.isEmpty { Text(message) }
      if !readable { Button("重新读取") { message = ""; load() } }
      if !imported || !rows.isEmpty {
        Picker("类型", selection: $kind) { ForEach(["全部"] + Posting.types, id: \.self) { Text($0) } }
      }
      if visible.isEmpty && readable {
        if imported && rows.isEmpty { Text("暂无待对账流水").foregroundStyle(.secondary) }
        else { Button("没有匹配的流水，清除筛选") { kind = "全部"; search = "" } }
      }
      ForEach(visible) { row in
        HStack {
          if imported && managing {
            Button("删除流水", systemImage: "minus.circle.fill", role: .destructive) { deleting = row }
              .labelStyle(.iconOnly).buttonStyle(.borderless).frame(minWidth: 44, minHeight: 44)
          }
          line(row)
        }.swipeActions {
          if imported { Button("删除", role: .destructive) { deleting = row } }
        }
      }
    }.scrollContentBackground(.hidden).background(PortfolioBackdrop()).navigationTitle("资产账本")
      .toolbar(.hidden, for: .tabBar)
      .toolbar {
        if imported && !rows.isEmpty { Button(managing ? "完成管理" : "管理") { managing.toggle() } }
      }
      .searchable(text: $search, prompt: "标的或日期").onAppear(perform: load)
      .fileImporter(isPresented: $picking, allowedContentTypes: [.commaSeparatedText, .plainText]) {
        result in
        do { stage(try Posting.parse(LocalFiles.access(result.get()))) } catch {
          message = fileFeedback(error)
        }
      }
      .fileExporter(
        isPresented: $template, document: BytesFile(Data((Posting.header + "\n").utf8)),
        contentType: .commaSeparatedText, defaultFilename: "观市流水"
      ) { if case .failure(let e) = $0 { message = fileFeedback(e) } }
      .sheet(isPresented: $adding) {
        ManualEntry {
          load()
          imported = true
          kind = "全部"
          search = ""
          message = "已存入待对账"
        }
      }
      .onChange(of: imported) { _, _ in managing = false; kind = "全部"; search = "" }
      .safeAreaInset(edge: .bottom) {
        if let removed {
          UndoBar(title: "已删除流水") {
            self.removed = nil
          } undo: {
            do {
              try LocalFiles.addPending(removed)
              load()
              imported = true
              kind = "全部"
              search = ""
              self.removed = nil
            } catch { message = error.localizedDescription }
          }
        }
      }
      .sheet(isPresented: $preview, onDismiss: { if !pending.isEmpty { message = ""; pending = [] } }) {
        NavigationStack {
          List {
            Text(message)
            ForEach(pending) { line($0) }
          }.scrollContentBackground(.hidden).background(PortfolioBackdrop()).navigationTitle("核对流水")
            .toolbar {
              ToolbarItem(placement: .cancellationAction) {
                Button("取消") {
                  preview = false
                  message = ""
                }
              }
              ToolbarItem(placement: .confirmationAction) {
                Button("确认导入") {
                  do {
                    let current = try LocalFiles.read(Posting.self, LocalFiles.trades)
                    let signatures = Set(current.map(\.signature))
                    let fresh = pending.filter { !signatures.contains($0.signature) }
                    try LocalFiles.write(current + fresh, LocalFiles.trades)
                    rows = current + fresh
                    imported = true
                    kind = "全部"
                    search = ""
                    message = "已存入待对账，共 \(fresh.count) 条。"
                    pending = []
                    preview = false
                  } catch { message = error.localizedDescription }
                }
              }
            }
        }
      }
      .confirmationDialog(
        "删除这条流水？",
        isPresented: Binding(get: { deleting != nil }, set: { if !$0 { deleting = nil } }),
        titleVisibility: .visible, presenting: deleting
      ) { row in
        Button("删除", role: .destructive) {
          do {
            let next = try LocalFiles.read(Posting.self, LocalFiles.trades).filter { $0.id != row.id }
            try LocalFiles.write(next, LocalFiles.trades)
            rows = next
            removed = row
            message = ""
            if next.isEmpty { managing = false }
          } catch { message = error.localizedDescription }
        }
      }
  }
}
struct ManualEntry: View {
  let submit: () -> Void
  @Environment(\.dismiss) var dismiss
  @State private var date = Date()
  @State private var opened = Date()
  @State private var kind = "买入"
  @State private var name = ""
  @State private var amount = ""
  @State private var message = ""
  @State private var discard = false
  @FocusState private var typing: Int?
  private var dirty: Bool {
    !name.isEmpty || !amount.isEmpty || kind != "买入" || !ReplayCalendar.calendar.isDate(date, inSameDayAs: opened)
  }
  var body: some View {
    NavigationStack {
      Form {
        DatePicker("日期", selection: $date, displayedComponents: .date).environment(
          \.timeZone, ReplayCalendar.zone)
        Picker("类型", selection: $kind) { ForEach(Posting.types, id: \.self) { Text($0) } }
        HStack {
          Text(["入金","出金","费用"].contains(kind) ? "摘要（选填）" : "标的")
          TextField("标的或摘要", text: $name).focused($typing, equals: 1).multilineTextAlignment(
            .trailing).submitLabel(.next).onSubmit { typing = 2 }
          if ["买入","卖出","分红"].contains(kind) {
            Menu {
              ForEach(Book.lots, id: \.name) { lot in
                Button(lot.name) { name = lot.name; typing = 2 }
              }
            } label: { Text("选持仓").font(.subheadline).frame(minHeight: 44) }
              .accessibilityLabel("从持仓选择").accessibilityIdentifier("pickHolding").buttonStyle(.borderless)
          }
        }
        HStack {
          Text("金额 · USD")
          TextField("金额 · USD", text: $amount, prompt: Text("0.00"))
            .focused($typing, equals: 2).keyboardType(.decimalPad).multilineTextAlignment(.trailing)
            .monospacedDigit()
            .accessibilityLabel("金额 · USD")
        }
        if !amount.isEmpty && name.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty && ["买入","卖出","分红"].contains(kind) { Text("请选择或填写标的。") }
        if !amount.isEmpty && Posting.money(amount) == nil { Text("请输入正数，最多两位小数。") }
        if name.count > 100 { Text("名称最多 100 字。") }
        if !message.isEmpty { Text(message) }
      }.onChange(of: amount) { _, _ in message = "" }
       .onChange(of: name) { _, _ in message = "" }
       .onChange(of: kind) { _, _ in message = "" }
       .onChange(of: date) { _, _ in message = "" }
       .scrollContentBackground(.hidden).background(PortfolioBackdrop()).navigationTitle("记一笔")
        .toolbar {
          ToolbarItemGroup(placement: .keyboard) {
            Spacer()
            Button("完成") { typing = nil }
          }
          ToolbarItem(placement: .cancellationAction) {
            Button("取消") { if dirty { discard = true } else { dismiss() } }
          }
          ToolbarItem(placement: .confirmationAction) {
            Button("存入待对账") {
              guard let row = Posting.manual(date: date, kind: kind, name: name, amount: amount) else { return }
              do {
                try LocalFiles.addPending(row)
                submit()
                dismiss()
              } catch { message = error.localizedDescription }
            }.disabled(Posting.manual(date: date, kind: kind, name: name, amount: amount) == nil)
          }
        }
    }.tint(.actionGreen).interactiveDismissDisabled(dirty)
      .alert("放弃这笔未保存的流水？", isPresented: $discard) {
        Button("放弃填写", role: .destructive) { dismiss() }
        Button("继续填写", role: .cancel) {}
      }
  }
}

struct BackupActions: View {
  @State private var export = false
  @State private var pick = false
  @State private var confirm = false
  @State private var bytes = Data()
  @State private var message = ""
  @State private var incoming: Archive?
  var body: some View {
    Section {
        Button("导出本机备份", systemImage: "square.and.arrow.up") {
          do {
            bytes = try JSONEncoder().encode(Archive.current())
            export = true
          } catch { message = fileFeedback(error) }
        }
        Button("从文件恢复", systemImage: "square.and.arrow.down") { pick = true }
        if !message.isEmpty { Text(message) }
    } header: {
      Text("备份与恢复")
    } footer: {
      Text("备份含手记和待对账流水，文件未加密。恢复只补入新记录。")
    }
      .fileExporter(
        isPresented: $export, document: BytesFile(bytes), contentType: .json,
        defaultFilename: "观市备份"
      ) { result in
        do {
          _ = try result.get()
          message = "备份已保存"
        } catch { message = fileFeedback(error) }
      }
      .fileImporter(isPresented: $pick, allowedContentTypes: [.json]) { result in
        do {
          let changes = try Archive.decode(LocalFiles.access(result.get())).additions(to: Archive.current())
          incoming = changes
          confirm = !changes.pages.isEmpty || !changes.trades.isEmpty
          message = confirm ? "" : "没有需要恢复的新记录。"
        } catch { message = fileFeedback(error) }
      }
      .confirmationDialog(
        "合并 \(incoming?.pages.count ?? 0) 篇手记和 \(incoming?.trades.count ?? 0) 条流水？",
        isPresented: $confirm, titleVisibility: .visible
      ) {
        Button("合并到本机") {
          do { message = try incoming?.merge() ?? "" } catch {
            message = fileFeedback(error)
          }
        }
      }
  }
}

enum DeviceKey {
  static func verify() async throws {
    let auth = LAContext()
    guard auth.canEvaluatePolicy(.deviceOwnerAuthentication, error: nil) else {
      throw LocalProblem("请先在系统设置中启用设备密码或生物识别。")
    }
    guard
      try await auth.evaluatePolicy(.deviceOwnerAuthentication, localizedReason: "解锁观市，查看个人资产和手记")
    else { throw LocalProblem("未能解锁，请重试。") }
  }
}
struct LockSetting: View {
  @AppStorage("deviceLock") var enabled = false
  @State private var error = ""
  @State private var busy = false
  var body: some View {
    Toggle(
      "面容 ID 或设备密码",
      isOn: Binding(
        get: { enabled },
        set: { next in
          busy = true
          Task {
            defer { busy = false }
            do {
              try await DeviceKey.verify()
              enabled = next
              error = ""
            } catch { self.error = error.localizedDescription }
          }
        })
    ).disabled(busy)
    if !error.isEmpty { Text(error).font(.footnote) }
  }
}
struct Unlock: View {
  let done: () -> Void
  @State private var message = ""
  @State private var busy = false
  var body: some View {
    ZStack {
      Color.ink.ignoresSafeArea()
      VStack(spacing: 24) {
        Eye().scaleEffect(2).padding()
        Text("观市已锁定").font(.title2)
        Button("验证身份") {
          Task {
            busy = true
            defer { busy = false }
            do {
              try await DeviceKey.verify()
              done()
            } catch { message = error.localizedDescription }
          }
        }.buttonStyle(.borderedProminent).disabled(busy)
        Text(message)
      }.foregroundStyle(.white).padding()
    }
  }
}

enum ReviewSignal {
  // Retry briefly only while the system still reports permission.
  static func schedule(_ request: UNNotificationRequest) async throws {
    let center = UNUserNotificationCenter.current()
    for delay in [0, 300, 900] {
      if delay > 0 { try await Task.sleep(for: .milliseconds(delay)) }
      do {
        try await center.add(request)
        return
      } catch {
        let permission = await center.notificationSettings().authorizationStatus
        guard permission == .authorized || permission == .provisional || permission == .ephemeral
        else {
          throw LocalProblem("请在系统设置中允许通知。")
        }
      }
    }
    throw LocalProblem("系统未能保存提醒，请稍后重试。")
  }

  static func pauseLegacyAlerts() {
    guard UserDefaults.standard.bool(forKey: "ruleAlert") else { return }
    Task.detached(priority: .utility) {
      let center = UNUserNotificationCenter.current()
      center.removePendingNotificationRequests(withIdentifiers: ["rule"])
      UserDefaults.standard.set(false, forKey: "ruleAlert")
    }
  }
}

struct Reminders: View {
  @AppStorage("dailyReview") private var daily = false
  @AppStorage("reviewHour") private var hour = 20
  @AppStorage("reviewMinute") private var minute = 0
  @AppStorage("quiet") private var quiet = true
  @State private var status = ""
  @State private var retry: (enabled: Bool, hour: Int, minute: Int, quiet: Bool)?
  @State private var permission: UNAuthorizationStatus?
  @State private var busy = false
  @Environment(\.scenePhase) private var phase
  private let center = UNUserNotificationCenter.current()

  private func inspect() async {
    permission = await center.notificationSettings().authorizationStatus
  }

  private func apply(_ enabled: Bool, hour: Int, minute: Int, quiet: Bool) {
    guard !busy else { return }
    retry = nil
    status = ""
    busy = true
    Task {
      defer { busy = false }
      do {
        if enabled {
          guard try await center.requestAuthorization(options: [.alert, .sound]) else {
            throw LocalProblem("请在系统设置中允许通知。")
          }
          let content = UNMutableNotificationContent()
          content.title = "观市 · 每日复盘"
          content.body = "留几分钟，看看今日得失，写下判断。"
          if !quiet { content.sound = .default }
          try await ReviewSignal.schedule(.init(
            identifier: "daily", content: content,
            trigger: UNCalendarNotificationTrigger(
              dateMatching: DateComponents(hour: hour, minute: minute), repeats: true)))
        } else {
          await Task.detached(priority: .userInitiated) {
            UNUserNotificationCenter.current().removePendingNotificationRequests(withIdentifiers: ["daily"])
          }.value
        }
        daily = enabled
        self.hour = hour
        self.minute = minute
        self.quiet = quiet
        status = "已更新提醒"
      } catch {
        status = error.localizedDescription
        retry = (enabled, hour, minute, quiet)
      }
      await inspect()
    }
  }

  private var reviewTime: Binding<Date> {
    Binding {
      Calendar.current.date(bySettingHour: hour, minute: minute, second: 0, of: Date()) ?? Date()
    } set: { date in
      let time = Calendar.current.dateComponents([.hour, .minute], from: date)
      apply(true, hour: time.hour ?? hour, minute: time.minute ?? minute, quiet: quiet)
    }
  }

  var body: some View {
    Form {
      Section {
        LabeledContent("策略状态提醒", value: "待接正式行情")
        Toggle("每日复盘", isOn: Binding(get: { daily }, set: {
          apply($0, hour: hour, minute: minute, quiet: quiet)
        }))
        if daily {
          DatePicker("复盘时间", selection: reviewTime, displayedComponents: .hourAndMinute)
          Toggle("静音", isOn: Binding(get: { quiet }, set: {
            apply(true, hour: hour, minute: minute, quiet: $0)
          }))
        }
      } footer: {
        Text("旧信号提醒已暂停，等待接入实时报价。每日复盘仍可用。")
      }.disabled(busy)
      Section {
        LabeledContent("磐石阶梯", value: "待正式行情复核")
        NavigationLink("执行规则") { ExecutionRules() }
      }
      Section {
        if let permission, permission == .denied || daily {
          Label(permission == .denied ? "系统通知已关闭" : "系统允许通知",
                systemImage: permission == .denied ? "bell.slash" : "bell.badge")
          if permission == .denied {
            Button("前往设置允许通知") {
              UIApplication.shared.open(URL(string: UIApplication.openSettingsURLString)!)
            }
          }
        }
        if busy {
          ProgressView("正在保存")
        } else if let retry {
          Label(status, systemImage: "exclamationmark.circle")
          Button("重新保存") {
            apply(retry.enabled, hour: retry.hour, minute: retry.minute, quiet: retry.quiet)
          }
        } else if !status.isEmpty {
          Text(status)
        }
      }
    }.scrollContentBackground(.hidden).background(PortfolioBackdrop()).navigationTitle("提醒")
      .toolbar(.hidden, for: .tabBar)
      .task { await inspect() }
      .onChange(of: phase) { _, value in
        if value == .active { Task { await inspect() } }
      }
  }
}

@MainActor final class RefreshState: ObservableObject {
  @Published var message = ""
  @Published var busy = false
  @Published var failed = false
  func refresh() async {
    guard !busy else { return }
    busy = true
    failed = false
    message = ""
    defer { busy = false }
    do {
      let complete = await Task.detached {
        Book.complete && Book.snapshot(0).equity.isFinite && quotes.allSatisfy { $0.price.isFinite }
      }.value
      guard complete else { throw LocalProblem("估值不完整，保留上次记录。") }
      UserDefaults.standard.set(Date().timeIntervalSince1970, forKey: "checkedAt")
      WidgetCenter.shared.reloadAllTimelines()
      message = "已核对本机记录 · 行情截至 " + dateLabel(0) + "，暂无更新报价。"
    } catch { failed = true; message = error.localizedDescription }
  }
}
struct DeskPreview: View {
  var body: some View {
    VStack(alignment: .leading) {
        ForEach([false, true], id: \.self) { wide in
          DeskFace(wide: wide).padding(16).frame(maxWidth: wide ? 360 : 164).frame(height: 164)
            .background(DeskFace.background, in: RoundedRectangle(cornerRadius: 23)).environment(
              \.dynamicTypeSize, .large)
        }
      caption("在桌面小组件中搜索「观市」。")
    }
  }
}

func fileFeedback(_ error: Error) -> String {
  let ns = error as NSError
  if ns.domain == NSCocoaErrorDomain && ns.code == NSUserCancelledError { return "" }
  if error is DecodingError { return "文件无法读取，请检查格式和版本。" }
  return error.localizedDescription
}
