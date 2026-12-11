import PhotosUI
import SwiftUI

private struct Photo: Identifiable {
  let id = UUID()
  let image: UIImage
}
struct SectionTitle: View {
  let title: String, selected: Bool
  var body: some View {
    Text(title).font(.title2.weight(selected ? .bold : .medium))
      .foregroundStyle(selected ? Color.primary : Color.secondary)
      .frame(minHeight: 44)
      .overlay(alignment: .bottom) {
        if selected { Capsule().fill(Color.primary).frame(width: 22, height: 2) }
      }.contentShape(Rectangle())
  }
}

extension Product {
  var availability: String {
    if target != nil { return state == "beta" ? "开放体验" : "已上线" }
    return state == "building" ? "开发中" : "筹备中"
  }
}

private let symbols = ["leaf.fill", "chart.xyaxis.line", "fork.knife"]
private let colors: [Color] = [.green, .blue, .orange]
let summaries = ["饮食记录与回顾", "市场与持仓对照", "个性化餐厅推荐"]

struct AppMark: View {
  let i: Int
  var product: Product? = nil
  var size: CGFloat = 52
  var body: some View {
    Group {
      if let data = bytes(product?.icon ?? ""), let image = UIImage(data: data) {
        Image(uiImage: image).resizable().scaledToFill()
      } else {
        Image(systemName: symbols[i]).font(.system(size: size * 0.46, weight: .medium))
          .foregroundStyle(.white).frame(width: size, height: size)
          .background(colors[i].gradient)
      }
    }.frame(width: size, height: size).clipShape(.rect(cornerRadius: size * 0.23))
      .accessibilityHidden(true)
  }
}

// A scaled concept screen for the storefront. Published screenshots take precedence.
struct DevicePreview: View {
  let i: Int
  var product: Product? = nil
  var page = 0
  private var heading: String {
    [["今日饮食","饮食回顾","用餐时间"],["市场走势","持仓对照","收盘回顾"],["今晚吃什么","用餐偏好","餐厅建议"]][i][page]
  }
  private var rows: [String] {
    let meals = [["早餐","午餐","晚餐"],["燕麦、鸡蛋和牛奶","鸡肉饭、时蔬","还没有记录"],["早餐  08:15","午餐  12:20","晚餐  待记录"]]
    let dining = [["今晚 7:00","两人用餐","附近"],["安静，适合聊天","地中海风味","靠窗座位"],["街角小馆","适合两人用餐","步行可达"]]
    return (i == 0 ? meals : dining)[page]
  }
  private var sample: some View {
    VStack(alignment: .leading, spacing: 15) {
      Text(heading).font(.system(size: 25, weight: .bold))
      if i == 1 {
        HStack { Text(page == 2 ? "今日" : "近一个月"); Spacer(); Image(systemName: "chevron.down") }
          .font(.system(size: 13)).foregroundStyle(.secondary)
        Canvas { ctx, size in
          for n in 0...3 {
            var grid = Path()
            let y = size.height * CGFloat(n) / 3
            grid.move(to: CGPoint(x:0,y:y)); grid.addLine(to: CGPoint(x:size.width,y:y))
            ctx.stroke(grid,with:.color(.gray.opacity(0.18)),lineWidth:1)
          }
          for (j, values) in [[72,64,67,51,60,47,52,39,47,36,38,28],[85,71,78,36,46,22,35,17,26,14,18,4]].enumerated() {
            if j == 0 && page == 0 { continue }
            var line = Path()
            line.addLines(values.enumerated().map { CGPoint(x:CGFloat($0.offset)*size.width/11,y:CGFloat($0.element)*size.height/100) })
            ctx.stroke(line,with:.color(j == 0 ? .orange : .blue),style:StrokeStyle(lineWidth:3,lineJoin:.round))
          }
        }.frame(height: 112)
        HStack {
          Label("市场",systemImage:"circle.fill").foregroundStyle(.blue)
          if page != 0 { Label("持仓",systemImage:"circle.fill").foregroundStyle(.orange) }
        }.font(.system(size:13))
        if page == 2 { Text("今天值得回看的变化").font(.system(size:17,weight:.medium)) }
      } else {
        ForEach(0..<3, id: \.self) { j in
          HStack(spacing: 12) {
            Image(systemName: (i == 0 ? ["sunrise.fill","sun.max.fill","moon.fill"] : [["clock.fill","person.2.fill","map.fill"],["speaker.wave.1.fill","fork.knife","sun.max.fill"],["storefront.fill","person.2.fill","figure.walk"]][page])[j])
              .foregroundStyle(colors[i]).frame(width: 30,height: 30)
            Text(rows[j])
              .font(.system(size: 17, weight: .medium))
            Spacer()
            Image(systemName:"chevron.right").font(.system(size:12)).foregroundStyle(.tertiary)
          }.padding(12).background(.white,in:RoundedRectangle(cornerRadius:16))
        }
      }
      Spacer()
    }.padding(.horizontal, 18).padding(.top, 65)
      .background(i == 1 ? Color.white : Color(uiColor:.systemGroupedBackground))
      .environment(\.colorScheme,.light)
  }
  var body: some View {
    GeometryReader { g in
      ZStack(alignment:.top) {
        Group {
          if let first = product?.images.first, let data = bytes(first), let image = UIImage(data:data) {
            Image(uiImage:image).resizable().scaledToFit().padding(.top,45).frame(maxHeight:.infinity,alignment:.top).background(.white)
          } else { sample }
        }.frame(width:260,height:540).clipShape(.rect(cornerRadius:36))
        Capsule().fill(.black).frame(width:74,height:20).padding(.top,10)
      }.padding(7).background(.black,in:RoundedRectangle(cornerRadius:43))
        .overlay(RoundedRectangle(cornerRadius:43).strokeBorder(.gray,lineWidth:2))
        .scaleEffect(g.size.width/274,anchor:.topLeading)
    }.environment(\.colorScheme,.light).foregroundStyle(.black).accessibilityHidden(true)
  }
}

