import AVKit
import CryptoKit
import PhotosUI
import SwiftUI
import UniformTypeIdentifiers

struct Attachment: View {
  let value: String
  @State private var player: AVPlayer?
  @State private var temp: URL?
  var body: some View {
    Group {
      if value.hasPrefix("data:image"), let data = bytes(value), let img = UIImage(data: data) {
        Image(uiImage: img).resizable().scaledToFit().accessibilityLabel("图片附件")
      } else if let player {
        VideoPlayer(player: player).frame(height: 180)
      } else {
        Button(value.hasPrefix("data:audio") ? "播放语音" : "播放视频") {
          let ext =
            value.hasPrefix("data:audio")
            ? (value.hasPrefix("data:audio/mpeg")
              ? "mp3" : value.hasPrefix("data:audio/wav") ? "wav" : "m4a")
            : value.hasPrefix("data:video/quicktime") ? "mov" : "mp4"
          let u = URL.temporaryDirectory.appending(path: UUID().uuidString + "." + ext)
          if let data = bytes(value), (try? data.write(to: u)) != nil {
            temp = u
            player = AVPlayer(url: u)
            player?.play()
          }
        }
      }
    }.onDisappear { reset() }.onChange(of: value) { _, _ in reset() }
  }
  private func reset() {
    player?.pause()
    player = nil
    if let temp { try? FileManager.default.removeItem(at: temp) }
    temp = nil
  }
}
struct Compose: View {
  let store: Store, index: Int, reserve: Bool, finish: (Page) -> Void
  @State private var item = Entry()
  @AppStorage(ProcessInfo.processInfo.environment["WK_TEST"] == "1" ? "testfeedbackNickname" : "feedbackNickname") private var nickname = ""
  @AppStorage(ProcessInfo.processInfo.environment["WK_TEST"] == "1" ? "testfeedbackAvatar" : "feedbackAvatar") private var avatar = ""
  @State private var editingProfile = false
  private var publishing: Bool { !reserve && item.publish == true }
  @State private var ready = false
  @State private var loading = false
  @State private var photo: PhotosPickerItem?
  @State private var recorder: AVAudioRecorder?
  @State private var timer: Task<Void, Never>?
  @State private var importing = false
  @State private var clearing = false
  @State private var adding = false
  @State private var picking = false
  @State private var showEmail = false
  @State private var preview: UIImage?
  @Environment(\.dismiss) private var dismiss
  var key: String { "\(index)-\(reserve)" }
  var body: some View {
    Group {
      if reserve {
        Form {
          TextField("联系邮箱", text: $item.email).keyboardType(.emailAddress)
            .textInputAutocapitalization(.never).autocorrectionDisabled()
          Button("确认预约") { commit(true) }
          if store.busy { ProgressView(value: store.progress) }
        }
      } else {
        ScrollView {
          VStack(alignment: .leading, spacing: 0) {
            Text("写反馈").font(.title2.bold()).padding(.bottom, 16)
            if let i = names.firstIndex(of: item.product), i < store.products.count {
              HStack {
                AppMark(i: i, product: store.products[i], size: 56)
                VStack(alignment: .leading) {
                  Text(names[i]).font(.headline)
                  Text(summaries[i]).font(.subheadline).foregroundStyle(.secondary)
                }
              }.padding(.bottom, 24)
            }
            TextField("说说你的体验或建议", text: $item.note, axis: .vertical)
              .lineLimit(4...12).font(.body).accessibilityIdentifier("ideaNote")
              .padding(16).background(Color(uiColor: .secondarySystemBackground), in: RoundedRectangle(cornerRadius: 12)).padding(.bottom, 16)
            mediaGrid.padding(.bottom, 32)
            Divider()
            Menu {
              ForEach(names, id: \.self) { name in Button(name) { item.product = name } }
            } label: {
              HStack {
                Label("产品", systemImage: "square.grid.2x2")
                Spacer()
                Text(item.product).foregroundStyle(.secondary)
                Image(systemName: "chevron.down").font(.caption).foregroundStyle(.secondary)
              }.frame(minHeight: 56).contentShape(Rectangle())
            }.foregroundStyle(.primary).accessibilityLabel("产品").accessibilityValue(item.product)
            Divider()
            Menu {
              Button("仅团队可见") { item.publish = false }
              Button("公开反馈") { item.publish = true }
            } label: {
              HStack {
                Label("谁可以看", systemImage: publishing ? "globe" : "lock")
                Spacer()
                Text(publishing ? "公开反馈" : "仅团队可见").foregroundStyle(.secondary)
                Image(systemName: "chevron.down").font(.caption).foregroundStyle(.secondary)
              }.frame(minHeight: 56).contentShape(Rectangle())
            }.foregroundStyle(.primary).accessibilityLabel("谁可以看").disabled(recorder != nil)
            Divider()
            if publishing {
              let hidden = nickname.isEmpty || item.anonymous == true
              Button {
                if nickname.isEmpty { editingProfile = true }
                else { item.anonymous = !hidden }
              } label: {
                HStack {
                  Label("匿名发布", systemImage: "person")
                  Spacer()
                  Image(systemName: hidden ? "checkmark.square.fill" : "square")
                }.frame(minHeight: 56).contentShape(Rectangle())
              }.foregroundStyle(.primary).accessibilityLabel("匿名发布").accessibilityValue(hidden ? "已选" : "未选")
              Divider()
            } else if showEmail || !item.email.isEmpty {
              TextField("联系邮箱（选填）", text: $item.email).keyboardType(.emailAddress)
                .textInputAutocapitalization(.never).autocorrectionDisabled().frame(minHeight: 56)
              Divider()
            }
            if loading || store.busy { ProgressView().padding() }
          }.padding(.horizontal, 20)
        }
      }
    }.disabled(!ready || loading || store.busy)
    .navigationTitle(reserve ? "预约" + names[index] : "")
    .navigationBarTitleDisplayMode(.inline)
    .photosPicker(isPresented: $picking, selection: $photo,
                  matching: publishing ? .images : .any(of: [.images, .videos]), preferredItemEncoding: .compatible)
    .confirmationDialog("添加附件", isPresented: $adding) {
      Button("照片或视频") { picking = true }
      Button("录音") { Task { await record() } }
      Button("文件") { importing = true }
      Button("取消", role: .cancel) {}
    }
    .sheet(isPresented: Binding(get: { preview != nil }, set: { if !$0 { preview = nil } })) {
      if let preview { Image(uiImage: preview).resizable().scaledToFit() }
    }
    .sheet(isPresented: $editingProfile) { NavigationStack { ProfileEditor { item.anonymous = false } } }
    .interactiveDismissDisabled(loading || store.busy || recorder != nil)
    .scrollDismissesKeyboard(.interactively)
    .toolbar {
      if !reserve {
        ToolbarItem(placement: .cancellationAction) {
          Button { dismiss() } label: { Image(systemName: "xmark") }.disabled(loading || store.busy || recorder != nil).accessibilityLabel("返回")
        }
        ToolbarItem(placement: .topBarTrailing) {
          Menu {
            if !publishing { Button("联系邮箱") { showEmail = true } }
            Button(publishing ? "保存草稿" : "保存到本机") { commit(false) }
            if !item.note.isEmpty || !item.files.isEmpty || !item.email.isEmpty {
              Button("清空草稿", role: .destructive) { clearing = true }
            }
          } label: { Image(systemName: "ellipsis") }
            .accessibilityLabel("更多操作").disabled(!ready || loading || store.busy || recorder != nil)
        }
        ToolbarItem(placement: .confirmationAction) {
          Button { commit(true) } label: { Image(systemName: "arrow.up").font(.headline) }
            .buttonBorderShape(.circle)
            .buttonStyle(.borderedProminent)
            .accessibilityLabel(publishing ? "提交公开反馈" : "提交反馈")
            .disabled(!ready || loading || store.busy || recorder != nil || (item.note.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty && item.files.isEmpty))
        }
      }
    }
    .confirmationDialog("清空草稿和附件？", isPresented: $clearing, titleVisibility: .visible) {
      Button("清空", role: .destructive) { item = Entry(product: names[index]) }
    }
    .navigationBarBackButtonHidden(!reserve || store.busy || loading)
    .onAppear {
      if !ready {
        item =
          store.archive.drafts[key]
          ?? Entry(
            kind: reserve ? "预约" : "想法", product: names[index], note: reserve ? "希望参加体验" : "")
        ready = true
      }
    }
    .onChange(of: item) { _, _ in persist() }
    .onDisappear {
      if recorder != nil { stop() }
      persist()
    }
    .onChange(of: photo) { _, p in
      guard let p else { return }
      loading = true
      Task {
        defer {
          loading = false
          photo = nil
        }
        do {
          guard let data = try await p.loadTransferable(type: Data.self) else {
            throw Problem("无法读取附件")
          }
          try await add(data, p.supportedContentTypes.first ?? .image)
        } catch { store.error = error.localizedDescription }
      }
    }
    .fileImporter(isPresented: $importing, allowedContentTypes: [.image, .movie, .audio]) {
      result in
      guard case .success(let u) = result else { return }
      loading = true
      Task {
        defer { loading = false }
        let access = u.startAccessingSecurityScopedResource()
        defer { if access { u.stopAccessingSecurityScopedResource() } }
        do {
          try await add(
            Data(contentsOf: u, options: .mappedIfSafe),
            UTType(filenameExtension: u.pathExtension) ?? .data)
        } catch { store.error = error.localizedDescription }
      }
    }
  }
  private var mediaGrid: some View {
    VStack(alignment: .leading, spacing: 10) {
      LazyVGrid(columns: Array(repeating: GridItem(.flexible(), spacing: 9), count: 3), spacing: 9) {
        ForEach(item.files.indices, id: \.self) { i in
          let value = item.files[i]
          if value.hasPrefix("data:image"), let data = bytes(value), let image = UIImage(data: data) {
            Button { preview = image } label: {
              Color.clear.aspectRatio(1, contentMode: .fit)
                .overlay(Image(uiImage: image).resizable().scaledToFill()).clipped()
            }.accessibilityLabel("查看图片").overlay(alignment: .topTrailing) { removeButton(i) }
              .clipShape(.rect(cornerRadius: 6))
          }
        }
        Button {
          if recorder != nil { stop() }
          else if publishing { picking = true }
          else { adding = true }
        } label: {
          RoundedRectangle(cornerRadius: 6).fill(Color.secondary.opacity(0.10))
            .aspectRatio(1, contentMode: .fit)
            .overlay(Image(systemName: recorder == nil ? "plus" : "stop.circle.fill")
              .font(.system(size: 31, weight: .light)).foregroundStyle(recorder == nil ? Color.secondary : Color.red))
        }.accessibilityLabel(recorder == nil ? "添加附件" : "停止录音")
      }
      ForEach(item.files.indices, id: \.self) { i in
        if !item.files[i].hasPrefix("data:image") {
          HStack { Attachment(value: item.files[i]).id(item.files[i].hashValue); Spacer(); removeButton(i) }
        }
      }
    }
  }
  private func removeButton(_ i: Int) -> some View {
    Button { if item.files.indices.contains(i) { item.files.remove(at: i) } } label: {
      Image(systemName: "xmark").font(.caption).foregroundStyle(.white)
        .frame(width: 32, height: 32).background(.black.opacity(0.55))
    }.accessibilityLabel("移除")
  }
  func persist() {
    guard ready else { return }
    store.archive.drafts[key] =
      item.note.isEmpty && item.email.isEmpty && item.files.isEmpty ? nil : item
    store.archive.drafts[key]?.created = Date().timeIntervalSince1970 * 1000
    do { try store.save() } catch { store.error = "草稿保存失败" }
  }
  func commit(_ send: Bool) {
    guard ready && !store.busy else { return }
    item.email = item.email.trimmingCharacters(in: .whitespacesAndNewlines)
    guard !item.note.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty || !item.files.isEmpty
    else {
      store.error = "请写点内容或添加附件"
      return
    }
    if publishing {
      guard send else {
        item.created = Date().timeIntervalSince1970 * 1000
        store.archive.drafts[key] = item
        do { try store.save(); ready = false; finish(.mine) }
        catch { store.error = "草稿保存失败" }
        return
      }
      guard let product = names.prefix(3).firstIndex(of: item.product) else {
        store.error = "请选择要公开反馈的产品"; return
      }
      guard item.note.unicodeScalars.count <= 2000, item.files.allSatisfy({ $0.hasPrefix("data:image/") }) else {
        store.error = "公开反馈最多 2000 字，仅支持图片"; return
      }
      let hidden = nickname.isEmpty || item.anonymous == true
      var payload: [String: Any] = ["owner":store.archive.owner, "product":product, "id":item.id,
        "note":item.note, "files":item.files, "anonymous":hidden]
      if !hidden { payload["nickname"] = nickname; payload["avatar"] = avatar }
      loading = true
      Task {
        defer { loading = false }
        do {
          let data = try await store.call("comments/post",payload)
          guard (try JSONSerialization.jsonObject(with:data) as? [String:Bool])?["ok"] == true
          else { throw Problem("未收到确认") }
          ready = false
          store.archive.drafts[key] = nil
          try store.save()
          finish(.mine)
        } catch { store.error = error.localizedDescription }
      }
      return
    }
    guard
      (!reserve && item.email.isEmpty)
        || item.email.range(of: #"^[^@\s]+@[^@\s]+\.[^@\s]+$"#, options: .regularExpression) != nil
    else {
      store.error = "请检查邮箱"
      return
    }
    guard item.note.count <= 10000, item.email.count <= 320 else {
      store.error = "内容过长"
      return
    }
    let old = store.archive
    if reserve {
      let same: (Entry) -> Bool = { $0.kind == "预约" && $0.product == item.product && $0.email == item.email }
      if let prior = store.rows.first(where: same) ?? store.archive.saved.first(where: same) {
        item.id = prior.id
      } else {
        let seed = [store.archive.owner, item.product, item.email].joined(separator: "\u{0}")
        let hex = SHA256.hash(data: Data(seed.utf8)).map { String(format: "%02x", $0) }.joined()
        item.id = [0..<8,8..<12,12..<16,16..<20,20..<32].map { String(hex.dropFirst($0.lowerBound).prefix($0.count)) }.joined(separator: "-")
      }
      store.archive.saved.removeAll { $0.id == item.id }
    }
    item.created = Date().timeIntervalSince1970 * 1000
    store.archive.saved.insert(item, at: 0)
    store.archive.drafts[key] = nil
    do { try store.save() } catch {
      store.archive = old
      store.error = "保存失败"
      return
    }
    ready = false
    if send {
      Task {
        _ = await store.send(item)
        finish(.mine)
      }
    } else {
      finish(.mine)
    }
  }
  func record() async {
    loading = true
    defer { loading = false }
    guard await AVAudioApplication.requestRecordPermission() else {
      store.error = "未获麦克风权限，仍可输入文字"
      return
    }
    do {
      let session = AVAudioSession.sharedInstance()
      try session.setCategory(.playAndRecord, options: .defaultToSpeaker)
      try session.setActive(true)
      let r = try AVAudioRecorder(
        url: URL.temporaryDirectory.appending(path: UUID().uuidString + ".m4a"),
        settings: [
          AVFormatIDKey: kAudioFormatMPEG4AAC, AVSampleRateKey: 44100, AVNumberOfChannelsKey: 1,
        ])
      guard r.record(forDuration: 120) else { throw Problem("录音失败") }
      recorder = r
      timer = Task {
        try? await Task.sleep(for: .seconds(120))
        if !Task.isCancelled { stop() }
      }
    } catch { store.error = error.localizedDescription }
  }
  func stop() {
    guard let r = recorder else { return }
    timer?.cancel()
    r.stop()
    recorder = nil
    try? AVAudioSession.sharedInstance().setActive(false)
    loading = true
    Task {
      defer {
        loading = false
        try? FileManager.default.removeItem(at: r.url)
      }
      do {
        try await add(Data(contentsOf: r.url), .mpeg4Audio)
        persist()
      } catch { store.error = error.localizedDescription }
    }
  }
  func add(_ input: Data, _ type: UTType) async throws {
    item.files = try await addingMedia(input, type, to: item.files)
  }
}
private struct Attachments: View {
  let store: Store
  let entry: Entry
  @State private var loaded: [String]?
  @State private var loading = false
  var body: some View {
    let files = loaded ?? entry.files
    if files.isEmpty, let count = entry.fileCount, count > 0 {
      Button("查看附件（\(count)）") {
        loading = true
        Task {
          defer { loading = false }
          do { loaded = try await store.files(for: entry) } catch { store.error = "附件读取失败，请重试" }
        }
      }.disabled(loading)
    } else {
      ForEach(files.indices, id: \.self) { Attachment(value: files[$0]) }
    }
  }
}
struct Records: View {
  let store: Store
  let resumeDraft: (Int, Bool) -> Void
  @State private var filter = "全部"
  @State private var expanded: String?
  @State private var removing: Entry?
  @State private var deletingCopy = false
  @Environment(\.scenePhase) private var phase

