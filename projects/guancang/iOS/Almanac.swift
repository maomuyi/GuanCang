import SwiftUI
import UniformTypeIdentifiers

private let paper = Color(red: 0.965, green: 0.936, blue: 0.85)
private let vermilion = Color(red: 0.70, green: 0.225, blue: 0.14)
private struct Seal: View {
  let word: String
  var body: some View {
    Text(word).font(.system(size: 18, weight: .medium, design: .serif)).foregroundStyle(paper)
      .frame(width: 34, height: 34).background(vermilion, in: RoundedRectangle(cornerRadius: 5))
      .overlay(
        RoundedRectangle(cornerRadius: 3).stroke(paper.opacity(0.8), lineWidth: 0.7).padding(2)
      ).rotationEffect(.degrees(-4))
  }
}
// Use the same 1080-pixel artwork coordinates for the on-screen preview and PNG.
private struct Edition: View {
  let book: Almanac
  var mark: MemoryMark? = nil
  var amounts = false
  var night = false
  var inscription = ""

  private var words: String { inscription.trimmingCharacters(in: .whitespacesAndNewlines) }
  private var height: CGFloat { (mark == nil ? 1740 : 1250) + (words.isEmpty ? 0 : 270) }

  private func color(_ rgb: Int) -> Color {
    Color(
      red: Double(rgb >> 16) / 255, green: Double((rgb >> 8) & 255) / 255,
      blue: Double(rgb & 255) / 255)
  }

  private func landscape(_ context: inout GraphicsContext) {
    context.fill(
      Path(ellipseIn: CGRect(x: 727, y: 538, width: 174, height: 174)),
      with: .color(color(0xed5f32)))
    for (index, shade) in [0x859a81, 0x486f61, 0x244e43, 0x102d27].enumerated() {
      let layer = Double(index)
      var path = Path()
      path.move(to: CGPoint(x: 0, y: 950))
      for x in stride(from: 0.0, through: 1080, by: 3) {
        let u = x / 1080
        let ridge = 63 * sin(u * 5.7 + layer * 1.35) + 23 * cos(u * 14 + layer)
        let detail = 7 * sin(u * 49) + 3 * cos(u * 141)
        path.addLine(to: CGPoint(x: x, y: 655 + layer * 71 + ridge + detail))
      }
      path.addLine(to: CGPoint(x: 1080, y: 950))
      path.closeSubpath()
      context.fill(path, with: .color(color(shade)))
    }
  }

  private func curve(_ context: inout GraphicsContext, gold: Color) {
    guard let low = book.curve.min(), let high = book.curve.max(), book.curve.count > 1 else {
      return
    }
    let span = high > low ? high - low : 1
    var path = Path()
    for (i, value) in book.curve.enumerated() {
      let point = CGPoint(
        x: 74 + 925 * Double(i) / Double(book.curve.count - 1),
        y: 1430 - 200 * (value - low) / span)
      if i == 0 { path.move(to: point) } else { path.addLine(to: point) }
    }
    context.stroke(path, with: .color(gold), lineWidth: 5)
  }

