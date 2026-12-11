import UIKit
import WebKit

private typealias Row = [String: Any]

private final class OrderButton: UIButton {
  override func point(inside point: CGPoint, with event: UIEvent?) -> Bool {
    bounds.insetBy(dx: min(0, (bounds.width - 44) / 2), dy: min(0, (bounds.height - 44) / 2))
      .contains(point)
  }
}

// The document supplies catalog values and commands. Geometry, scrolling, image
// decoding, keyboard input and hit testing belong to this UIKit surface.
@MainActor final class RestaurantView: UIView, UIScrollViewDelegate, UITextFieldDelegate {
  private weak var web: WKWebView?
  private let scroll = UIScrollView(), body = UIView(), top = UIView(), tabs = UIView(),
    tray = UIView()
  private let categories = UIScrollView(), cover = UIScrollView(), strip = UIScrollView()
  private let search = UITextField(), notice = UIButton(type: .system)
  private let ink = UIColor(red: 23 / 255, green: 25 / 255, blue: 33 / 255, alpha: 1)
  private let muted = UIColor(red: 101 / 255, green: 105 / 255, blue: 117 / 255, alpha: 1)
  private let blue = UIColor(red: 23 / 255, green: 73 / 255, blue: 218 / 255, alpha: 1)
  private let line = UIColor(white: 0.92, alpha: 1)
  private var model = Row(), layoutSize = CGSize.zero, restore: CGFloat?, jump = ""
  private var coverHeight: CGFloat = 0, tabY: CGFloat = 0, categoryY: CGFloat = 0,
    categoryEnd: CGFloat = 0
  private var pinned: Bool?, building = false
  private var rows = [(Row, CGRect)](), mounted = [Int: UIView]()
  private var stripFrames = [CGRect](), stripViews = [Int: UIView]()
  private let cache = NSCache<NSString, UIImage>()
  private var loading = [String: [(UIImage) -> Void]]()
  private var menu: Bool { model["menu"] as? Bool == true }
  var active: Bool { model["open"] as? Bool == true }
  var position: CGFloat { max(0, scroll.contentOffset.y) }
  override init(frame: CGRect) {
    super.init(frame: frame)
    isHidden = true
    overrideUserInterfaceStyle = .light
    backgroundColor = .white
    accessibilityIdentifier = "restaurant"
    cache.totalCostLimit = 28 * 1024 * 1024
    scroll.contentInsetAdjustmentBehavior = .never
    scroll.keyboardDismissMode = .onDrag
    scroll.alwaysBounceVertical = true
    scroll.delegate = self
    addSubview(scroll)
    scroll.addSubview(body)
    for v in [categories, tabs, top] { scroll.addSubview(v) }
    addSubview(tray)
    addSubview(notice)
    tray.backgroundColor = .white
    tray.layer.shadowColor = ink.cgColor
    tray.layer.shadowRadius = 12
    tray.layer.shadowOpacity = 0.07
    tabs.backgroundColor = .white
    cover.isPagingEnabled = true
    strip.delegate = self
    strip.decelerationRate = .fast
    for v in [cover, strip] {
      v.showsHorizontalScrollIndicator = false
      v.scrollsToTop = false
    }
    categories.scrollsToTop = false
    categories.backgroundColor = line
    search.delegate = self
    search.font = .systemFont(ofSize: 16)
    search.accessibilityIdentifier = "restaurant.search"
    search.accessibilityLabel = "搜索本店菜品"
    search.backgroundColor = .white
    search.layer.cornerRadius = 12
    search.layer.borderWidth = 1
    search.layer.borderColor = UIColor(white: 0.86, alpha: 1).cgColor
    search.leftView = UIView(frame: CGRect(x: 0, y: 0, width: 14, height: 1))
    search.leftViewMode = .always
    search.clearButtonMode = .whileEditing
    search.returnKeyType = .search
    search.autocorrectionType = .no
    search.addTarget(self, action: #selector(typed), for: .editingChanged)
    notice.backgroundColor = ink
    notice.tintColor = .white
    notice.layer.cornerRadius = 16
    notice.addTarget(self, action: #selector(undoNotice), for: .touchUpInside)
  }
  required init?(coder: NSCoder) { fatalError() }
  func install(
    in host: UIView, web: WKWebView, back: UIGestureRecognizer, forward: UIGestureRecognizer
  ) {
    self.web = web
    host.addSubview(self)
    translatesAutoresizingMaskIntoConstraints = false
    let g = host.safeAreaLayoutGuide
    NSLayoutConstraint.activate([
      leadingAnchor.constraint(equalTo: g.leadingAnchor),
      trailingAnchor.constraint(equalTo: g.trailingAnchor),
      topAnchor.constraint(equalTo: g.topAnchor), bottomAnchor.constraint(equalTo: g.bottomAnchor),
    ])
    for v in [scroll, cover, strip] {
      v.panGestureRecognizer.require(toFail: back)
      v.panGestureRecognizer.require(toFail: forward)
    }
  }
  func render(_ next: [String: Any], y: CGFloat, target: String) {
    let changed = model["store"] as? Int != next["store"] as? Int
    let switched = menu != (next["menu"] as? Bool == true)
    let wasPinned = position >= tabY - 53
    model = next
    isHidden = !active
    if changed {
      restore = y
      cover.contentOffset = .zero
      strip.contentOffset = .zero
      categories.contentOffset = .zero
      cache.removeAllObjects()
    }
    if switched { categories.contentOffset = .zero }
    if !active {
      endEditing(true)
      search.text = nil
      rows = []
      mounted.removeAll()
      resetStrip()
      for v in [body, top, tabs, cover, strip, categories, tray] { clear(v) }
      notice.setTitle(nil, for: .normal)
      return
    }
    if changed || !search.isFirstResponder { search.text = model.text("query") }
    search.placeholder = model.text("placeholder")
    if !target.isEmpty { jump = target } else if switched && wasPinned && !changed { jump = "tabs" }
    layoutSize = .zero
    setNeedsLayout()
  }
  private func send(_ id: String, value: String? = nil) {
    guard !id.isEmpty, active else { return }
    if value == nil { endEditing(true) }
    web?.callAsyncJavaScript(
      "window.restaurantAction(id,value,y,pinned)",
      arguments: ["id": id, "value": value ?? "", "y": position, "pinned": position >= tabY - 53],
      in: nil, in: .page)
  }
  @objc private func typed() {
    if search.markedTextRange == nil {
      send(model.item("search").text("id"), value: search.text ?? "")
    }
  }
  @objc private func undoNotice() { send(model.item("undo").text("id")) }
  func textFieldShouldReturn(_ textField: UITextField) -> Bool {
    textField.resignFirstResponder()
    return true
  }
  private func clear(_ view: UIView) {
    view.subviews.filter { !(view is UIScrollView) || $0 is UIButton }.forEach {
      $0.removeFromSuperview()
    }
  }
  private func height(
    _ text: String, _ width: CGFloat, _ size: CGFloat, _ weight: UIFont.Weight = .regular
  ) -> CGFloat {
    ceil(
      (text as NSString).boundingRect(
        with: CGSize(width: max(1, width), height: 10000),
        options: [.usesLineFragmentOrigin, .usesFontLeading],
        attributes: [.font: UIFont.systemFont(ofSize: size, weight: weight)], context: nil
      ).height)
  }
  @discardableResult private func label(
    _ parent: UIView, _ text: String, _ rect: CGRect, _ size: CGFloat,
    _ weight: UIFont.Weight = .regular, _ color: UIColor? = nil
  ) -> UILabel {
    let l = UILabel(frame: rect)
    l.text = text
    l.font = .systemFont(ofSize: size, weight: weight)
    l.textColor = color ?? ink
    l.numberOfLines = 0
    parent.addSubview(l)
    return l
  }
  private func rule(_ parent: UIView, _ y: CGFloat) {
    let bar = UIView(frame: CGRect(x: 0, y: y, width: parent.bounds.width, height: 1))
    bar.backgroundColor = line
    bar.isUserInteractionEnabled = false
    parent.addSubview(bar)
  }
  @discardableResult private func button(
    _ parent: UIView, _ item: Row, _ rect: CGRect, _ title: String? = nil, _ size: CGFloat = 14,
    _ weight: UIFont.Weight = .medium
  ) -> UIButton {
    let id = item.text("id")
    let b = OrderButton(type: .system)
    b.frame = rect
    b.tintColor = ink
    b.setTitle(title ?? item.text("title"), for: .normal)
    b.titleLabel?.font = .systemFont(ofSize: size, weight: weight)
    b.titleLabel?.adjustsFontSizeToFitWidth = true
    b.isEnabled = !id.isEmpty && item["disabled"] as? Bool != true
    b.accessibilityLabel = item.text("label").isEmpty ? item.text("title") : item.text("label")
    if item.selected { b.accessibilityTraits.insert(.selected) }
    let link = item.text("link")
    if !link.isEmpty {
      // A native tap can open the destination directly, including when WebKit
      // would suppress a scripted new window. Match the host scheme allowlist.
      guard let url = URL(string: link), ["https", "tel"].contains(url.scheme?.lowercased() ?? "")
      else {
        b.isEnabled = false
        parent.addSubview(b)
        return b
      }
      b.addAction(UIAction { _ in UIApplication.shared.open(url) }, for: .touchUpInside)
    } else {
      b.addAction(UIAction { [weak self] _ in self?.send(id) }, for: .touchUpInside)
    }
    parent.addSubview(b)
    return b
  }
  private func icon(_ b: UIButton, _ name: String, _ size: CGFloat) {
    b.setImage(
      UIImage(
        systemName: name,
        withConfiguration: UIImage.SymbolConfiguration(pointSize: size, weight: .regular)),
      for: .normal)
  }
  private func fill(_ b: UIButton, _ radius: CGFloat) {
    b.backgroundColor = blue
    b.tintColor = .white
    b.layer.cornerRadius = radius
  }
  private func badge(
    _ parent: UIView, _ text: String, _ x: CGFloat, _ y: CGFloat, _ size: CGFloat = 9
  ) {
    guard !text.isEmpty else { return }
    let w =
      ceil((text as NSString).size(withAttributes: [.font: UIFont.systemFont(ofSize: size)]).width)
      + size + 2
    let l = label(
      parent, text, CGRect(x: x, y: y, width: w, height: size < 10 ? 16 : 23), size, .regular,
      .white)
    l.backgroundColor = UIColor.black.withAlphaComponent(0.62)
    l.layer.cornerRadius = 5
    l.clipsToBounds = true
    l.textAlignment = .center
  }
  private func photo(
    _ parent: UIView, _ path: String, _ frame: CGRect, _ radius: CGFloat, large: Bool = false
  ) {
    let v = UIImageView(frame: frame)
    v.accessibilityIdentifier = "photo"
    v.clipsToBounds = true
    v.layer.cornerRadius = radius
    v.backgroundColor = line
    parent.addSubview(v)
    guard !path.isEmpty else {
      v.contentMode = .center
      v.tintColor = .lightGray
      v.image = UIImage(
        systemName: "fork.knife.circle",
        withConfiguration: UIImage.SymbolConfiguration(pointSize: 21, weight: .light))
      return
    }
    v.contentMode = .scaleAspectFill
    let limit = large ? 1440 : 540
    let key = "\(limit):" + path
    if let image = cache.object(forKey: key as NSString) {
      v.image = image
      return
    }
    let apply: (UIImage) -> Void = { [weak v] image in v?.image = image }
    if loading[key] != nil {
      loading[key]?.append(apply)
      return
    }
    loading[key] = [apply]
    Task { [weak self] in
      guard let self else { return }
      defer { self.loading[key] = nil }
      let source: String
      if path.hasPrefix("photo:") {
        guard
          let raw = try? await self.web?.callAsyncJavaScript(
            "return window.restaurantImage(id)", arguments: ["id": path], in: nil,
            contentWorld: .page) as? String
        else { return }
        source = raw
      } else {
        source = path
      }
      let cg = await Task.detached(priority: .userInitiated) { () -> CGImage? in
        let data: Data?
        if source.hasPrefix("data:image/"), let comma = source.firstIndex(of: ",") {
          data = Data(base64Encoded: String(source[source.index(after: comma)...]))
        } else if let url = Bundle.main.url(forResource: source, withExtension: nil) {
          data = try? Data(contentsOf: url)
        } else {
          return nil
        }
        guard let data else { return nil }
        return try? ImagePipeline.thumbnail(data, limit: limit)
      }.value
      guard let cg else { return }
      let image = UIImage(cgImage: cg)
      self.cache.setObject(image, forKey: key as NSString, cost: cg.bytesPerRow * cg.height)
      self.loading[key]?.forEach { $0(image) }
    }
  }
  private func toolbar(_ fixed: Bool) {
    guard pinned != fixed else { return }
    pinned = fixed
    clear(top)
    let w = bounds.width
    top.backgroundColor = fixed ? .white : .clear
    if fixed {
      rule(top, 51)
      label(
        top, model.text("title"), CGRect(x: 62, y: 0, width: max(1, w - 172), height: 52), 16,
        .semibold
      ).numberOfLines = 1
    }
    let saved = model.item("save").selected
    for (key, x, symbol) in [
      ("back", CGFloat(16), "chevron.left"), ("save", w - 104, saved ? "heart.fill" : "heart"),
      ("more", w - 56, "ellipsis"),
    ] {
      let item = model.item(key)
      if item.text("id").isEmpty { continue }
      let b = button(top, item, CGRect(x: x, y: fixed ? 6 : 13, width: 40, height: 40), "")
      b.backgroundColor = UIColor.white.withAlphaComponent(0.96)
      b.layer.cornerRadius = 20
      b.tintColor = key == "save" && saved ? blue : ink
      b.accessibilityLabel = key == "back" ? "返回" : key == "save" ? "想去" : "更多"
      icon(b, symbol, 18)
    }
  }
  private func header(_ w: CGFloat) -> CGFloat {
    let covers = model.items("covers")
    let inner = w - 36
    coverHeight = covers.isEmpty ? 58 : min(280, max(190, round(w * 0.53)))
    if !covers.isEmpty {
      cover.frame = CGRect(x: 0, y: 0, width: w, height: coverHeight)
      body.addSubview(cover)
      cover.contentSize = CGSize(width: w * CGFloat(covers.count), height: coverHeight)
      for (i, item) in covers.enumerated() {
        let b = button(
          cover, item, CGRect(x: CGFloat(i) * w, y: 0, width: w, height: coverHeight), "")
        photo(b, item.text("photo"), b.bounds, 0, large: true)
      }
      badge(body, model.text("credit"), 17, coverHeight - 39, 11)
      let gallery = model.item("gallery")
      if !gallery.text("id").isEmpty {
        let b = button(
          body, gallery, CGRect(x: w - 96, y: coverHeight - 50, width: 80, height: 38), nil, 13)
        b.backgroundColor = UIColor.black.withAlphaComponent(0.62)
        b.tintColor = .white
        b.layer.cornerRadius = 19
      }
    }
    var y = coverHeight + 15
    let title = model.text("title")
    let h = max(32, height(title, inner, 24, .bold))
    let l = label(body, title, CGRect(x: 18, y: y, width: inner, height: h), 24, .bold)
    l.attributedText = NSAttributedString(
      string: title, attributes: [.font: UIFont.boldSystemFont(ofSize: 24), .kern: -0.6])
    y += h
    for key in ["branch", "meta"] where !model.text(key).isEmpty {
      let t = model.text(key)
      let h = max(21, height(t, inner, 14))
      y += 6
      label(body, t, CGRect(x: 18, y: y, width: inner, height: h), 14)
      y += h
    }
    let address = model.text("address")
    let ah = max(22, height(address, inner - 20, 14))
    let pin = UIImageView(image: UIImage(systemName: "mappin.circle"))
    pin.tintColor = muted
    pin.frame = CGRect(x: 18, y: y + 7, width: 16, height: 16)
    body.addSubview(pin)
    label(
      body, address, CGRect(x: 38, y: y + 4, width: inner - 20, height: ah), 14, .regular, muted)
    y += ah + 18
    rule(body, y)
    let visit = model.items("visit")
    for (i, item) in visit.enumerated() {
      let width = (inner - 10) / 2
      let b = button(
        body, item, CGRect(x: 18 + CGFloat(i) * (width + 10), y: y + 12, width: width, height: 44),
        nil, 15, .semibold)
      if i == 0 {
        b.layer.cornerRadius = 22
        b.layer.borderWidth = 1
        b.layer.borderColor = line.cgColor
        b.setTitle("  " + item.text("title"), for: .normal)
        icon(b, "person.2", 12)
      } else {
        fill(b, 11)
      }
    }
    if !visit.isEmpty {
      y += 68
      rule(body, y)
    }
    let actions = model.items("actions")
    for (i, item) in actions.enumerated() {
      let width = inner / CGFloat(actions.count)
      let b = button(
        body, item, CGRect(x: 18 + CGFloat(i) * width, y: y, width: width, height: 44),
        "  " + item.text("title"))
      let symbol = ["导航": "location", "地图": "map", "录入菜单": "book.closed", "一起选菜": "person.2"][
        item.text("title")]
      if let symbol { icon(b, symbol, 13) }
    }
    if !actions.isEmpty {
      y += 44
      rule(body, y)
    }
    y = blocks(model.items("extra"), y, w)
    let cards = model.items("strip")
    if !cards.isEmpty {
      label(
        body, model.text("stripTitle"), CGRect(x: 18, y: y + 16, width: inner, height: 33), 21,
        .bold)
      y += 62
      let cw = min(192, max(146, round(w * 0.42)))
      let ph = round(cw * 0.51)
      let th = cards.reduce(CGFloat(20)) { max($0, height($1.text("name"), cw, 15, .bold)) }
      let sh = ph + 7 + th + 42
      strip.frame = CGRect(x: 18, y: y, width: inner, height: sh + 4)
      body.addSubview(strip)
      strip.contentSize = CGSize(width: CGFloat(cards.count) * (cw + 13) - 13, height: sh + 4)
      stripFrames = cards.indices.map {
        CGRect(x: CGFloat($0) * (cw + 13), y: 0, width: cw, height: sh)
      }
      y += sh + 20
    }
    return y
  }
  private func resetStrip() {
    stripViews.values.forEach { $0.removeFromSuperview() }
    stripViews.removeAll()
    stripFrames.removeAll()
  }
  private func updateStrip() {
    let visible = strip.bounds.insetBy(dx: -200, dy: 0)
    for i in Array(stripViews.keys) where !visible.intersects(stripFrames[i]) {
      stripViews.removeValue(forKey: i)?.removeFromSuperview()
    }
    let cards = model.items("strip")
    for (i, frame) in stripFrames.enumerated()
    where cards.indices.contains(i) && stripViews[i] == nil && visible.intersects(frame) {
      let row = cards[i]
      let cw = frame.width
      let ph = round(cw * 0.51)
      let sh = frame.height
      let tile = UIView(frame: frame)
      let b = button(tile, row.item("open"), CGRect(x: 0, y: 0, width: cw, height: sh - 42), "")
      b.accessibilityLabel = row.text("name")
      photo(b, row.text("photo"), CGRect(x: 0, y: 0, width: cw, height: ph), 9)
      badge(b, row.text("badge"), 4, ph - 20)
      label(
        b, row.text("name"), CGRect(x: 0, y: ph + 7, width: cw, height: sh - 49 - ph), 15, .bold)
      price(tile, row, CGRect(x: 0, y: sh - 42, width: cw, height: 42), style: .strip)
      strip.addSubview(tile)
      stripViews[i] = tile
    }
  }
  func scrollViewWillEndDragging(
    _ scrollView: UIScrollView, withVelocity velocity: CGPoint,
    targetContentOffset: UnsafeMutablePointer<CGPoint>
  ) {
    guard scrollView === strip, let first = stripFrames.first else { return }
    let step = first.width + 13
    targetContentOffset.pointee.x = max(
      0,
      min(
        strip.contentSize.width - strip.bounds.width,
        (targetContentOffset.pointee.x / step).rounded() * step))
  }
  private func blocks(_ items: [Row], _ start: CGFloat, _ w: CGFloat) -> CGFloat {
    var y = start
    for item in items {
      let title = item.text("title")
      switch item.text("kind") {
      case "tools":
        let actions = item.items("buttons")
        let width = (w - 36 - 6 * CGFloat(actions.count - 1)) / CGFloat(max(1, actions.count))
        for (i, a) in actions.enumerated() {
          let b = button(
            body, a, CGRect(x: 18 + CGFloat(i) * (width + 6), y: y + 10, width: width, height: 44))
          if a["primary"] as? Bool == true {
            b.backgroundColor = blue.withAlphaComponent(0.1)
            b.tintColor = blue
            b.layer.cornerRadius = 22
          }
        }
        y += 64
      case "button", "disclosure":
        let disclosure = item.text("kind") == "disclosure"
        let expanded = item["expanded"] as? Bool == true
        let h = max(44, height(title, w - 56, 14) + 14)
        let b = button(
          body, item, CGRect(x: 18, y: y, width: w - 36, height: h),
          disclosure ? (expanded ? "▼ " : "▶ ") + title : title)
        b.contentHorizontalAlignment = .left
        b.tintColor = blue
        b.titleLabel?.numberOfLines = 0
        if disclosure { b.accessibilityValue = expanded ? "已展开" : "已收起" }
        y += h
      default:
        let size: CGFloat = item["small"] as? Bool == true ? 13 : 14
        let h = max(21, height(title, w - 36, size))
        label(body, title, CGRect(x: 18, y: y + 7, width: w - 36, height: h), size, .regular, muted)
        y += h + 14
      }
    }
    return y
  }
  private enum Style { case strip, order, menu }
  private func price(_ parent: UIView, _ row: Row, _ rect: CGRect, style: Style) {
    let ordered = style == .order
    let small = style == .strip
    let side: CGFloat = small ? 32 : ordered ? 28 : 36
    var x = rect.maxX - (ordered ? 6 : 0)
    let size = row.item("size")
    if !size.text("id").isEmpty {
      x -= 66
      fill(
        button(parent, size, CGRect(x: x, y: rect.midY - 17, width: 66, height: 34), nil, 13), 17)
    } else {
      func adjust(_ item: Row, _ plus: Bool) {
        guard !item.text("id").isEmpty else { return }
        x -= side
        let b = button(
          parent, item, CGRect(x: x, y: rect.midY - side / 2, width: side, height: side), "")
        icon(b, plus ? "plus" : "minus", side * 0.43)
        b.layer.cornerRadius = side / 2
        if plus {
          fill(b, side / 2)
        } else if ordered {
          b.backgroundColor = line
        } else {
          b.layer.borderWidth = 1
          b.layer.borderColor = UIColor(white: 0.87, alpha: 1).cgColor
        }
      }
      adjust(row.item("plus"), true)
      if !row.text("amount").isEmpty {
        let gap: CGFloat = small ? 20 : ordered ? 32 : 26
        x -= gap
        label(
          parent, row.text("amount"), CGRect(x: x, y: rect.minY, width: gap, height: rect.height),
          14, .semibold
        ).textAlignment = .center
        adjust(row.item("minus"), false)
      }
    }
    let l = label(
      parent, row.text("price"),
      CGRect(x: rect.minX, y: rect.minY, width: max(1, x - rect.minX - 2), height: rect.height),
      small ? 15 : ordered ? 17 : 20, .bold,
      small ? UIColor(red: 196 / 255, green: 72 / 255, blue: 33 / 255, alpha: 1) : .black)
    l.numberOfLines = 1
    l.adjustsFontSizeToFitWidth = true
  }
  private func course(_ row: Row, width w: CGFloat, draw: Bool) -> (CGFloat, UIView?) {
    let side: CGFloat = menu ? min(98, max(72, round(bounds.width * 0.21))) : 68
    let showPhoto = !menu || !row.text("photo").isEmpty
    let left: CGFloat = showPhoto ? side + (menu ? 11 : 12) : 0
    let compact = menu && bounds.width <= 390
    let priceLeft: CGFloat = compact ? 0 : left
    let top: CGFloat = menu ? 17 : 12
    let right: CGFloat = menu ? 0 : 80
    let tw = max(1, w - left - right)
    let name = row.text("name")
    let note = row.text("note")
    let original = row.text("original")
    let detail =
      menu
      ? [original, note].filter { !$0.isEmpty }.joined(separator: "\n")
      : [original, note].filter { !$0.isEmpty }.joined(separator: " · ")
    let size: CGFloat = menu ? 13 : 12
    let h = max(22, height(name, tw, 17, .bold))
    let lines = detail.isEmpty ? 0 : max(16, ceil(height(detail, tw, size) * 1.12))
    let ph: CGFloat = menu ? 42 : 38
    let past = row.text("past")
    let pastHeight: CGFloat = past.isEmpty ? 0 : 20
    let bottom = top + h + pastHeight + (lines > 0 ? lines + 3 : 0)
    let photoEnd = showPhoto ? top + side : top
    let priceY = max(compact ? photoEnd : 0, bottom) + (menu ? 8 : 1)
    let total = max(photoEnd, priceY + ph) + (menu ? 16 : 10)
    guard draw else { return (total, nil) }
    let v = UIView(frame: CGRect(x: 0, y: 0, width: w, height: total))
    let b = button(
      v, row.item("open"), CGRect(x: 0, y: 0, width: w - right, height: max(photoEnd, priceY)), ""
    )
    b.accessibilityLabel = [name, past, detail, row.text("badge")].filter { !$0.isEmpty }.joined(
      separator: "，")
    b.accessibilityIdentifier = "restaurant." + row.text("key")
    if showPhoto { photo(b, row.text("photo"), CGRect(x: 0, y: top, width: side, height: side), 9) }
    if !past.isEmpty {
      label(b, past, CGRect(x: left, y: top + h, width: tw, height: 20), 12, .medium, blue)
    }
    badge(b, row.text("badge"), 3, top + 3)
    label(b, name, CGRect(x: left, y: top, width: tw, height: h), 17, .bold)
    label(
      b, detail, CGRect(x: left, y: top + h + pastHeight + 3, width: tw, height: lines), size,
      .regular, muted)
    for (i, op) in row.items("ops").enumerated() {
      let control = button(
        v, op, CGRect(x: w - 76 + CGFloat(i) * 38, y: 5, width: 38, height: 44), "")
      control.tintColor = op.selected ? blue : muted
      icon(
        control, i == 0 ? (op.selected ? "lock.fill" : "lock.open") : "arrow.left.arrow.right", 12)
    }
    price(
      v, row, CGRect(x: priceLeft, y: priceY, width: w - priceLeft, height: ph),
      style: menu ? .menu : .order)
    if row.text("key") != model.items("rows").last?.text("key") { rule(v, total - 1) }
    return (total, v)
  }
  private func checkout(_ w: CGFloat) {
    clear(tray)
    rule(tray, 0)
    var x = w - 18
    for item in model.items("checkout").reversed() {
      let primary = item["primary"] as? Bool == true
      let width: CGFloat = menu ? 101 : primary ? 88 : 82
      x -= width
      let b = button(tray, item, CGRect(x: x, y: 13, width: width, height: 48))
      if primary { fill(b, 24) }
      x -= 5
    }
    let item = model.item("total")
    let b = button(tray, item, CGRect(x: 18, y: 11, width: max(1, x - 18), height: 51), "")
    b.accessibilityLabel = item.text("title") + " " + item.text("detail")
    b.accessibilityIdentifier = "restaurant.total"
    let title = label(
      b, item.text("title"), CGRect(x: 0, y: 1, width: max(1, b.bounds.width - 18), height: 25), 18,
      .bold
    )
    let arrow = UIImageView(image: UIImage(systemName: "chevron.up"))
    arrow.tintColor = muted
    arrow.frame = CGRect(
      x: min(title.intrinsicContentSize.width, title.bounds.width) + 6, y: 10, width: 11, height: 7)
    b.addSubview(arrow)
    title.numberOfLines = 1
    title.adjustsFontSizeToFitWidth = true
    label(
      b, item.text("detail"), CGRect(x: 0, y: 28, width: b.bounds.width, height: 20), 13, .regular,
      muted)
    notice.isHidden = model.text("notice").isEmpty
    notice.setTitle(
      model.text("notice") + (model.item("undo").isEmpty ? "" : "    撤销"), for: .normal)
  }
  private func makeTabs(_ w: CGFloat) {
    clear(tabs)
    rule(tabs, 51)
    var x: CGFloat = 18
    for item in model.items("tabs") {
      let font = UIFont.systemFont(
        ofSize: item.selected ? 18 : 16, weight: item.selected ? .bold : .regular)
      let tw = ceil((item.text("title") as NSString).size(withAttributes: [.font: font]).width)
      let b = button(tabs, item, CGRect(x: x - 6, y: 0, width: tw + 12, height: 51))
      b.titleLabel?.font = font
      b.tintColor = item.selected ? ink : muted
      if item.selected {
        let bar = UIView(frame: CGRect(x: x, y: 48, width: tw, height: 3))
        bar.backgroundColor = blue
        bar.layer.cornerRadius = 1.5
        tabs.addSubview(bar)
      }
      x += tw + 24
    }
  }
  override func layoutSubviews() {
    super.layoutSubviews()
    guard active, bounds.width > 0, layoutSize != bounds.size else { return }
    building = true
    layoutSize = bounds.size
    let w = bounds.width
    let oldY = restore ?? position
    // When the undo action appears above the order, keep the first visible
    // dish under the same finger. An explicit tab jump always takes priority.
    let anchor =
      !menu && restore == nil && jump.isEmpty && oldY > coverHeight
      ? rows.first(where: { $0.1.maxY > oldY + 104 }) : nil
    let coverX = cover.contentOffset.x
    let stripX = strip.contentOffset.x
    restore = nil
    pinned = nil
    scroll.frame = bounds
    tray.frame = CGRect(x: 0, y: bounds.height - 69, width: w, height: 69)
    notice.frame = CGRect(x: 18, y: tray.frame.minY - 54, width: w - 36, height: 44)
    for v in body.subviews where v !== search { v.removeFromSuperview() }
    clear(cover)
    resetStrip()
    clear(categories)
    rows = []
    mounted.removeAll()
    body.frame = CGRect(x: 0, y: 0, width: w, height: bounds.height)
    top.frame = CGRect(x: 0, y: 0, width: w, height: 54)
    tabs.frame = CGRect(x: 0, y: 0, width: w, height: 52)
    var y = header(w)
    cover.contentOffset.x = min(coverX, max(0, cover.contentSize.width - cover.bounds.width))
    strip.contentOffset.x = min(stripX, max(0, strip.contentSize.width - strip.bounds.width))
    tabY = blocks(model.items("before"), y, w)
    makeTabs(w)
    y = blocks(model.items("tools"), tabY + 52, w)
    if !model.item("search").isEmpty {
      if search.superview == nil { body.addSubview(search) }
      search.frame = CGRect(x: 18, y: y + 11, width: w - 36, height: 49)
      y += 72
    } else {
      search.removeFromSuperview()
    }
    categoryY = y
    let rail: CGFloat = menu ? 80 : 0
    categories.isHidden = !menu
    for (i, item) in model.items("categories").enumerated() {
      let b = button(categories, item, CGRect(x: 0, y: CGFloat(i) * 52, width: rail, height: 52))
      b.tintColor = item.selected ? blue : muted
      if item.selected {
        b.backgroundColor = .white
        let bar = UIView(frame: CGRect(x: 0, y: 0, width: 3, height: 52))
        bar.backgroundColor = blue
        bar.isUserInteractionEnabled = false
        b.addSubview(bar)
      }
    }
    let railHeight = CGFloat(model.items("categories").count) * 52
    categories.contentSize = CGSize(width: rail, height: railHeight)
    if menu && !model.items("empty").isEmpty {
      let box = UIView(frame: CGRect(x: rail + 14, y: y, width: w - rail - 32, height: 106))
      body.addSubview(box)
      var dy: CGFloat = 10
      for item in model.items("empty") {
        if item.text("id").isEmpty {
          let h = max(34, height(item.text("title"), box.bounds.width, 14))
          label(
            box, item.text("title"), CGRect(x: 0, y: dy, width: box.bounds.width, height: h), 14,
            .regular, muted)
          dy += h
        } else {
          button(box, item, CGRect(x: 0, y: dy, width: box.bounds.width, height: 44)).tintColor =
            blue
          dy += 44
        }
      }
      box.frame.size.height = dy
      y += dy
    } else if !menu {
      y = blocks(model.items("empty"), y, w)
    }
    let x: CGFloat = menu ? rail + 13 : 18
    let rowWidth = w - x - (menu ? 13 : 18)
    for row in model.items("rows") {
      let h = course(row, width: rowWidth, draw: false).0
      rows.append((row, CGRect(x: x, y: y, width: rowWidth, height: h)))
      y += h
    }
    categoryEnd = max(y, categoryY + railHeight)
    categories.frame = CGRect(
      x: 0, y: categoryY, width: rail,
      height: min(categoryEnd - categoryY, max(52, bounds.height - 173)))
    y = blocks(model.items("after"), categoryEnd, w)
    let fullHeight = menu ? max(y + 108, tabY - 52 + bounds.height) : y + 118
    body.frame.size.height = fullHeight
    scroll.contentSize = body.frame.size
    checkout(w)
    var target = jump == "tabs" ? tabY - 52 : oldY
    if let anchor, let next = rows.first(where: { $0.0.text("key") == anchor.0.text("key") }) {
      target += next.1.minY - anchor.1.minY
    }
    jump = ""
    scroll.contentOffset.y = max(0, min(target, fullHeight - bounds.height))
    building = false
    updateStrip()
    updateScroll()
  }
  func scrollViewDidScroll(_ scrollView: UIScrollView) {
    if !building && active { if scrollView === strip { updateStrip() } else { updateScroll() } }
  }
  #if ENJOY_QA
    func inspect(_ request: [String: Any]) -> [String: Any] {
      layoutIfNeeded()
      func find(_ view: UIView, _ label: String) -> UIButton? {
        if let b = view as? UIButton, b.accessibilityLabel == label, b.isEnabled { return b }
        for child in view.subviews { if let match = find(child, label) { return match } }
        return nil
      }
      if let label = request["tap"] as? String {
        find(self, label)?.sendActions(for: .touchUpInside)
      }
      if let query = request["query"] as? String {
        search.text = query
        typed()
      }
      return [
        "active": active, "menu": menu, "count": rows.count,
        "links": model.items("actions").map { $0.text("link") },
        "total": model.item("total").text("title"), "y": position, "visibleRows": mounted.count,
      ]
    }
  #endif
  private func updateScroll() {
    let y = position
    let fixed = y >= coverHeight - 5
    toolbar(fixed)
    top.frame.origin.y = fixed ? y : 0
    tabs.frame.origin.y = max(tabY, y + 52)
    categories.frame.origin.y = min(max(categoryY, y + 104), categoryEnd - categories.bounds.height)
    let visible = scroll.bounds.insetBy(dx: 0, dy: -240)
    for i in Array(mounted.keys) where !visible.intersects(rows[i].1) {
      mounted.removeValue(forKey: i)?.removeFromSuperview()
    }
    // Rows are sorted by vertical position. Skip the offscreen prefix even for
    // a large imported menu, then stop immediately below the preload window.
    var low = 0
    var high = rows.count
    while low < high {
      let middle = (low + high) / 2
      if rows[middle].1.maxY < visible.minY { low = middle + 1 } else { high = middle }
    }
    for i in low..<rows.count {
      let entry = rows[i]
      if entry.1.minY > visible.maxY { break }
      guard mounted[i] == nil else { continue }
      guard let v = course(entry.0, width: entry.1.width, draw: true).1 else { continue }
      v.frame = entry.1
      body.addSubview(v)
      mounted[i] = v
    }
  }
}