  private struct Item: Identifiable {
    let entry: Entry
    var local: Entry?
    var sent = false
    var draft: String?
    var id: String { (entry.kind == "公开反馈" ? "public:" : "idea:") + entry.id }
  }
  private var items: [Item] {
    let local = Dictionary(store.archive.saved.map { ($0.id, $0) }, uniquingKeysWith: { first, _ in first })
    let sent = Set(store.rows.filter { $0.kind != "公开反馈" }.map(\.id))
    var result = store.rows.map { Item(entry: $0, local: $0.kind == "公开反馈" ? nil : local[$0.id], sent: true) }
    result += store.archive.saved.filter { !sent.contains($0.id) }.map { Item(entry: $0, local: $0) }
    result += store.archive.drafts.map { Item(entry: $0.value, draft: $0.key) }
    return result.filter { filter == "全部" || ($0.sent ? "已提交" : "本机") == filter }
      .sorted { ($0.entry.created ?? 0) > ($1.entry.created ?? 0) }
  }
  private func refresh() async {
    await store.mine(silent: true)
    await store.syncBoard(read: filter == "动态")
  }
  var body: some View {
    List {
      HStack(spacing: 2) {
        ForEach(["全部","本机","已提交","动态"], id: \.self) { label in
          Button { filter = label } label: {
            Text(label + (label == "动态" && !store.board.unread.isEmpty ? " •" : ""))
              .font(.subheadline).frame(maxWidth: .infinity, minHeight: 40)
              .foregroundStyle(filter == label ? Color.accentColor : Color.primary)
              .background(filter == label ? Color.accentColor.opacity(0.1) : Color.clear,
                          in: RoundedRectangle(cornerRadius: 11))
          }.buttonStyle(.plain).accessibilityLabel(label)
            .accessibilityIdentifier("ideas-" + label)
            .accessibilityAddTraits(filter == label ? .isSelected : [])
        }
      }.padding(4).listRowInsets(EdgeInsets())
      if filter == "动态" {
        Section { ProgressInbox(store: store) }
      } else {
        if !store.ideasSynced { Text("尚未同步").foregroundStyle(.secondary) }
        let visible = items
        if visible.isEmpty { Text("暂无记录").foregroundStyle(.secondary) }
        Section { ForEach(visible) { item in card(item) } }.buttonStyle(.borderless)
      }
    }
    .id(filter)
    .listSectionSpacing(14)
    .navigationTitle("我的反馈").navigationBarTitleDisplayMode(.inline)
    .toolbar { Button("刷新", systemImage: "arrow.clockwise") { Task { await refresh() } } }
    .safeAreaInset(edge: .bottom) {
      if store.busy { ProgressView(value: store.progress).padding().background(.bar) }
    }
    .task { await refresh() }
    .refreshable { await refresh() }
    .onChange(of: phase) { _, value in if value == .active { Task { await refresh() } } }
    .onChange(of: filter) { _, value in
      if value == "动态" { Task { await store.syncBoard(read: true) } }
    }
    .confirmationDialog(
      deletingCopy ? "只删除本机副本？" : removing?.kind == "公开反馈" ? "删除公开反馈和附件？" : "撤回提交？已有本机副本会保留。",
      isPresented: Binding(get: { removing != nil }, set: { if !$0 { removing = nil } }),
      titleVisibility: .visible, presenting: removing
    ) { x in
      Button("确认", role: .destructive) {
        if deletingCopy {
          let old = store.archive.saved
          store.archive.saved.removeAll { $0.id == x.id }
          do { try store.save() } catch { store.archive.saved = old; store.error = "删除失败" }
        } else { Task { await store.withdraw(x) } }
      }
    }
  }
  private func card(_ item: Item) -> some View {
    let x = item.entry
    let state = item.draft != nil ? "草稿" : item.sent ? (x.status == "新收" ? "已提交" : x.status ?? "已提交") : store.ideasSynced ? (x.status == "已归档" ? "已归档" : "仅本机") : "本机记录"
    let open = expanded == item.id
    return VStack(alignment: .leading, spacing: 8) {
      Button { expanded = open ? nil : item.id } label: {
        VStack(alignment: .leading, spacing: 5) {
          HStack(spacing: 9) {
            Text(x.product + (x.kind == "预约" ? " · 预约" : "")).font(.subheadline.weight(.semibold))
            if let stamp = x.created {
              let date = Date(timeIntervalSince1970: stamp / 1000)
              let style = Date.FormatStyle().month().day().locale(Locale(identifier: "zh_CN"))
              Text(date.formatted(Calendar.current.isDate(date, equalTo: Date(), toGranularity: .year) ? style : style.year()))
                .font(.caption).foregroundStyle(.secondary)
            }
            Spacer()
            Text(state).font(.caption).foregroundStyle((x.reply ?? "").isEmpty ? Color.secondary : Color.accentColor)
            Image(systemName: open ? "chevron.up" : "chevron.down").font(.caption2).foregroundStyle(.secondary)
          }
          Text(x.note.isEmpty ? "附件反馈" : x.note).font(.subheadline).lineLimit(open ? nil : 1)
            .fixedSize(horizontal: false, vertical: true)
            .multilineTextAlignment(.leading)
        }.fixedSize(horizontal: false, vertical: true).contentShape(Rectangle())
      }.buttonStyle(.plain).accessibilityIdentifier("record-" + x.id)
        .accessibilityValue(open ? "已展开" : "已收起")
      if open {
      if item.sent && x.kind != "预约" { Text(x.kind == "公开反馈" ? "公开反馈" : "仅团队可见").font(.caption).foregroundStyle(.secondary) }
      if !x.email.isEmpty { Text(x.email).font(.footnote).textSelection(.enabled) }
      Attachments(store: store, entry: x)
      if let reply = x.reply, !reply.isEmpty {
        Text("团队回复　" + reply).font(.subheadline).foregroundStyle(.secondary)
          .padding(.leading, 10).overlay(alignment: .leading) { Rectangle().fill(.quaternary).frame(width: 2) }
      }
      HStack {
        Spacer()
        if let draft = item.draft, let index = Int(draft.split(separator:"-").first ?? ""), names.indices.contains(index) {
          Button("继续写") { resumeDraft(index, x.kind == "预约") }.buttonStyle(.borderless)
        } else if item.sent {
          Button(x.kind == "公开反馈" ? "删除反馈" : "撤回") { deletingCopy = false; removing = x }
        } else if store.ideasSynced {
          Button("提交给团队") { Task { if await store.send(x) { filter = "全部"; await refresh() } } }
        }
        if let copy = item.local {
          Menu {
            Button(copy.status == "已归档" ? "取消归档" : "本机归档") {
              guard let index = store.archive.saved.firstIndex(where: { $0.id == copy.id }) else { return }
              let old = store.archive.saved[index].status
              store.archive.saved[index].status = old == "已归档" ? nil : "已归档"
              do { try store.save() } catch {
                store.archive.saved[index].status = old
                store.error = "保存失败"
              }
            }
            Button("删除本机副本", role: .destructive) { deletingCopy = true; removing = copy }
          } label: { Image(systemName: "ellipsis").frame(minWidth: 36, minHeight: 36) }
            .accessibilityLabel("管理本机副本")
        }
      }.font(.subheadline)
      }
    }.padding(.vertical, 2).disabled(store.busy)
  }
}
