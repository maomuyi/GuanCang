import SwiftUI
import UIKit

enum PortfolioAppearance: Int, CaseIterable {
  case system = 0, light = 1, dark = 2

  var title: String {
    switch self {
    case .system: "跟随系统"
    case .light: "浅色"
    case .dark: "深色"
    }
  }

  var interfaceStyle: UIUserInterfaceStyle {
    switch self {
    case .system: .unspecified
    case .light: .light
    case .dark: .dark
    }
  }
}

struct Opening: View {
  @AppStorage("appearance") private var appearance = PortfolioAppearance.system
  @State private var start = min(2, max(0, UserDefaults.standard.integer(forKey: "startTab")))
  @Environment(\.scenePhase) private var phase
  @State private var coldLocked = UserDefaults.standard.bool(forKey: "deviceLock")
  @State private var opening = true
  @State private var drawn = false
  @Environment(\.accessibilityReduceMotion) private var reduced
  @AppStorage("openingMotion") private var motion = true
  @AppStorage("shield") private var shield = true

  var body: some View {
    Group {
      if coldLocked {
        Unlock { coldLocked = false }
      } else {
        Home(tab: start).background(SceneShield(enabled: shield))
      }
    }
    .overlay {
      if opening && motion && !reduced {
        BrandOpening(revealed: drawn)
          .contentShape(Rectangle()).onTapGesture {
            withAnimation(.easeOut(duration: 0.12)) { opening = false }
          }
          .accessibilityHidden(true).transition(.opacity)
          .task(id: phase) {
            guard phase == .active else { return }
            // Keep the mark stationary while the wordmark appears.
            withAnimation(.timingCurve(0.22, 0.75, 0.25, 1, duration: 0.28)) { drawn = true }
            do { try await Task.sleep(for: .milliseconds(560)) } catch { return }
            withAnimation(.easeInOut(duration: 0.20)) { opening = false }
          }
      }
    }
    .background(WindowAppearance(style: appearance.interfaceStyle))
    .onChange(of: phase) { _, next in if next == .background { opening = false } }
    .onAppear { if reduced || !motion || UIAccessibility.isVoiceOverRunning { opening = false } }
  }
}

// Clear the window override explicitly when returning to system appearance from a sheet.
private struct WindowAppearance: UIViewRepresentable {
  let style: UIUserInterfaceStyle

  func makeUIView(context: Context) -> Observer { Observer() }
  func updateUIView(_ view: Observer, context: Context) { view.style = style }

  final class Observer: UIView {
    var style: UIUserInterfaceStyle = .unspecified {
      didSet { applyStyle() }
    }

    override func didMoveToWindow() {
      super.didMoveToWindow()
      applyStyle()
    }

    private func applyStyle() {
      guard let window, window.overrideUserInterfaceStyle != style else { return }
      window.overrideUserInterfaceStyle = style
    }
  }
}

// Cover the whole scene, including presented sheets, before the system takes its snapshot.
private struct SceneShield: UIViewRepresentable {
  let enabled: Bool
  func makeUIView(context: Context) -> Observer { Observer() }
  func updateUIView(_ view: Observer, context: Context) { view.enabled = enabled }
  final class Observer: UIView {
    var enabled = true
    private var curtain: UIWindow?
    private var locked = false
    private var requiresLock: Bool { UserDefaults.standard.bool(forKey: "deviceLock") }
    private func showLock(_ scene: UIWindowScene) {
      locked = true
      let cover = UIWindow(windowScene: scene)
      cover.overrideUserInterfaceStyle = window?.overrideUserInterfaceStyle ?? .unspecified
      cover.windowLevel = .alert + 2
      cover.rootViewController = UIHostingController(
        rootView: Unlock { [weak self] in
          self?.locked = false
          self?.curtain?.isHidden = true
          self?.curtain = nil
        })
      curtain = cover
      cover.isHidden = false
    }
    override func didMoveToWindow() {
      super.didMoveToWindow()
      NotificationCenter.default.removeObserver(self)
      curtain = nil
      guard let scene = window?.windowScene else { return }
      for event in [
        UIScene.willDeactivateNotification, UIScene.didEnterBackgroundNotification,
        UIScene.didActivateNotification,
      ] {
        NotificationCenter.default.addObserver(
          self, selector: #selector(change(_:)), name: event, object: scene)
      }
    }
    @objc private func change(_ event: Notification) {
      guard let scene = window?.windowScene else { return }
      if event.name == UIScene.didEnterBackgroundNotification && requiresLock {
        showLock(scene)
        return
      }
      if locked { return }
      if event.name == UIScene.didActivateNotification {
        curtain?.isHidden = true
        curtain = nil
        return
      }
      guard enabled || requiresLock else { return }
      guard curtain == nil else { return }
      let cover = UIWindow(windowScene: scene)
      cover.overrideUserInterfaceStyle = window?.overrideUserInterfaceStyle ?? .unspecified
      cover.windowLevel = .alert + 1
      cover.rootViewController = UIHostingController(
        rootView: BrandOpening(revealed: true))
      cover.isUserInteractionEnabled = false
      cover.isHidden = false
      curtain = cover
    }
  }
}

struct Studio: View {
  @AppStorage("appearance") private var appearance = PortfolioAppearance.system
  @Binding var covered: Bool
  @Environment(\.dismiss) private var dismiss
  @AppStorage("startTab") private var start = 0
  @AppStorage("showNotes") private var notes = false
  @AppStorage("openingMotion") private var motion = true
  @AppStorage("shield") private var shield = true