private struct ConceptPoster: View {
  let i: Int, page: Int
  private var title: String {
    [["记下每一餐","回看一天","了解用餐节奏"],["看清市场走势","对照自己的持仓","收盘后再回看"],["定好时间和人数","说说用餐偏好","选一家合适的店"]][i][page]
  }
  var body: some View {
    VStack(spacing: 18) {
      Text(title).font(.system(size:19,weight:.bold)).foregroundStyle(.black)
      DevicePreview(i:i,page:page).frame(width:166,height:242)
        .shadow(color:.black.opacity(0.13),radius:9,y:4)
    }.padding(.top,24).frame(width:208,height:300,alignment:.top)
      .background(Color.white.overlay(colors[i].opacity(0.12)))
      .environment(\.colorScheme,.light).clipped()
  }
}

struct ProductHero: View {
  let i: Int, product: Product
  @Environment(\.dynamicTypeSize) private var typeSize
  var body: some View {
    let cover = bytes(product.cover).flatMap(UIImage.init(data:))
    HStack(spacing: 8) {
      VStack(alignment:.leading,spacing:7) {
        Text(product.availability).font(.caption.weight(.medium)).foregroundStyle(.secondary)
        Text(names[i]).font(.largeTitle.bold())
        Text(summaries[i]).font(.subheadline).fixedSize(horizontal:false,vertical:true)
        Image(systemName:"arrow.right.circle.fill").font(.title2).padding(.top,10).accessibilityHidden(true)
      }.frame(maxWidth:.infinity,alignment:.leading).padding(.leading,22).padding(.vertical,20)
      if cover == nil && typeSize < .xxLarge {
        DevicePreview(i:i,product:product).frame(maxWidth:170).frame(height:174)
          .padding(.top,24).padding(.trailing,20).shadow(color:.black.opacity(0.16),radius:12,y:6)
      }
    }.frame(maxWidth:.infinity,minHeight:198,alignment:.leading)
      .foregroundStyle(cover == nil ? Color.primary : Color.white)
      .background {
        if let cover {
          GeometryReader { g in
            Image(uiImage:cover).resizable().scaledToFill().frame(width:g.size.width,height:g.size.height)
              .overlay(LinearGradient(colors:[.black.opacity(0.78),.black.opacity(0.18)],startPoint:.leading,endPoint:.trailing))
          }
        } else {
          Color(uiColor:.secondarySystemBackground).overlay(colors[i].opacity(0.065))
        }
      }.clipShape(.rect(cornerRadius:23)).contentShape(Rectangle())
  }
}