  var body: some View {
    Canvas { context, size in
      context.scaleBy(x: size.width / 1080, y: size.height / height)
      let ink = color(night ? 0xf6ecd5 : 0x112f29)
      let cream = color(0xf7ecd3)
      let gold = color(0xf6c56c)
      func text(
        _ value: String, _ x: CGFloat, _ baseline: CGFloat, _ font: CGFloat,
        _ tint: Color? = nil, width: CGFloat = 920, maxHeight: CGFloat? = nil
      ) {
        let label = context.resolve(
          Text(value).font(.system(size: font, weight: .medium, design: .serif))
            .foregroundColor(tint ?? ink))
        let bounds = CGSize(width: maxHeight == nil ? 10000 : width, height: 10000)
        let measured = label.measure(in: bounds)
        let scale = min(
          1, width / max(1, measured.width),
          (maxHeight ?? measured.height) / max(1, measured.height))
        var drawing = context
        drawing.translateBy(x: x, y: baseline - label.firstBaseline(in: bounds) * scale)
        drawing.scaleBy(x: scale, y: scale)
        drawing.draw(label, in: CGRect(origin: .zero, size: bounds))
      }
      context.fill(
        Path(CGRect(x: 0, y: 0, width: 1080, height: height)),
        with: .color(color(night ? 0x142f2a : 0xf5efd9)))
      text("观 市    /    " + (mark == nil ? (book.annual ? "岁 录" : "月 记") : "里 程 碑"), 70, 124, 38)
      context.fill(
        Path(CGRect(x: 913, y: 58, width: 96, height: 96)), with: .color(color(0xbb432b)))
      text(mark?.seal ?? (book.annual ? "岁" : "月"), 938, 126, 48, .white)
      text(mark?.title ?? book.title, 70, 330, 106)
      text(mark.map { dateLabel($0.day) } ?? book.range, 72, 435, 38)
      landscape(&context)
      context.fill(
        Path(CGRect(x: 0, y: 940, width: 1080, height: height - 1110)),
        with: .color(color(0x102d27)))
      if let mark {
        text(mark.line, 72, 1005, 43, cream, width: 910, maxHeight: 100)
      } else {
        text("时间加权回报   ·   " + String(book.days) + " 天", 72, 1010, 38, cream)
        text(signed(book.rate) + "%", 70, 1150, 114, gold, width: 530)
        if amounts { text(signed(book.profit, money: true), 625, 1138, 46, cream, width: 380) }
        curve(&context, gold: gold)
        text("期初  0%", 72, 1515, 35, cream)
        text("最大回撤  " + signed(book.drawdown) + "%", 650, 1515, 35, cream, width: 360)
      }
      if !words.isEmpty { text(words, 72, height - 358, 34, cream, maxHeight: 200) }
      context.draw(Image("MarketMark"), in: CGRect(x: 70, y: height - 117, width: 70, height: 70))
      text("观 市", 165, height - 67, 42)
      text("悟空造物", 851, height - 67, 34)
    }
    .aspectRatio(1080 / height, contentMode: .fit)
    .accessibilityLabel(mark?.title ?? book.title + "，时间加权回报" + signed(book.rate) + "%")
  }
}

struct AlmanacView: View {
  @Environment(\.colorScheme) private var scheme
  @State private var inscriptions: [String: String] = [:]
  private func inscription(_ id: String) -> Binding<String> {
    Binding(get: { inscriptions[id] ?? "" }, set: { inscriptions[id] = $0 })
  }
  @State private var year = Almanac.years[0]
  @State private var month = ""
  @State private var amounts = false
  var body: some View {
    let book = Almanac(month.isEmpty ? year : month)
    ScrollView {
      VStack(alignment: .leading, spacing: 18) {
        HStack {
          Menu(year + " 年") {
            ForEach(Almanac.years, id: \.self) { y in
              Button(y + " 年") {
                year = y
                month = ""
              }
            }
          }.portfolioAction()
          Menu(month.isEmpty ? "选月份" : String(Int(month.suffix(2)) ?? 0) + " 月") {
            if !month.isEmpty { Button("返回全年") { month = "" } }
            ForEach(Almanac.months(year), id: \.self) { m in Button(Almanac(m).title) { month = m }
            }
          }.portfolioAction().accessibilityIdentifier("periodMenu")
          Spacer()
          NavigationLink("里程碑") { Milestones() }
        }
        Toggle("显示金额", isOn: $amounts)
        Edition(book: book, amounts: amounts, night: scheme == .dark).clipShape(
          RoundedRectangle(cornerRadius: 22)
        ).shadow(
          color: .black.opacity(0.09), radius: 14, y: 6)
        Panel {
          Text(book.line).font(.system(.title3, design: .serif)).lineSpacing(7)
          Divider()
          if let passage = book.passage {
            Text("回望低处").font(.headline)
            Text(passage).font(.subheadline).lineSpacing(5)
            Divider()
          }
          Text("这段日子").font(.headline)
          ForEach(book.marks) { m in
            NavigationLink {
              PrintRoom(book: book, mark: m, words: inscription(m.id))
            } label: {
              HStack(spacing: 15) {
                Seal(word: m.seal)
                VStack(alignment: .leading, spacing: 4) {
                  Text(m.title)
                  Text(dateLabel(m.day)).font(.caption).opacity(0.72)
                  Text(m.line).font(.footnote).lineSpacing(3).opacity(0.85)
                }
              }
            }.buttonStyle(.plain)
          }
          if book.marks.isEmpty { Text("平常的日子，也值得入册。").lineSpacing(5) }
          if !book.dividends.isEmpty {
            Text("收到 " + String(book.dividends.count) + " 笔分红").font(.headline)
            ForEach(book.dividends.indices, id: \.self) { i in
              let d = book.dividends[i]
              pair(dateLabel(d.day), amounts ? signed(d.amount, money: true) : "分红入账")
            }
          }
        }
        if book.annual {
          Panel {
            Text("逐月翻阅").font(.headline)
            ForEach(Almanac.months(year), id: \.self) { key in
              let m = Almanac(key)
              Button {
                month = key
              } label: {
                HStack {
                  Text(String(Int(key.suffix(2)) ?? 0) + " 月").frame(width: 48, alignment: .leading)
                  Text(m.dividends.isEmpty ? "" : "分红 " + String(m.dividends.count) + " 笔").font(
                    .caption
                  ).foregroundStyle(.secondary)
                  Spacer()
                  Text(signed(m.rate) + "%").monospacedDigit()
                  Image(systemName: "chevron.right").font(.caption)
                }.frame(minHeight: 40)
              }
            }
          }
        }
        caption("北京时间日终 · 净盈利已扣除出入金")
      }.padding().frame(maxWidth: 540)
    }.id(book.key).background(PortfolioBackdrop()).navigationTitle("投资年册")
      .toolbar(.hidden, for: .tabBar)
      .navigationBarTitleDisplayMode(.inline)
      .toolbar {
        ToolbarItem(placement: .primaryAction) {
          NavigationLink {
            PrintRoom(book: book, mark: nil, amounts: $amounts, words: inscription(book.key))
          } label: {
            Text("制作长图")
          }.accessibilityLabel("制作长图")
        }
      }
  }
}