  var body: some View {
    NavigationStack {
      List {
        Section {
          NavigationLink("备份与恢复") {
            List { BackupActions() }
              .scrollContentBackground(.hidden)
              .background(PortfolioBackdrop())
              .navigationTitle("备份与恢复")
          }
          NavigationLink("资产账本") { Bookshelf() }
          NavigationLink("提醒") { Reminders() }
        }
        Section("阅读") {
          Picker("打开时显示", selection: $start) {
            Text("今日").tag(0)
            Text("持仓").tag(1)
            Text("策略").tag(2)
          }
          Picker("外观", selection: $appearance) {
            ForEach(PortfolioAppearance.allCases, id: \.self) { choice in
              Text(choice.title).tag(choice)
            }
          }
          .pickerStyle(.menu)
          .accessibilityIdentifier("appearancePreference")
          Toggle("观市短笺", isOn: $notes)
          Toggle("开屏动效", isOn: $motion)
        }
        Section {
          DisclosureGroup("桌面小组件") {
            DeskPreview()
          }
        }
        Section {
          LockSetting()
          Toggle("切换应用时遮挡内容", isOn: $shield)
          Button {
            covered = true
            dismiss()
          } label: {
            Label("暂时遮住账户", systemImage: "eye.slash")
          }
        } header: {
          Text("隐私")
        } footer: {
          Text("启动或返回时验证身份。小组件仍显示回报率。")
        }
        Section {
          HStack {
            Eye()
            Text("悟空造物")
            Spacer()
            Text(
              Bundle.main.object(forInfoDictionaryKey: "CFBundleShortVersionString") as? String
                ?? ""
            ).foregroundStyle(.secondary)
          }
        }
      }.scrollContentBackground(.hidden).background(PortfolioBackdrop())
        .navigationTitle("设置").navigationBarTitleDisplayMode(.inline).toolbar {
          ToolbarItem(placement: .confirmationAction) { Button("完成") { dismiss() } }
        }
    }.tint(.actionGreen)
  }
}

struct Journal: View {
  @State private var managing = false
  @State private var pages: [Page] = []
  @State private var draft: Page?
  @State private var removal: Page?
  @State private var removed: Page?
  @State private var error: String?
  @State private var loaded = false
  @Environment(\.scenePhase) private var phase
  private var file: URL { LocalFiles.journal }