struct ProductPage: View {
  let store: Store, i: Int, open: (Int) -> Void, privacy: () -> Void, sendPrivate: (Bool) -> Void
  @State private var comments = false
  @State private var photo: Photo?
  var p: Product { store.products[i] }
  private var developer: String {
    guard let name = p.developer, !name.isEmpty else { return "悟空造物" }
    return name
  }
  var body: some View {
    ScrollViewReader { reader in
    ScrollView {
      VStack(alignment: .leading, spacing: 20) {
        HStack(spacing: 16) {
          AppMark(i:i,product:p,size:78)
          VStack(alignment:.leading,spacing:5) {
            Text(names[i]).font(.title.bold())
            Text(summaries[i]).font(.subheadline).foregroundStyle(.secondary)
            Text(p.availability).font(.caption.weight(.medium)).foregroundStyle(.secondary)
          }
        }
        HStack(spacing: 26) {
          ForEach([false, true], id: \.self) { feedback in
            Button { comments = feedback } label: {
              SectionTitle(title: feedback ? "反馈" : "详情", selected: comments == feedback)
            }.buttonStyle(.plain).accessibilityAddTraits(comments == feedback ? .isSelected : [])
          }
        }
        if !comments { details.tint(.primary) }
        Community(store: store, i: i, photo: $photo, visible: comments).frame(
          height: comments ? nil : 0
        ).clipped().opacity(comments ? 1 : 0).allowsHitTesting(comments).accessibilityHidden(
          !comments)
      }.padding().id("productTop")
    }.refreshable { await store.load() }.sheet(item: $photo) { x in
      NavigationStack {
        ZoomPhoto(image: x.image).toolbar { Button("关闭") { photo = nil } }
      }
    }
      .safeAreaInset(edge: .bottom, spacing: 0) {
        HStack(spacing: 12) {
          Button { sendPrivate(false) } label: {
            Label("写反馈", systemImage: "square.and.pencil").font(.headline)
              .padding(.horizontal, 18).frame(minHeight: 48).background(Color(uiColor: .secondarySystemBackground), in: Capsule())
          }.buttonStyle(.plain).accessibilityLabel("写反馈")
          Button {
            guard let url = p.target else { sendPrivate(true); return }
            UIApplication.shared.open(url) { ok in
              if ok { store.event("launch") } else { store.error = "无法打开产品" }
            }
          } label: {
            Text(p.target == nil ? "预约体验" : (p.state == "beta" ? "体验 Beta" : "打开产品"))
              .font(.headline).multilineTextAlignment(.center)
              .padding(.horizontal, 18).padding(.vertical, 10)
              .frame(maxWidth: .infinity, minHeight: 50)
              .foregroundStyle(.white).background(Color.accentColor, in: Capsule())
              .contentShape(Capsule())
          }.buttonStyle(.plain)
        }
        .frame(maxWidth: 520).padding(.horizontal, 20).padding(.top, 12).padding(.bottom, 6)
        .frame(maxWidth: .infinity)
        .background {
          LinearGradient(colors: [.clear, Color(uiColor: .systemBackground), Color(uiColor: .systemBackground)],
                         startPoint: .top, endPoint: .bottom)
            .padding(.top, -18).ignoresSafeArea(edges: .bottom).allowsHitTesting(false)
        }
      }
    }
  }

