import SwiftUI

@main struct StudioApp: App { var body: some Scene { WindowGroup { Home() } } }
enum Page: Hashable {
  case product(Int)
  case about
  case idea(Int, Bool)
  case center, profile, mine, privacy, updates, topics(Int?)
}
struct Home: View {
  @State var store = Store()
  @State private var editor: Editor?
  private struct Editor: Identifiable { let id: Int }
  private func compose(_ i: Int, _ reserve: Bool) {
    if reserve { path.append(.idea(i, true)) } else { editor = Editor(id: i) }
  }
  @State var path = [Page]()
  @AppStorage(ProcessInfo.processInfo.environment["WK_TEST"] == "1" ? "testEntered" :
    (Bundle.main.bundleIdentifier == "local.wukong.Wukong.demo" ? "demoWelcomeV2" : "entered"))
  var entered = false
  @AppStorage(ProcessInfo.processInfo.environment["WK_TEST"] == "1" ? "testfeedbackNickname" : "feedbackNickname") private var nickname = ""
  @AppStorage(ProcessInfo.processInfo.environment["WK_TEST"] == "1" ? "testfeedbackAvatar" : "feedbackAvatar") private var avatar = ""
  @State var showingPreview = false
  @Environment(\.accessibilityReduceMotion) private var reduceMotion
  @State private var launching = true
  @State private var markVisible = false
  @State var shared = false
  @Environment(\.scenePhase) var phase
  var body: some View {
    NavigationStack(path: $path) {
      Group { if !entered && !shared { intro(true) } else { home } }
        .navigationDestination(for: Page.self) { page in
          switch page {
          case .product(let i): detail(i)
          case .about: intro(false).navigationTitle("关于悟空造物").navigationBarTitleDisplayMode(.inline)
          case .center: center
          case .profile: ProfileEditor()
          case .idea(let i, let reserve):
            Compose(store: store, index: i, reserve: reserve) {
              guard path.last == .idea(i, reserve) else { return }
              path.removeLast()
              if path.last != $0 { path.append($0) }
            }
          case .mine: Records(store: store) { compose($0, $1) }
          case .privacy:
            ScrollView {
              VStack(alignment: .leading, spacing: 8) {
                Text("仅团队可见").font(.headline)
                Text("团队可以查看你提交的内容、附件和联系邮箱。预约也只发给团队。")
                Text("公开反馈").font(.headline).padding(.top)
                Text("审核通过后展示正文、图片和发布时的头像、昵称。匿名发布不发送头像和昵称，正文和图片仍会公开。")
                Text("本机记录").font(.headline).padding(.top)
                Text("草稿、个人资料和本机副本保存在这台设备。「我的反馈」可以撤回提交或删除公开反馈。删除本机副本不会撤回提交。卸载应用后将失去查询和撤回凭据。")
                Text("提醒与统计").font(.headline).padding(.top)
                Text("在「我的反馈 → 动态」管理邮件提醒。我们统计曝光、专题打开、入口点击和提交结果，不在统计中记录正文和附件。")
                Text("产品体验").font(.headline).padding(.top)
                Text("概念预览仅作示意。进入外部产品后，适用该产品的隐私政策。")
              }.lineSpacing(4).padding()
            }.navigationTitle("隐私与使用说明").navigationBarTitleDisplayMode(.inline)
          case .topics(let product):
            let topics = store.board.active.filter { product == nil || $0.product == product }
            List(topics) { t in TopicRow(t: t, products: store.products) }
              .overlay { if topics.isEmpty { Text("暂无预告") } }
              .navigationTitle("即将推出").navigationBarTitleDisplayMode(.inline)
              .refreshable { await store.syncBoard() }
          case .updates:
            List(store.releases) { r in
              NavigationLink(value: Page.product(r.product)) {
                VStack(alignment: .leading) {
                  Text(names[r.product] + " " + r.version).font(.headline)
                  Text(r.summary)
                }
              }
            }.overlay { if store.releases.isEmpty { Text("暂无更新") } }.navigationTitle("最近更新")
              .refreshable { await store.load() }
          }
        }
    }.sheet(item: $editor) { target in
      NavigationStack {
        Compose(store: store, index: target.id, reserve: false) { next in
          editor = nil
          if path.last != next { path.append(next) }
        }
        .alert("提示", isPresented: Binding(get: { !store.error.isEmpty }, set: { if !$0 { store.error = "" } })) {
          Button("好", role: .cancel) {}
        } message: { Text(store.error) }
      }.presentationCornerRadius(36)
    }.alert(
      "提示",
      isPresented: Binding(get: { editor == nil && !store.error.isEmpty }, set: { if !$0 { store.error = "" } })
    ) {
      Button("好", role: .cancel) {}
    } message: {
      Text(store.error)
    }
    .overlay {
      if launching && !reduceMotion && !shared {
        ZStack {
          Color(uiColor: .systemBackground).ignoresSafeArea()
          VStack(spacing: 16) {
            Image(uiImage: UIImage(named: "logo.png") ?? UIImage()).resizable()
              .frame(width: 76, height: 76).clipShape(.rect(cornerRadius: 18))
              .scaleEffect(markVisible ? 1 : 0.84).opacity(markVisible ? 1 : 0)
            Text("悟空造物").font(.title2.bold())
          }
        }.allowsHitTesting(false).accessibilityHidden(true).transition(.opacity)
      }
    }
    .task {
      guard launching else { return }
      if !reduceMotion && !shared {
        withAnimation(.easeOut(duration: 0.45)) { markVisible = true }
        try? await Task.sleep(for: .milliseconds(570))
      }
      withAnimation(reduceMotion ? nil : .easeOut(duration: 0.28)) { launching = false }
    }
    .task { await store.load() }.onChange(of: phase) { _, p in
      if p == .active { Task { await store.load() } }
    }
    .onOpenURL { u in
      guard u.scheme == "wukongstudio", u.host == "product", let i = Int(u.lastPathComponent),
        (0..<3).contains(i)
      else { return }
      shared = true
      path = [.product(i)]
    }
  }
  var home: some View {
    ScrollView {
      VStack(alignment: .leading, spacing: 18) {
        HStack {
          Text("悟空造物").font(.title3.bold())
          Spacer(minLength: 0)
          Button { compose(3, false) } label: {
            Image(systemName: "square.and.pencil").font(.system(size: 21))
              .frame(width: 44, height: 44).contentShape(Rectangle())
          }.foregroundStyle(.primary).accessibilityLabel("写反馈")
          Button { path.append(.center) } label: {
            FeedbackPortrait(source: avatar, size: 30).tint(.secondary)
              .overlay(alignment: .topTrailing) {
                if !store.board.unread.isEmpty { Circle().fill(.red).frame(width: 9, height: 9) }
              }.frame(width: 44, height: 44)
          }.accessibilityLabel("个人中心")
        }.padding(.bottom, -6)
        HStack(spacing: 24) {
          homeTab("编辑推荐", false)
          homeTab("即将推出", true)
        }.padding(.top, 6)
        if !showingPreview {
          let order = (0..<3).sorted { store.products[$0].order < store.products[$1].order }
          ForEach(order, id: \.self) { recommendation($0) }
        }
        if showingPreview {
          let projects = store.board.active.filter { $0.product == 3 }
          let features = store.board.active.filter { $0.product != 3 }
          if projects.isEmpty && features.isEmpty && store.online {
            Text("暂无预告").foregroundStyle(.secondary)
          }
          if !projects.isEmpty {
            VStack(alignment: .leading, spacing: 12) {
              Text("新项目").font(.headline)
              ForEach(projects) { project in
                TopicRow(t: project)
              }
            }
          }
          if !features.isEmpty {
            VStack(alignment: .leading, spacing: 14) {
              Text("新功能").font(.headline).padding(.top, 8)
              ForEach(features) { t in
                if t.id != features.first?.id { Divider() }
                TopicRow(t: t, products: store.products)
              }
            }
          }
        }
        if !store.online { Button("重新连接本机服务") { Task { await store.load() } } }
      }.padding()
    }.refreshable { await store.load() }.toolbar(.hidden, for: .navigationBar)
  }
  func homeTab(_ title: String, _ active: Bool) -> some View {
    let selected = showingPreview == active
    return Button {
      showingPreview = active
      if active { Task { await store.syncBoard() } }
    } label: {
      SectionTitle(title: title, selected: selected)
    }.buttonStyle(.plain).accessibilityAddTraits(selected ? .isSelected : [])
  }
  var center: some View {
    List {
      Section {
        Button { path.append(.profile) } label: {
          HStack(spacing: 16) {
            FeedbackPortrait(source: avatar, size: 64)
            Text(nickname.isEmpty ? "设置个人资料" : nickname).font(.title2.bold())
            Spacer()
            Image(systemName: "chevron.right").font(.footnote).foregroundStyle(.secondary)
          }.padding(.vertical, 10).contentShape(Rectangle())
        }.foregroundStyle(.primary).accessibilityLabel("个人资料")
      }
      Section {
        NavigationLink(value: Page.mine) { Label("我的反馈", systemImage: "bubble.left") }
          .badge(store.board.unread.count)
      }
      Section {
        NavigationLink(value: Page.updates) { Label("最近更新", systemImage: "clock.arrow.circlepath") }
        NavigationLink(value: Page.privacy) { Label("隐私与使用说明", systemImage: "checkmark.shield") }
        NavigationLink(value: Page.about) { Label("关于悟空造物", systemImage: "info.circle") }
      }
    }.navigationTitle("个人中心").navigationBarTitleDisplayMode(.inline)
      .refreshable { await store.syncBoard() }
  }
  func recommendation(_ i: Int) -> some View {
    Button { path.append(.product(i)) } label: {
      ProductHero(i: i, product: store.products[i])
    }.buttonStyle(.plain).accessibilityIdentifier("card\(i)")
      .onScrollVisibilityChange(threshold: 0.5) { visible in
        if visible && path.isEmpty && store.exposed.insert(i).inserted { store.event("visible") }
      }
  }
  func intro(_ first: Bool) -> some View {
    let ready = !first || !launching || reduceMotion
    return GeometryReader { bounds in
      ScrollView {
        VStack(spacing: 0) {
          Spacer(minLength: 24)
          let width = min(390, bounds.size.width * 0.82, bounds.size.height * 0.51)
          HStack(spacing: width * 0.04) {
            ForEach(0..<3, id: \.self) { i in
              let h = width * 0.705
              DevicePreview(i:i).frame(width:width * 0.306, height:h)
                .frame(width: width * 0.306, height: ready ? h : h * 0.48)
                .clipped().opacity(ready ? 1 : 0)
                .offset(y: h * [0.06, -0.13, 0.11][i] + (ready ? 0 : 28))
                .animation(reduceMotion ? nil : .easeOut(duration: 0.65).delay(Double(i) * 0.10), value: ready)
            }
          }.frame(height: width / 1.08).accessibilityHidden(true)
          VStack(spacing: 16) {
            Text("发现下一款好工具。").font(.title.bold())
            Text("在悟空造物，发现新产品，体验新功能。")
              .font(.subheadline).foregroundStyle(.secondary).lineSpacing(7)
          }.multilineTextAlignment(.center).padding(.top, 32)
            .opacity(ready ? 1 : 0).offset(y: ready ? 0 : 9)
            .animation(reduceMotion ? nil : .easeOut(duration: 0.48).delay(0.3), value: ready)
          Spacer(minLength: 38)
          if first {
            Button { withAnimation(reduceMotion ? nil : .easeOut(duration: 0.22)) { entered = true } } label: {
              Text("进入首页").font(.headline).frame(maxWidth: 252)
            }
              .buttonStyle(.borderedProminent).buttonBorderShape(.capsule).controlSize(.large)
              .opacity(ready ? 1 : 0)
              .animation(reduceMotion ? nil : .easeOut(duration: 0.4).delay(0.4), value: ready)
          }
        }.padding(24).frame(maxWidth: .infinity, minHeight: bounds.size.height)
      }
    }
  }
  func detail(_ i: Int) -> some View {
    return ProductPage(
      store: store, i: i, open: { path.append(.product($0)) }, privacy: { path.append(.privacy) }, sendPrivate: { compose(i, $0) }
    ).navigationBarTitleDisplayMode(.inline)
      .toolbar { ShareLink(item: URL(string: "wukongstudio://product/\(i)")!) }
      .onAppear { store.event("open") }
  }
}