  private func read() {
    do {
      pages =
        FileManager.default.fileExists(atPath: file.path)
        ? try JSONDecoder().decode([Page].self, from: Data(contentsOf: file)) : []
      loaded = true
    } catch {
      loaded = false
      self.error = "手记暂时无法读取。原文件已保留，请稍后重试。"
    }
  }
  private func save(_ next: [Page]) throws {
    try FileManager.default.createDirectory(
      at: file.deletingLastPathComponent(), withIntermediateDirectories: true)
    try JSONEncoder().encode(next).write(to: file, options: [.atomic, .completeFileProtection])
    pages = next
  }
  var body: some View {
    List {
      if !loaded { Button("重新读取手记") { read() } }
      if loaded && pages.isEmpty {
        ContentUnavailableView(
          "留一页给往后的自己", systemImage: "book.closed"
        )
        .listRowBackground(Color.clear)
      }
      Section {
        Button("写手记", systemImage: "square.and.pencil") { draft = Page() }.disabled(!loaded)
        ForEach(pages) { page in
          HStack {
            if managing {
              Button("删除手记", systemImage: "minus.circle.fill", role: .destructive) {
                removal = page
              }
              .labelStyle(.iconOnly).buttonStyle(.borderless).frame(minWidth: 44, minHeight: 44)
            }
            Button {
              draft = page
            } label: {
              VStack(alignment: .leading, spacing: 8) {
                Text(page.date, style: .date).font(.caption).foregroundStyle(.secondary)
                Text(page.body).font(.system(.body, design: .serif)).lineLimit(4).foregroundStyle(
                  .primary)
              }.padding(.vertical, 6).frame(maxWidth: .infinity, alignment: .leading)
                .overlay(alignment: .trailing) {
                  Image(systemName: "pencil").foregroundStyle(.secondary).offset(x: 22)
                    .accessibilityHidden(true)
                }
                .padding(.trailing, 24).contentShape(Rectangle())
            }.buttonStyle(.borderless)
          }.swipeActions { Button("删除", role: .destructive) { removal = page } }
        }
      } footer: {
        Text("仅保存在本机。")
      }
    }.scrollContentBackground(.hidden).background(PortfolioBackdrop()).navigationTitle("复盘手记")
      .toolbar(.hidden, for: .tabBar)
      .toolbar { if !pages.isEmpty { Button(managing ? "完成管理" : "管理") { managing.toggle() } } }
      .onAppear { read() }
      .onChange(of: phase) { _, next in if next == .active { read() } }
      .sheet(item: $draft) { original in
        PageEditor(original: original) { edited in
          try LocalFiles.upsertPage(edited)
          read()
          draft = nil
        }
      }
      .confirmationDialog(
        "删除这篇手记？", isPresented: Binding(get: { removal != nil }, set: { if !$0 { removal = nil } }),
        titleVisibility: .visible, presenting: removal
      ) { page in
        Button("删除", role: .destructive) {
          read()
          guard loaded else { return }
          do {
            try save(pages.filter { $0.id != page.id })
            removed = page
            if pages.isEmpty { managing = false }
          } catch { self.error = "删除未完成，请重试。" }
        }
      }
      .safeAreaInset(edge: .bottom) {
        if let removed {
          UndoBar(title: "已删除手记") { self.removed = nil } undo: {
            read()
            guard loaded else { return }
            do {
              if !pages.contains(where: { $0.id == removed.id }) {
                try LocalFiles.upsertPage(removed)
              }
              read()
              self.removed = nil
            } catch { self.error = "未能恢复手记，请重试。" }
          }
        }
      }
      .alert("复盘手记", isPresented: Binding(get: { error != nil }, set: { if !$0 { error = nil } })) {
        Button("知道了") {}
      } message: {
        Text(error ?? "")
      }
  }
}

struct PageEditor: View {
  let original: Page
  let save: (Page) throws -> Void
  @State private var text: String
  @State private var discard = false
  @State private var failed = false
  @Environment(\.dismiss) private var dismiss
  init(original: Page, save: @escaping (Page) throws -> Void) {
    self.original = original
    self.save = save
    _text = State(initialValue: original.body)
  }
  var body: some View {
    NavigationStack {
      VStack(alignment: .leading, spacing: 12) {
        Text(original.date, style: .date).foregroundStyle(.secondary)
        TextEditor(text: $text).font(.system(.title3, design: .serif)).lineSpacing(6)
          .scrollContentBackground(.hidden).accessibilityLabel("手记正文")
          .overlay(alignment: .topLeading) {
            if text.isEmpty {
              Text("写下此刻的判断和缘由…").foregroundStyle(.secondary).padding(6).allowsHitTesting(false)
            }
          }
      }.padding().background(PortfolioBackdrop()).navigationTitle("手记")
        .navigationBarTitleDisplayMode(.inline)
        .toolbar {
          ToolbarItem(placement: .cancellationAction) {
            Button("取消") { if text == original.body { dismiss() } else { discard = true } }
          }
          ToolbarItem(placement: .confirmationAction) {
            Button("保存") {
              var edited = original
              edited.body = text.trimmingCharacters(in: .whitespacesAndNewlines)
              do { try save(edited) } catch { failed = true }
            }.disabled(text.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty)
          }
        }
        .alert("放弃未保存的内容？", isPresented: $discard) {
          Button("放弃修改", role: .destructive) { dismiss() }
          Button("继续编辑", role: .cancel) {}
        }.alert("未能保存，正文仍在，请重试。", isPresented: $failed) { Button("知道了") {} }
    }.tint(.actionGreen).interactiveDismissDisabled(text != original.body)
  }
}