  private struct FeedbackSurface: ViewModifier {
    func body(content: Content) -> some View {
      if #available(iOS 26.0, *) {
        content.glassEffect(.regular.interactive(), in: Circle())
      } else {
        content.background(Color(uiColor: .secondarySystemBackground), in: Circle())
      }
    }
  }

  @ViewBuilder private var details: some View {
    let previews = p.images.compactMap { bytes($0).flatMap(UIImage.init(data:)) }
    if p.images.isEmpty || !previews.isEmpty {
      Text(p.images.isEmpty ? "概念预览" : "产品预览").font(.headline).padding(.bottom,-8)
      ScrollView(.horizontal) {
        HStack(spacing: 12) {
          if p.images.isEmpty {
            ForEach(0..<3, id: \.self) { j in
              let poster = ConceptPoster(i:i,page:j)
              Button {
                let renderer = ImageRenderer(content: poster)
                renderer.scale = 3
                if let image = renderer.uiImage { photo = Photo(image:image) }
              } label: {
                poster.clipShape(.rect(cornerRadius:18))
              }.buttonStyle(.plain).accessibilityLabel("放大第\(j+1)张概念预览")
                .accessibilityIdentifier("preview-\(j)")
            }
          } else {
            ForEach(previews.indices, id: \.self) { j in
              Button { photo = Photo(image:previews[j]) } label: {
                Image(uiImage:previews[j]).resizable().scaledToFit().frame(height:278)
                  .clipShape(.rect(cornerRadius:16))
              }.accessibilityLabel("放大第\(j+1)张截图").accessibilityIdentifier("preview-\(j)")
            }
          }
        }
      }.scrollIndicators(.hidden)
    }
    Text(p.description.isEmpty ? scenes[i] : p.description).lineSpacing(5)
    Divider()
    if store.board.active.contains(where: { $0.product == i }) {
      NavigationLink(value: Page.topics(i)) {
        HStack { Text("即将推出"); Spacer(); Image(systemName: "chevron.right").font(.caption) }
          .contentShape(Rectangle())
      }
    }
    DisclosureGroup {
      VStack(alignment: .leading, spacing: 12) {
        if let why = p.why, !why.isEmpty { Text(why) }
        let defaults = ["饮食记录\n回看每日饮食", "市场走势\n持仓对照", "用餐偏好\n餐厅推荐"]
        let features = p.features ?? ""
        Text((features.isEmpty ? defaults[i] : features).split(separator: "\n").map { "•  " + $0 }.joined(separator: "\n")).lineSpacing(6)
        Text(["早餐吃了燕麦和鸡蛋，午餐拍照记录，晚上一起回看。", "选择近一个月，对照市场和持仓的走势。", "两人晚餐，想找安静、适合聊天的餐厅。"][i])
          .font(.subheadline).foregroundStyle(.secondary)
      }.padding(.vertical, 10).frame(maxWidth: .infinity, alignment: .leading)
    } label: { Text(p.target == nil ? "功能方向与场景" : "功能与场景").fontWeight(.medium) }
    let notes = store.releases.filter { $0.product == i }
    let legacy = p.history ?? ""
    if !notes.isEmpty || !legacy.isEmpty {
      NavigationLink {
        ScrollView {
          VStack(alignment: .leading, spacing: 40) {
            ForEach(notes) { note in releaseRow(note, preview: false) }
            if !legacy.isEmpty { Text(legacy).lineSpacing(5) }
          }.frame(maxWidth: .infinity, alignment: .leading).padding(20)
        }.navigationTitle("版本历史记录").navigationBarTitleDisplayMode(.large)
      } label: {
        VStack(alignment: .leading, spacing: 12) {
          HStack {
            Text("新功能").font(.title2.bold())
            Image(systemName: "chevron.right").foregroundStyle(.secondary)
          }
          if let latest = notes.first { releaseRow(latest, preview: true) }
          else { Text(legacy).lineLimit(3) }
        }.frame(maxWidth: .infinity, alignment: .leading).contentShape(Rectangle())
      }.buttonStyle(.plain)
    }
    DisclosureGroup {
      VStack(alignment: .leading, spacing: 12) {
        let metadata = [p.version, p.platform, p.updated].compactMap { $0 }.filter { !$0.isEmpty }
        if !metadata.isEmpty { Text(metadata.joined(separator: " · ")) }
        Text("开发者　" + developer)
        if let url = URL(string: p.privacy ?? ""), url.scheme == "https" {
          Link("隐私政策", destination: url)
        } else {
          Button("悟空造物隐私说明", action: privacy)
        }
      }.padding(.vertical, 10).frame(maxWidth: .infinity, alignment: .leading)
    } label: { Text("产品信息与隐私").fontWeight(.medium) }
    Divider()
    Text("更多产品").font(.title3.bold())
    ForEach((0..<3).filter { $0 != i }, id: \.self) { j in
      Button {
        open(j)
      } label: {
        HStack {
          AppMark(i:j,product:store.products[j],size:50)
          VStack(alignment: .leading) {
            Text(names[j]).bold()
            Text(lines[j]).font(.subheadline).foregroundStyle(.secondary)
          }
          Spacer()
          Image(systemName: "chevron.right")
        }
      }.buttonStyle(.plain)
    }
  }
}
private struct Comment: Decodable, Identifiable {
  let nickname: String?, avatar: String?
  let featured: Bool?
  let id: String, note: String, state: String, reply: String
  let created: Double
  let count: Int, likes: Int
  let mine: Bool, liked: Bool
}
private struct Feed: Decodable {
  let items: [Comment]
  let more: Bool
}
private struct Community: View {
  let store: Store, i: Int
  @Binding var photo: Photo?
  let visible: Bool
  @State private var hot = false
  @State private var more = false
  @State private var busy = false
  @State private var rows = [Comment]()
  @State private var images = [String: [String]]()
  @State private var deleting: Comment?
  func api(_ path: String, _ values: [String: Any]) async throws -> Data {
    try await store.call(
      "comments/" + path,
      values.merging(["owner": store.archive.owner, "product": i]) { a, _ in a })
  }
  func run(_ action: @escaping () async throws -> Void) {
    guard !busy else { return }
    busy = true
    Task {
      defer { busy = false }
      do { try await action() } catch { store.error = error.localizedDescription }
    }
  }
  func loadImages(_ x: Comment) async throws {
    images[x.id] = try JSONDecoder().decode(
      [String].self, from: try await api("images", ["id": x.id]))
  }
  func load(_ append: Bool = false) async throws {
    let feed = try JSONDecoder().decode(
      Feed.self, from: try await api("list", ["hot": hot, "offset": append ? rows.count : 0]))
    if !append {
      rows = []
      images = [:]
    }
    rows.append(contentsOf: feed.items.filter { x in !rows.contains { $0.id == x.id } })
    more = feed.more
  }
  var body: some View {
    VStack(alignment: .leading, spacing: 16) {
      HStack {
        Picker("反馈排序", selection: $hot) {
          Text("最新").tag(false)
          Text("热门").tag(true)
        }.pickerStyle(.segmented)
        Button { run { try await load() } } label: {
          Image(systemName: "arrow.clockwise").frame(width: 44, height: 44)
        }.accessibilityLabel("刷新")
      }
      if busy { ProgressView() } else if rows.isEmpty { Text("还没有反馈").foregroundStyle(.secondary) }
      ForEach(rows) { x in
        VStack(alignment: .leading, spacing: 7) {
          Divider().padding(.bottom, 6)
          let name = (x.nickname ?? "").isEmpty ? "匿名用户" : (x.nickname ?? "")
          HStack(spacing: 11) {
            FeedbackPortrait(source: x.avatar ?? "", size: 42)
              .accessibilityHidden(true)
            Text(name).font(.body.weight(.semibold))
            if x.featured == true {
              Text("官方精选").font(.caption.weight(.semibold)).foregroundStyle(Color.accentColor)
            }
          }.padding(.bottom, 3)
          if !x.note.isEmpty { ReviewText(value: x.note) }
          if let pics = images[x.id] {
            thumbnails(pics)
          } else if x.count > 0 {
            Button("查看图片（\(x.count)）") {
              run { try await loadImages(x) }
            }.task(id: x.id) { try? await loadImages(x) }
          }
          if !x.reply.isEmpty {
            VStack(alignment: .leading, spacing: 5) {
              Text("官方回复").font(.footnote.weight(.semibold)).foregroundStyle(Color.accentColor)
              Text(x.reply).font(.subheadline).lineSpacing(3)
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            .padding(.horizontal, 14).padding(.vertical, 12)
            .background(Color.primary.opacity(0.05), in: RoundedRectangle(cornerRadius: 12))
            .padding(.top, 4)
          }
          HStack {
            Text((x.mine ? "我 · " : "") + Date(timeIntervalSince1970: x.created / 1000)
              .formatted(.dateTime.month().day().year()) + (x.state == "已公开" ? "" : " · " + x.state))
              .font(.caption).foregroundStyle(.secondary)
            if x.mine { Menu { Button("删除反馈", role: .destructive) { deleting = x } } label: { Image(systemName: "ellipsis") }.accessibilityLabel("管理反馈") }
            Spacer()
            if x.state == "已公开" {
              Button {
                run {
                  _ = try await api("like", ["id": x.id, "liked": !x.liked])
                  try await load()
                }
              } label: {
                HStack(spacing: 6) {
                  Text(String(x.likes)).font(.subheadline.monospacedDigit())
                  Image(systemName: x.liked ? "hand.thumbsup.fill" : "hand.thumbsup")
                }
                .foregroundStyle(x.liked ? Color.accentColor : Color.secondary)
                .frame(minWidth: 44, minHeight: 44, alignment: .trailing)
                .contentShape(Rectangle())
              }
              .accessibilityLabel((x.liked ? "取消点赞，" : "点赞，") + String(x.likes))
            }
          }
        }
      }
      if more { Button("加载更多") { run { try await load(true) } } }
    }.disabled(busy)
      .onAppear { if visible { run { try await load() } } }
      .onChange(of: visible) { _, v in if v { run { try await load() } } }
      .onChange(of: hot) { _, _ in run { try await load() } }
      .confirmationDialog(
        "删除这条反馈、图片和点赞？",
        isPresented: Binding(get: { deleting != nil }, set: { if !$0 { deleting = nil } }),
        titleVisibility: .visible, presenting: deleting
      ) { x in
        Button("删除", role: .destructive) {
          run {
            _ = try await api("delete", ["id": x.id])
            try await load()
          }
        }
      }
  }
  func thumbnails(_ list: [String]) -> some View {
    HStack {
      ForEach(list.indices, id: \.self) { j in
        if let data = bytes(list[j]), let img = UIImage(data: data) {
          VStack {
            Button {
              photo = Photo(image: img)
            } label: {
              Image(uiImage: img).resizable().scaledToFit().frame(maxHeight: 94)
            }.accessibilityLabel("查看图片")

          }
        }
      }
    }
  }
}

private struct ZoomPhoto: UIViewRepresentable {
  let image: UIImage
  final class Coordinator: NSObject, UIScrollViewDelegate {
    let view = UIImageView()
    func viewForZooming(in scrollView: UIScrollView) -> UIView? { view }
  }
  func makeCoordinator() -> Coordinator { Coordinator() }
  func makeUIView(context: Context) -> UIScrollView {
    let scroll = UIScrollView()
    scroll.maximumZoomScale = 5
    scroll.delegate = context.coordinator
    let view = context.coordinator.view
    view.image = image
    view.contentMode = .scaleAspectFit
    view.frame = scroll.bounds
    view.autoresizingMask = [.flexibleWidth, .flexibleHeight]
    scroll.addSubview(view)
    return scroll
  }
  func updateUIView(_ view: UIScrollView, context: Context) {}
}

private struct ReviewText: View {
  let value: String
  @State private var expanded = false
  var body: some View {
    let lines = value.components(separatedBy: "\n")
    let preview = String(lines.prefix(4).joined(separator: "\n").prefix(68))
    Text(expanded || preview == value ? value : preview + "…")
    if preview != value {
      Button(expanded ? "收起" : "展开") { expanded.toggle() }
    }
  }
}

struct FeedbackPortrait: View {
  let source: String
  let size: CGFloat
  var body: some View {
    Group {
      if let data = bytes(source), let image = UIImage(data: data) {
        Image(uiImage: image).resizable().scaledToFill()
      } else {
        Image(systemName: "person.crop.circle.fill").resizable().foregroundStyle(.secondary)
      }
    }.frame(width: size, height: size).clipShape(Circle())
  }
}

struct ProfileEditor: View {
  @Environment(\.dismiss) private var dismiss
  @AppStorage(ProcessInfo.processInfo.environment["WK_TEST"] == "1" ? "testfeedbackNickname" : "feedbackNickname") private var savedName = ""
  @AppStorage(ProcessInfo.processInfo.environment["WK_TEST"] == "1" ? "testfeedbackAvatar" : "feedbackAvatar") private var savedAvatar = ""
  @State private var name = ""
  @State private var avatar = ""
  @State private var picker: PhotosPickerItem?
  @State private var loaded = false
  @State private var busy = false
  @State private var message = ""
  var saved: () -> Void = {}