struct Milestones: View {
  @State private var inscriptions: [String: String] = [:]
  private func inscription(_ id: String) -> Binding<String> {
    Binding(get: { inscriptions[id] ?? "" }, set: { inscriptions[id] = $0 })
  }
  var body: some View {
    ScrollView {
      VStack(alignment: .leading, spacing: 22) {
        Text("日子有迹可循").font(.system(.largeTitle, design: .serif))
        Text(
          "从 " + dateLabel(Book.start) + " 开始，已记下 " + String(1 - Book.start) + " 天。"
        ).lineSpacing(5)
        ForEach(MemoryMark.all.reversed()) { m in
          NavigationLink {
            PrintRoom(
              book: Almanac(String(dateLabel(m.day).prefix(4))), mark: m, words: inscription(m.id))
          } label: {
            HStack(alignment: .top, spacing: 16) {
              VStack {
                Seal(word: m.seal)
                Rectangle().fill(.secondary.opacity(0.25)).frame(width: 1, height: 46)
              }
              VStack(alignment: .leading, spacing: 7) {
                Text(dateLabel(m.day)).font(.caption).foregroundStyle(.secondary)
                Text(m.title).font(.system(.title3, design: .serif))
                Text(m.line).font(.subheadline).lineSpacing(4).foregroundStyle(.secondary)
              }
              Spacer()
              Image(systemName: "chevron.right").font(.caption)
            }.contentShape(Rectangle())
          }.buttonStyle(.plain)
        }
      }.padding(24).frame(maxWidth: 560)
    }.background(PortfolioBackdrop()).navigationTitle("投资里程碑")
      .toolbar(.hidden, for: .tabBar).navigationBarTitleDisplayMode(
      .inline)
  }
}

