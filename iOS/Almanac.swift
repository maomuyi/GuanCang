import SwiftUI
import UniformTypeIdentifiers

private let paper = Color(red: 0.965, green: 0.936, blue: 0.85)
private let vermilion = Color(red: 0.70, green: 0.225, blue: 0.14)
private let gold = Color(red: 0.93, green: 0.77, blue: 0.48)
private let forest = Color(red: 0.055, green: 0.16, blue: 0.145)

// Each edition has its own horizon. Fine engraved lines are drawn at export resolution.
private struct Hills: View {
  let seed: Int
  var body: some View {
    Canvas { ctx, size in
      let w = size.width
      let h = size.height
      let sun = CGRect(x: w * 0.68, y: h * 0.06, width: h * 0.35, height: h * 0.35)
      ctx.fill(Path(ellipseIn: sun), with: .color(Color(red: 0.91, green: 0.37, blue: 0.21)))
      for layer in 0..<4 {
        let l = Double(layer)
        let phase = Double(seed % 17) * 0.14 + l * 2.7
        func ridge(_ t: Double) -> Double {
          let swell = sin(t * 6 + phase) * 0.13 + cos(t * 12 + phase) * 0.044
          let grain = sin(t * 37 + l) * 0.013 + sin(t * 83 + phase) * 0.006 + cos(t * 149) * 0.003
          return h * (0.39 + l * 0.162 + swell + grain)
        }
        var land = Path()
        land.move(to: CGPoint(x: 0, y: h))
        let points = (0...260).map { i in CGPoint(x: w * Double(i) / 260, y: ridge(Double(i) / 260))
        }
        for point in points { land.addLine(to: point) }
        land.addLine(to: CGPoint(x: w, y: h))
        land.closeSubpath()
        ctx.fill(
          land,
          with: .color(
            [
              Color(red: 0.49, green: 0.58, blue: 0.50), Color(red: 0.25, green: 0.43, blue: 0.39),
              Color(red: 0.11, green: 0.28, blue: 0.25), forest,
            ][layer]))
        ctx.drawLayer { c in
          c.clip(to: land)
          for j in 0..<72 {
            var p = Path()
            let f = Double(j)
            p.addLines(
              points.map {
                CGPoint(x: $0.x, y: $0.y + f * 2.6 + sin($0.x / 43 + phase + f * 0.035) * f * 0.32)
              })
            c.stroke(
              p, with: .color(gold.opacity(j == 0 ? 0.85 : 0.29)), lineWidth: j == 0 ? 1 : 0.48)
          }
        }
      }
    }.accessibilityHidden(true)
  }
}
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
private struct ReturnInk: View {
  let values: [Double]
  var body: some View {
    Canvas { c, s in
      let lo = min(0, values.min() ?? 0)
      let hi = max(0, values.max() ?? 0)
      func y(_ v: Double) -> Double { 6 + (hi - v) / max(hi - lo, 0.00001) * (s.height - 12) }
      var zero = Path()
      zero.move(to: .init(x: 0, y: y(0)))
      zero.addLine(to: .init(x: s.width, y: y(0)))
      c.stroke(
        zero, with: .color(paper.opacity(0.45)), style: StrokeStyle(lineWidth: 0.6, dash: [3, 4]))
      let pts = values.indices.map {
        CGPoint(
          x: 3 + (s.width - 6) * Double($0) / Double(max(1, values.count - 1)), y: y(values[$0]))
      }
      var line = Path()
      line.addLines(pts)
      var area = line
      area.addLine(to: .init(x: s.width - 3, y: s.height))
      area.addLine(to: .init(x: 3, y: s.height))
      area.closeSubpath()
      c.fill(
        area,
        with: .linearGradient(
          Gradient(colors: [gold.opacity(0.28), .clear]), startPoint: .zero,
          endPoint: .init(x: 0, y: s.height)))
      c.stroke(line, with: .color(gold), style: StrokeStyle(lineWidth: 1.7, lineJoin: .round))
      if let end = pts.last {
        c.fill(
          Path(ellipseIn: .init(x: end.x - 3, y: end.y - 3, width: 6, height: 6)),
          with: .color(gold))
      }
    }.frame(height: 104).accessibilityHidden(true)
  }
}