  var body: some View {
    ScrollView {
      VStack(spacing: 18) {
        PhotosPicker(selection: $picker, matching: .images) {
          FeedbackPortrait(source: avatar, size: 88)
            .overlay(alignment: .bottomTrailing) {
              Image(systemName: "camera.fill").font(.caption).foregroundStyle(.white)
                .padding(6).background(Color.accentColor, in: Circle())
            }
        }.accessibilityLabel("设置头像")
        if !avatar.isEmpty { Button("移除头像") { avatar = "" }.font(.footnote) }
        Divider()
        HStack {
          Text("昵称")
          TextField("输入昵称", text: $name).textFieldStyle(.roundedBorder)
        }
        if !message.isEmpty { Text(message).foregroundStyle(.secondary) }
      }.padding(24).disabled(busy)
    }
    .navigationTitle("个人资料").navigationBarTitleDisplayMode(.inline)
    .navigationBarBackButtonHidden(true)
    .toolbar {
      ToolbarItem(placement: .cancellationAction) { Button("取消") { dismiss() } }
      ToolbarItem(placement: .confirmationAction) {
        Button("保存") {
          let value = name.trimmingCharacters(in: .whitespacesAndNewlines)
          guard !value.isEmpty || avatar.isEmpty else { message = "请填写昵称"; return }
          guard value.utf16.count <= 16, value.range(of: "官方|管理员|悟空造物|[\\p{C}]", options: .regularExpression) == nil
          else { message = "请换一个不超过 16 字的昵称"; return }
          savedName = value
          savedAvatar = avatar
          saved()
          dismiss()
        }.disabled(busy)
      }
    }
    .onAppear {
      guard !loaded else { return }
      name = savedName
      avatar = savedAvatar
      loaded = true
    }
    .onChange(of: picker) { _, item in
      guard let item else { return }
      busy = true
      Task {
        defer { picker = nil; busy = false }
        do {
          guard let data = try await item.loadTransferable(type: Data.self),
                let image = UIImage(data: data) else { throw Problem("无法读取头像") }
          let format = UIGraphicsImageRendererFormat()
          format.scale = 1
          let renderer = UIGraphicsImageRenderer(size: CGSize(width: 160, height: 160), format: format)
          let scale = 160 / min(image.size.width, image.size.height)
          let w = image.size.width * scale, h = image.size.height * scale
          let jpeg = renderer.jpegData(withCompressionQuality: 0.83) { context in
            UIColor.white.setFill()
            context.fill(CGRect(x: 0, y: 0, width: 160, height: 160))
            image.draw(in: CGRect(x: (160-w)/2, y: (160-h)/2, width: w, height: h))
          }
          avatar = "data:image/jpeg;base64," + jpeg.base64EncodedString()
          message = ""
        } catch { message = "无法读取头像" }
      }
    }
  }
}

private func releaseRow(_ note: ReleaseNote, preview: Bool) -> some View {
  VStack(alignment: .leading, spacing: 10) {
    HStack {
      Text(note.version.isEmpty ? "" : (preview ? "版本 " : "") + note.version)
        .fontWeight(preview ? .regular : .semibold).foregroundStyle(preview ? Color.secondary : Color.primary)
      Spacer()
      if note.created > 0 {
        Text(Date(timeIntervalSince1970: note.created / 1000).formatted(.relative(presentation: .numeric))).foregroundStyle(.secondary)
      }
    }.font(.subheadline)
    Text(note.summary).lineSpacing(5).lineLimit(preview ? 3 : nil)
  }
}