struct BytesFile: FileDocument {
  static var readableContentTypes: [UTType] { [.png, .json, .commaSeparatedText, .data] }
  var data: Data
  init(_ data: Data) { self.data = data }
  init(configuration: ReadConfiguration) throws {
    data = configuration.file.regularFileContents ?? Data()
  }
  func fileWrapper(configuration: WriteConfiguration) throws -> FileWrapper {
    FileWrapper(regularFileWithContents: data)
  }
}
private struct PrintRoom: View {
  let book: Almanac
  let mark: MemoryMark?
  @Binding var amounts: Bool
  @Environment(\.colorScheme) private var scheme
  @State private var selectedNight: Bool?
  private var night: Bool { selectedNight ?? (scheme == .dark) }
  @Binding var words: String
  init(
    book: Almanac, mark: MemoryMark?, amounts: Binding<Bool> = .constant(false),
    words: Binding<String>
  ) {
    _amounts = amounts
    self.book = book
    self.mark = mark
    _words = words
  }
  @State private var rendered = ""
  private var signature: String { "\(night)-\(amounts)-\(words)" }
  @State private var image: UIImage?
  @State private var exportBytes = Data()
  @State private var renderedAmounts = false
  @State private var exporting = false
  @State private var status = ""
  @FocusState private var editing: Bool
  private var plate: some View {
    Edition(book: book, mark: mark, amounts: amounts, night: night, inscription: words)
      .frame(width: 360).fixedSize(horizontal: false, vertical: true).environment(
        \.dynamicTypeSize, .large
      ).environment(\.colorScheme, night ? .dark : .light)
  }
  @MainActor private func render() {
    let r = ImageRenderer(content: plate)
    r.scale = 3
    image = r.uiImage
    renderedAmounts = amounts
    rendered = signature
    status = image == nil ? "图片未生成，请重试。" : ""
    #if DEBUG
      if ProcessInfo.processInfo.arguments.contains("-captureEdition"), let bytes = image?.pngData()
      {
        try? bytes.write(
          to: URL(fileURLWithPath: NSTemporaryDirectory()).appendingPathComponent(
            mark != nil
              ? "mark.png" : !book.annual ? "month.png" : night ? "night.png" : "annual.png"))
      }
    #endif
  }
  var body: some View {
    ScrollView {
      VStack(alignment: .leading, spacing: 16) {
        Picker("纸色", selection: Binding(get: { night }, set: { selectedNight = $0 })) {
          Text("月白").tag(false)
          Text("松墨").tag(true)
        }.pickerStyle(.segmented)
        if mark == nil { Toggle("在图中显示金额", isOn: $amounts) }
        TextField("留一句话给往后的自己", text: $words, axis: .vertical).textFieldStyle(.roundedBorder)
          .focused($editing).onChange(of: words) { _, v in
            if v.count > 100 { words = String(v.prefix(100)) }
          }
        if words.count >= 90 { caption("\(words.count) / 100 字") }
        if mark == nil && !amounts { caption("回报率和回撤仍会显示") }
        if let image {
          Image(uiImage: image).resizable().scaledToFit().accessibilityLabel("长图预览")
            .clipShape(RoundedRectangle(cornerRadius: 14))
            .opacity(renderedAmounts && !amounts ? 0 : 1)
            .accessibilityHidden(rendered != signature)
            .overlay {
              if rendered != signature {
                ProgressView().padding().background(.regularMaterial, in: Circle())
              }
            }
        } else if rendered == signature {
          Button("重新生成") { render() }
        } else {
          ProgressView()
        }
      }.padding().frame(maxWidth: 490)
    }.scrollDismissesKeyboard(.interactively).background(PortfolioBackdrop()).navigationTitle(
      "制作长图"
    )
    .toolbar(.hidden, for: .tabBar)
    .navigationBarTitleDisplayMode(.inline)
    .safeAreaInset(edge: .bottom) {
      VStack {
        if !status.isEmpty {
          Text(status).font(.footnote).padding(8).background(.regularMaterial, in: Capsule())
        }
        if let image {
          HStack(spacing: 16) {
            Button("存到文件") {
              guard rendered == signature, let bytes = image.pngData() else {
                status = "保存失败，请重试"
                return
              }
              exportBytes = bytes
              exporting = true
            }.frame(minHeight: 44)
            ShareLink(
              item: Image(uiImage: image), preview: SharePreview("观市", image: Image(uiImage: image))
            ) {
              HStack(spacing: 6) {
                Image(systemName: "square.and.arrow.up")
                Text("分享").fixedSize()
              }.padding(.horizontal, 6).frame(minHeight: 28).accessibilityElement(children: .ignore)
                .accessibilityLabel("分享")
            }.buttonStyle(.borderedProminent).tint(Color.pine).fixedSize(
              horizontal: true, vertical: false)
          }.padding(.horizontal, 18).padding(.vertical, 7).disabled(rendered != signature)
        }
      }.frame(maxWidth: .infinity).background(Color.canvasBase.ignoresSafeArea(edges: .bottom))
    }.toolbar {
      ToolbarItemGroup(placement: .keyboard) {
        Spacer()
        Button("完成") { editing = false }
      }
    }.task(id: signature) {
      if !words.isEmpty { do { try await Task.sleep(for: .milliseconds(180)) } catch { return } }
      render()
    }.fileExporter(
      isPresented: $exporting, document: BytesFile(exportBytes), contentType: .png,
      defaultFilename: "观市-" + (mark?.title ?? book.title)
    ) { result in
      switch result {
      case .success: status = "已保存"
      case .failure(let e): status = fileFeedback(e)
      }
    }
  }
}