private struct Edition: View {
  let book: Almanac
  var mark: MemoryMark? = nil
  var amounts = false
  var night = false
  var inscription = ""
  var ink: Color { night ? paper : forest }
  var body: some View {
    VStack(alignment: .leading, spacing: 0) {
      VStack(alignment: .leading, spacing: 19) {
        HStack {
          Text("观 仓    /    " + (mark == nil ? (book.annual ? "岁  录" : "月  记") : "里 程 碑")).font(
            .system(size: 13, weight: .medium))
          Spacer()
          Seal(word: mark?.seal ?? (book.annual ? "岁" : "月"))
        }
        Text(mark?.title ?? book.title).font(.system(size: 40, weight: .medium, design: .serif))
          .minimumScaleFactor(0.7).lineLimit(1)
        Text(mark.map { dateLabel($0.day) } ?? book.range).font(
          .system(size: 13, design: .monospaced))
      }.padding(25)
      Hills(seed: mark?.day ?? book.first).frame(height: 168)
      if let mark {
        Text(mark.line).font(.system(.title3, design: .serif)).lineSpacing(9).padding(28).frame(
          maxWidth: .infinity, alignment: .leading
        )
        .foregroundStyle(paper).background(forest)
      } else {
        VStack(alignment: .leading, spacing: 14) {
          Text("时间加权回报  ·  " + String(book.days) + " 天").font(.footnote)
          Text(signed(book.rate) + "%").font(.system(size: 48, weight: .regular, design: .serif))
            .foregroundStyle(gold).minimumScaleFactor(0.55).lineLimit(1)
          ReturnInk(values: book.curve)
          HStack {
            Text("期初  0%")
            Spacer()
            Text("最大回撤  " + signed(book.drawdown) + "%")
          }.font(.footnote)
          if amounts {
            Divider().overlay(gold.opacity(0.5))
            pair("净盈利 · USD", signed(book.profit, money: true))
            pair("分红收入 · USD", signed(book.dividends.reduce(0) { $0 + $1.amount }, money: true))
          }
        }.padding(25).foregroundStyle(paper).background(forest)
        VStack(alignment: .leading, spacing: 20) {
          Text(book.line).font(.system(.title3, design: .serif)).lineSpacing(7)
          Divider().overlay(ink.opacity(0.2))
          if let passage = book.passage {
            Text("回望低处").font(.headline)
            Text(passage).font(.subheadline).lineSpacing(5)
            Divider().overlay(ink.opacity(0.2))
          }
          Text("这段日子").font(.headline)
          ForEach(book.marks) { m in
            HStack(spacing: 15) {
              Seal(word: m.seal)
              VStack(alignment: .leading, spacing: 4) {
                Text(m.title)
                Text(dateLabel(m.day)).font(.caption).opacity(0.72)
                Text(m.line).font(.footnote).lineSpacing(3).opacity(0.85)
              }
            }
          }
          if book.marks.isEmpty { Text("平常的日子，也值得入册。").lineSpacing(5) }
          if !book.dividends.isEmpty {
            Text("收到 " + String(book.dividends.count) + " 笔分红").font(.headline)
            ForEach(book.dividends.indices, id: \.self) { i in
              let d = book.dividends[i]
              pair(dateLabel(d.day), amounts ? signed(d.amount, money: true) : "分红入账")
            }
          }
        }.padding(25)
      }
      if !inscription.isEmpty {
        Text(inscription).lineSpacing(6).padding(.horizontal, 25).padding(.bottom, 18)
      }
      HStack {
        Eye()
        Text("观仓").tracking(3)
        Spacer()
        Text("悟空造物").font(.caption)
      }.padding(25).overlay(alignment: .top) { Divider().padding(.horizontal, 25) }
    }.font(.system(.body, design: .serif)).foregroundStyle(ink).background(
      night ? Color(red: 0.10, green: 0.19, blue: 0.18) : paper)
  }
}

struct AlmanacView: View {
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
        Edition(book: book, amounts: amounts).clipShape(RoundedRectangle(cornerRadius: 22)).shadow(
          color: .black.opacity(0.09), radius: 14, y: 6)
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
      .navigationBarTitleDisplayMode(.inline)
      .toolbar {
        ToolbarItem(placement: .primaryAction) {
          NavigationLink {
            PrintRoom(book: book, mark: nil, words: inscription(book.key))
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
            PrintRoom(book: Almanac(String(dateLabel(m.day).prefix(4))), mark: m, words: inscription(m.id))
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
    }.background(PortfolioBackdrop()).navigationTitle("投资里程碑").navigationBarTitleDisplayMode(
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
  @State private var amounts = false
  @State private var night = false
  @Binding var words: String
  init(book: Almanac, mark: MemoryMark?, words: Binding<String>) {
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
      .frame(width: 390).fixedSize(horizontal: false, vertical: true).environment(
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
        Picker("纸色", selection: $night) {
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
    }.scrollDismissesKeyboard(.interactively).background(PortfolioBackdrop()).navigationTitle("制作长图")
      .toolbar(.hidden, for: .tabBar)
      .navigationBarTitleDisplayMode(.inline)
      .safeAreaInset(edge: .bottom) {
        VStack {
        if !status.isEmpty { Text(status).font(.footnote).padding(8).background(.regularMaterial, in: Capsule()) }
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
              item: Image(uiImage: image), preview: SharePreview("观仓", image: Image(uiImage: image))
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
        defaultFilename: "观仓-" + (mark?.title ?? book.title)
      ) { result in
        switch result {
        case .success: status = "已保存"
        case .failure(let e): status = fileFeedback(e)
        }
      }
  }
}
