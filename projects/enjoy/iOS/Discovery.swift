import UIKit
import WebKit

private typealias Item = [String: Any]
extension Dictionary where Key == String, Value == Any {
  func text(_ k: String) -> String { self[k] as? String ?? "" }
  func item(_ k: String) -> [String:Any] { self[k] as? [String:Any] ?? [:] }
  func items(_ k: String) -> [[String:Any]] { self[k] as? [[String:Any]] ?? [] }
  var selected: Bool { self["selected"] as? Bool == true }
}

/// Standard discovery owns its scrolling, hit targets, keyboard and accessibility tree.
/// The catalog adapter exposes stable action identifiers, never web layout coordinates.
@MainActor final class DiscoveryView: UIView, UITextFieldDelegate {
  weak var web: WKWebView?
  private let scroll = UIScrollView(), content = UIView(), search = UITextField(), dock = UIView()
  private var model: Item = [:], width: CGFloat = 0, offset: CGFloat?, recentX: CGFloat = 0
  private weak var recent: UIScrollView?
  private let cache = NSCache<NSString, UIImage>()
  private let ink = UIColor(red: 25 / 255, green: 35 / 255, blue: 49 / 255, alpha: 1)
  private let muted = UIColor(red: 101 / 255, green: 105 / 255, blue: 117 / 255, alpha: 1)
  private let blue = UIColor(red: 23 / 255, green: 73 / 255, blue: 218 / 255, alpha: 1)
  private let line = UIColor(white: 0.92, alpha: 1)
  private let wash = UIColor(red: 245 / 255, green: 246 / 255, blue: 250 / 255, alpha: 1)
  private let notice = UIButton(type: .system)
  var position: CGFloat { max(0, scroll.contentOffset.y) }
  var active: Bool { model["open"] as? Bool == true }
  override init(frame: CGRect) {
    super.init(frame: frame)
    isHidden = true
    backgroundColor = .white
    overrideUserInterfaceStyle = .light
    accessibilityIdentifier = "discovery"
    scroll.contentInsetAdjustmentBehavior = .never
    scroll.keyboardDismissMode = .onDrag
    scroll.alwaysBounceVertical = true
    addSubview(scroll)
    scroll.addSubview(content)
    content.addSubview(search)
    addSubview(dock)
    addSubview(notice)
    search.delegate = self
    search.accessibilityIdentifier = "discovery.search"
    search.accessibilityLabel = "搜索餐厅、菜系或街区"
    search.font = .systemFont(ofSize: 16)
    search.returnKeyType = .search
    search.clearButtonMode = .whileEditing
    search.autocorrectionType = .no
    search.addTarget(self, action: #selector(typed), for: .editingChanged)
    search.layer.borderWidth = 1.5
    search.layer.borderColor = blue.cgColor
    search.layer.cornerRadius = 23
    let glass = UIButton(type: .system)
    glass.frame = CGRect(x: 0, y: 0, width: 42, height: 44)
    glass.setImage(icon("magnifyingglass", 16), for: .normal)
    glass.tintColor = muted
    glass.accessibilityLabel = "搜索"
    glass.addTarget(self, action: #selector(submit), for: .touchUpInside)
    let inset = UIView(frame: CGRect(x: 0, y: 0, width: 48, height: 44))
    glass.frame.origin.x = 3
    inset.addSubview(glass)
    search.leftView = inset
    search.leftViewMode = .always
    dock.layer.cornerRadius = 31.5
    dock.layer.borderWidth = 1
    dock.layer.borderColor = line.cgColor
    dock.backgroundColor = UIColor.white.withAlphaComponent(0.97)
    dock.layer.shadowColor = ink.cgColor
    dock.layer.shadowOpacity = 0.13
    dock.layer.shadowOffset = CGSize(width: 0, height: 4)
    dock.layer.shadowRadius = 12
    notice.backgroundColor = ink
    notice.tintColor = .white
    notice.layer.cornerRadius = 16
    notice.addTarget(self, action: #selector(undoNotice), for: .touchUpInside)
    cache.countLimit = 32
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
    scroll.panGestureRecognizer.require(toFail: back)
    scroll.panGestureRecognizer.require(toFail: forward)
  }
  func render(_ next: [String: Any], y: CGFloat) {
    let changed = model.text("source") != next.text("source")
    model = next
    isHidden = !active
    guard active else {
      endEditing(true)
      search.text = nil
      content.subviews.filter { $0 !== search }.forEach { $0.removeFromSuperview() }
      dock.subviews.forEach { $0.removeFromSuperview() }
      notice.setTitle(nil, for: .normal)
      return
    }
    if changed {
      offset = y
      recentX = 0
    }
    if changed || !search.isFirstResponder { search.text = model.text("query") }
    search.attributedPlaceholder = NSAttributedString(
      string: model.text("placeholder"),
      attributes: [.foregroundColor: UIColor(white: 0.63, alpha: 1)])
    width = 0
    setNeedsLayout()
  }
  private func send(_ id: String, _ action: String = "tap", _ value: String = "") {
    guard !id.isEmpty else { return }
    if action != "input" { endEditing(true) }
    web?.callAsyncJavaScript(
      "window.discoveryAction(id,action,value,y)",
      arguments: ["id": id, "action": action, "value": value, "y": max(0, scroll.contentOffset.y)],
      in: nil, in: .page)
  }
  @objc private func typed() {
    if search.markedTextRange == nil { send(model.text("source"), "input", search.text ?? "") }
  }
  @objc private func submit() { send(model.text("source"), "search", search.text ?? "") }
  @objc private func undoNotice() { send(model.text("undo")) }
  func textFieldShouldReturn(_ textField: UITextField) -> Bool {
    submit()
    return true
  }
  private func icon(_ name: String, _ size: CGFloat) -> UIImage? {
    UIImage(
      systemName: name,
      withConfiguration: UIImage.SymbolConfiguration(pointSize: size, weight: .regular))
  }
  @discardableResult private func label(
    _ title: String, _ frame: CGRect, _ size: CGFloat, _ weight: UIFont.Weight = .regular,
    _ color: UIColor? = nil, in parent: UIView? = nil
  ) -> UILabel {
    let l = UILabel(frame: frame)
    l.text = title
    l.font = .systemFont(ofSize: size, weight: weight)
    l.textColor = color ?? ink
    l.numberOfLines = 0
    (parent ?? content).addSubview(l)
    return l
  }
  @discardableResult private func button(
    _ id: String, _ title: String, _ frame: CGRect, _ size: CGFloat = 15,
    _ weight: UIFont.Weight = .regular, in parent: UIView? = nil
  ) -> UIButton {
    let b = UIButton(type: .system)
    b.frame = frame
    b.tintColor = ink
    b.setTitle(title, for: .normal)
    b.titleLabel?.font = .systemFont(ofSize: size, weight: weight)
    b.addAction(UIAction { [weak self] _ in self?.send(id) }, for: .touchUpInside)
    (parent ?? content).addSubview(b)
    return b
  }
  private func rule(_ frame: CGRect) {
    let v = UIView(frame: frame)
    v.backgroundColor = line
    content.addSubview(v)
  }
  private func height(
    _ text: String, _ width: CGFloat, _ size: CGFloat, _ weight: UIFont.Weight = .regular
  ) -> CGFloat {
    ceil(
      (text as NSString).boundingRect(
        with: CGSize(width: max(1, width), height: 1000),
        options: [.usesLineFragmentOrigin, .usesFontLeading],
        attributes: [.font: UIFont.systemFont(ofSize: size, weight: weight)], context: nil
      ).height)
  }
  private func photo(_ path: String, _ frame: CGRect, in parent: UIView, remote: Bool = false) {
    guard !path.isEmpty else { return }
    let v = UIImageView(frame: frame)
    v.contentMode = .scaleAspectFill
    v.clipsToBounds = true
    v.layer.cornerRadius = 11
    parent.addSubview(v)
    if !remote, let image = cache.object(forKey: path as NSString) {
      v.image = image
      return
    }
    Task { [weak self, weak v] in
      let source: String
      if remote {
        guard
          let result = try? await self?.web?.callAsyncJavaScript(
            "return window.discoveryImage(id)", arguments: ["id": path], in: nil,
            contentWorld: .page)
            as? String
        else { return }
        source = result
      } else {
        source = path
      }
      let cg = await Task.detached(priority: .userInitiated) { () -> CGImage? in
        let bytes: Data?
        if source.hasPrefix("data:image/"), let comma = source.firstIndex(of: ",") {
          bytes = Data(base64Encoded: String(source[source.index(after: comma)...]))
        } else if let url = Bundle.main.url(forResource: source, withExtension: nil) {
          bytes = try? Data(contentsOf: url)
        } else {
          return nil
        }
        guard let bytes else { return nil }
        return try? ImagePipeline.thumbnail(bytes, limit: 360)
      }.value
      if let cg {
        let image = UIImage(cgImage: cg)
        v?.image = image
        if !remote { self?.cache.setObject(image, forKey: path as NSString) }
      }
    }
  }
  private func restaurant(_ row: Item, _ y: CGFloat, _ w: CGFloat) -> CGFloat {
    let compact = w <= 329
    let side: CGFloat = compact ? 82 : 100
    let x = side + 12
    let available = w - x
    let name = row.text("title")
    let branch = row.text("branch")
    let facts = row.text("facts")
    let styled = NSAttributedString(
      string: name, attributes: [.font: UIFont.boldSystemFont(ofSize: 18), .kern: -0.4])
    let h = max(
      23,
      ceil(
        styled.boundingRect(
          with: CGSize(width: available - 37, height: 1000),
          options: [.usesLineFragmentOrigin, .usesFontLeading], context: nil
        ).height))
    let detail = max(18, height(branch, available - 39, 13))
    let info = max(20, height(facts, available - 39, 13))
    let base = 13 + h + 4 + detail + 3 + info
    let target = button(
      row.text("id"), "", CGRect(x: 0, y: y, width: w, height: max(base, compact ? 101 : 113)))
    target.accessibilityLabel = [name, branch, facts, row.text("badge")].filter { !$0.isEmpty }
      .joined(separator: "，")
    target.accessibilityIdentifier = "discovery.restaurant." + name
    photo(
      row.text("photo"), CGRect(x: 0, y: 13, width: side, height: compact ? 88 : 100), in: target)
    if !row.text("badge").isEmpty {
      let tag = label(
        row.text("badge"), CGRect(x: 5, y: 20, width: 42, height: 18), 10, .regular, .white,
        in: target)
      tag.backgroundColor = UIColor.black.withAlphaComponent(0.65)
      tag.textAlignment = .center
      tag.layer.cornerRadius = 5
      tag.clipsToBounds = true
    }
    label(name, CGRect(x: x, y: 13, width: available - 37, height: h), 18, .bold, in: target)
      .attributedText = styled
    label(
      branch, CGRect(x: x, y: 17 + h, width: available - 39, height: detail), 13, .regular, muted,
      in: target)
    label(
      facts, CGRect(x: x, y: base - info, width: available - 39, height: info), 13, .regular, muted,
      in: target)
    let save = row.item("save")
    let heart = button(save.text("id"), "", CGRect(x: w - 38, y: y + 5, width: 44, height: 44))
    heart.setImage(icon(save.selected ? "heart.fill" : "heart", 17), for: .normal)
    heart.tintColor = save.selected ? blue : ink
    heart.accessibilityLabel = save.text("label")
    if save.selected { heart.accessibilityTraits.insert(.selected) }
    let left = compact ? 0 : x
    let top = y + max(base + 7, compact ? 108 : 0)
    let dw = (w - left - 7) / 2
    let dishes = row.items("dishes")
    let dh = dishes.reduce(CGFloat(44)) {
      max(
        $0,
        12 + max(17, height($1.text("title"), dw - 18, 13)) + ($1.text("price").isEmpty ? 0 : 21))
    }
    for (i, dish) in dishes.enumerated() {
      let b = button(
        dish.text("id"), "", CGRect(x: left + CGFloat(i) * (dw + 7), y: top, width: dw, height: dh))
      b.backgroundColor = UIColor(white: 0.97, alpha: 1)
      b.layer.cornerRadius = 7
      b.accessibilityLabel = dish.text("title") + " " + dish.text("price")
      let price = dish.text("price")
      let th = dh - 12 - (price.isEmpty ? 0 : 21)
      label(dish.text("title"), CGRect(x: 9, y: 6, width: dw - 18, height: th), 13, in: b)
      if !price.isEmpty {
        label(
          price, CGRect(x: 9, y: 8 + th, width: dw - 18, height: 19), 14, .bold,
          UIColor(red: 196 / 255, green: 72 / 255, blue: 33 / 255, alpha: 1), in: b)
      }
    }
    let bottom = max(y + 128, top + (dishes.isEmpty ? 0 : dh) + 12)
    rule(CGRect(x: 0, y: bottom, width: w, height: 1))
    return bottom + 1
  }
  private func header(_ w: CGFloat) -> CGFloat {
    let city = model.item("city")
    let visit = model.item("visit")
    let cw = min(w * 0.43, CGFloat(city.text("title").count) * 20 + 38)
    let location = button(city.text("id"), "", CGRect(x: 0, y: 10, width: cw, height: 44))
    symbol("mappin.circle", 16, ink, CGRect(x: 0, y: 13, width: 17, height: 18), location)
    let cityLabel = label(
      city.text("title"), CGRect(x: 22, y: 0, width: cw - 36, height: 44), 20, .bold, in: location)
    cityLabel.numberOfLines = 1
    symbol("chevron.down", 10, ink, CGRect(x: cw - 11, y: 22, width: 10, height: 10), location)
    location.accessibilityLabel = city.text("title")
    let party = button(
      visit.text("id"), " " + visit.text("title"),
      CGRect(x: cw + 8, y: 10, width: w - cw - 54, height: 44), 14, .medium)
    party.setImage(icon("person.2", 11), for: .normal)
    party.contentHorizontalAlignment = .left
    let settings = button(
      model.item("settings").text("id"), "", CGRect(x: w - 35, y: 10, width: 44, height: 44))
    settings.setImage(icon("slider.horizontal.3", 15), for: .normal)
    settings.accessibilityLabel = "设置"
    var y: CGFloat = 66
    for group in model.items("inbox") {
      if !group.text("detail").isEmpty {
        label(group.text("detail"), CGRect(x: 0, y: y, width: w, height: 22), 13, .regular, muted)
        y += 24
      }
      let actions = group.items("actions")
      for (i, a) in actions.enumerated() {
        let second = i > 0
        let b = button(
          a.text("id"), a.text("title"),
          CGRect(
            x: second ? w - 70 : 0, y: y, width: second ? 70 : w - (actions.count > 1 ? 78 : 0),
            height: 44))
        b.layer.cornerRadius = 22
        b.backgroundColor = second ? wash : blue
        b.tintColor = second ? ink : .white
      }
      y += 56
    }
    search.frame = CGRect(x: 0, y: y, width: w - 91, height: 47)
    let help = model.item("help")
    let b = button(
      help.text("id"), help.text("title"), CGRect(x: w - 82, y: y + 1, width: 82, height: 45), 16,
      .semibold)
    b.layer.cornerRadius = 22
    b.backgroundColor = blue
    b.tintColor = .white
    y += 52
    let visits = model.items("recent")
    if !visits.isEmpty {
      y += 10
      label("最近吃过", CGRect(x: 0, y: y, width: w - 80, height: 44), 18, .bold)
      button(model.text("more"), "全部 ›", CGRect(x: w - 70, y: y, width: 70, height: 44)).tintColor =
        blue
      y += 46
      let rail = UIScrollView(frame: CGRect(x: 0, y: y, width: w, height: 72))
      content.addSubview(rail)
      recent = rail
      rail.showsHorizontalScrollIndicator = false
      let cw = visits.count == 1 ? w : w * 0.76
      for (i, v) in visits.enumerated() {
        let b = button(
          v.text("id"), "", CGRect(x: CGFloat(i) * (cw + 10), y: 0, width: cw, height: 70), in: rail
        )
        b.layer.borderWidth = 1
        b.layer.borderColor = line.cgColor
        b.layer.cornerRadius = 15
        b.accessibilityLabel = v.text("title") + " " + v.text("detail")
        let x: CGFloat = v.text("image").isEmpty ? 12 : 70
        photo(v.text("image"), CGRect(x: 12, y: 11, width: 48, height: 48), in: b, remote: true)
        label(
          v.text("title"), CGRect(x: x, y: 12, width: cw - x - 12, height: 21), 16, .bold, in: b
        ).numberOfLines = 1
        label(
          v.text("detail"), CGRect(x: x, y: 36, width: cw - x - 12, height: 18), 13, .regular,
          muted, in: b
        ).numberOfLines = 1
      }
      rail.contentSize = CGSize(width: CGFloat(visits.count) * (cw + 10) - 10, height: 72)
      rail.contentOffset.x = min(recentX, max(0, rail.contentSize.width - w))
      y += 88
    }
    y = disclosure(model.item("drafts"), at: y, width: w)
    for item in model.items("unfinished") {
      let title = item.text("title")
      let h = max(44, height(title, w - 16, 15) + 16)
      let b = button(item.text("id"), title, CGRect(x: 0, y: y, width: w, height: h))
      b.titleLabel?.numberOfLines = 0
      b.contentHorizontalAlignment = .left
      y += h
    }
    var x: CGFloat = 0
    for tab in model.items("tabs") {
      let size: CGFloat = tab.selected ? 19 : 16
      let tw = ceil(
        (tab.text("title") as NSString).size(withAttributes: [
          .font: UIFont.systemFont(ofSize: size)
        ]).width)
      let b = button(
        tab.text("id"), tab.text("title"), CGRect(x: x - 4, y: y, width: tw + 8, height: 44), size,
        tab.selected ? .bold : .regular)
      b.tintColor = tab.selected ? ink : muted
      if tab.selected {
        b.accessibilityTraits.insert(.selected)
        let bar = UIView(frame: CGRect(x: x, y: y + 41, width: 23, height: 3))
        bar.backgroundColor = blue
        bar.layer.cornerRadius = 1.5
        content.addSubview(bar)
      }
      x += tw + 23
    }
    rule(CGRect(x: 0, y: y + 44, width: w, height: 1))
    y += 53
    let choices = model.items("choices")
    let selected = model.text("selected")
    let name = choices.first { $0.text("id") == selected }?.text("title") ?? ""
    let menu = button("", "", CGRect(x: 0, y: y - 2, width: 98, height: 44))
    let pill = UIView(frame: CGRect(x: 0, y: 9, width: 98, height: 26))
    pill.isUserInteractionEnabled = false
    pill.backgroundColor = wash
    pill.layer.cornerRadius = 13
    menu.addSubview(pill)
    let caption = label(
      name, CGRect(x: 14, y: 0, width: 60, height: 26), 14, .regular, selected.isEmpty ? ink : blue,
      in: pill)
    caption.numberOfLines = 1
    caption.adjustsFontSizeToFitWidth = true
    caption.minimumScaleFactor = 0.85
    symbol("chevron.up", 9, ink, CGRect(x: 76, y: 16, width: 9, height: 5), menu)
    symbol("chevron.down", 9, ink, CGRect(x: 76, y: 23, width: 9, height: 5), menu)
    menu.tintColor = selected.isEmpty ? ink : blue
    menu.accessibilityLabel = "按菜系筛选"
    menu.accessibilityValue = name
    menu.menu = UIMenu(
      children: choices.map { item in
        let value = item.text("id")
        return UIAction(title: item.text("title"), state: value == selected ? .on : .off) {
          [weak self] _ in
          guard let self else { return }
          self.send(self.model.text("filter"), "select", value)
        }
      })
    menu.showsMenuAsPrimaryAction = true
    let priced = model.item("priced")
    let layout = model.item("layout")
    let price = button(
      priced.text("id"), priced.text("title"), CGRect(x: 106, y: y, width: 70, height: 40), 14)
    price.layer.cornerRadius = 20
    price.backgroundColor = priced.selected ? blue.withAlphaComponent(0.09) : wash
    price.tintColor = priced.selected ? blue : ink
    if priced.selected { price.accessibilityTraits.insert(.selected) }
    button(
      layout.text("id"), layout.text("title"), CGRect(x: w - 44, y: y - 2, width: 44, height: 44),
      14
    ).tintColor = muted
    return y + 43
  }
  private func symbol(
    _ name: String, _ size: CGFloat, _ color: UIColor, _ frame: CGRect, _ parent: UIView
  ) {
    let v = UIImageView(image: icon(name, size))
    v.frame = frame
    v.contentMode = .scaleAspectFit
    v.tintColor = color
    parent.addSubview(v)
  }
  private func disclosure(_ item: Item, at y: CGFloat, width: CGFloat) -> CGFloat {
    guard !item.text("id").isEmpty else { return y }
    let expanded = item["expanded"] as? Bool == true
    let b = button(
      item.text("id"), (expanded ? "▾ " : "▸ ") + item.text("title"),
      CGRect(x: 0, y: y, width: width, height: 44), 15, .semibold)
    b.contentHorizontalAlignment = .left
    b.tintColor = blue
    b.accessibilityLabel = item.text("title")
    b.accessibilityValue = expanded ? "已展开" : "已收起"
    return y + 44
  }
  private func personal(_ item: Item, at y: CGFloat, width: CGFloat) -> CGFloat {
    let title = item.text("title")
    let detail = item.text("detail")
    let h = max(24, height(title, width, 17, .bold))
    let sub = max(21, height(detail, width, 13))
    let b = button(item.text("id"), "", CGRect(x: 0, y: y, width: width, height: h + sub + 23))
    b.accessibilityLabel = title + " " + detail
    label(title, CGRect(x: 0, y: 8, width: width, height: h), 17, .bold, in: b)
    label(detail, CGRect(x: 0, y: 12 + h, width: width, height: sub), 13, .regular, muted, in: b)
    return y + h + sub + 27
  }
  private func navigation() {
    dock.subviews.forEach { $0.removeFromSuperview() }
    let items = model.items("dock")
    let symbols = ["location.north.circle", "book.closed", "camera", "heart", "star"]
    let w = (dock.bounds.width - 18) / 5
    for (i, item) in items.prefix(5).enumerated() {
      let b = button(
        item.text("id"), "", CGRect(x: 9 + CGFloat(i) * w, y: 7, width: w, height: 49), in: dock)
      let color: UIColor = i == 2 ? .white : item.selected ? blue : muted
      b.layer.cornerRadius = 24
      b.backgroundColor =
        i == 2
        ? blue
        : item.selected ? UIColor(red: 239 / 255, green: 243 / 255, blue: 1, alpha: 1) : .clear
      symbol(symbols[i], 18, color, CGRect(x: (w - 21) / 2, y: 5, width: 21, height: 21), b)
      label(
        item.text("title"), CGRect(x: 0, y: 28, width: w, height: 16), 11, .semibold, color, in: b
      ).textAlignment = .center
      b.accessibilityLabel = item.text("title")
      if item.selected { b.accessibilityTraits.insert(.selected) }
    }
  }
  #if ENJOY_QA
    func inspection() -> [String: Any] {
      layoutIfNeeded()
      return [
        "active": active, "query": search.text ?? "",
        "dock": dock.subviews.compactMap { $0.accessibilityLabel },
        "restaurants": content.subviews.filter {
          $0.accessibilityIdentifier?.hasPrefix("discovery.restaurant.") == true
        }.count,
      ]
    }
  #endif
  override func layoutSubviews() {
    super.layoutSubviews()
    guard active, bounds.width > 0 else { return }
    scroll.frame = bounds
    let dw = min(bounds.width - 24, 546)
    let w = min(bounds.width - 36, 534)
    dock.frame = CGRect(x: (bounds.width - dw) / 2, y: bounds.height - 69, width: dw, height: 63)
    notice.frame = CGRect(x: (bounds.width - w) / 2, y: bounds.height - 125, width: w, height: 44)
    guard width != bounds.width else { return }
    width = bounds.width
    let y0 = offset ?? scroll.contentOffset.y
    if offset == nil { recentX = recent?.contentOffset.x ?? 0 }
    offset = nil
    content.subviews.filter { $0 !== search }.forEach { $0.removeFromSuperview() }
    var y = header(w)
    for row in model.items("rows") { y = restaurant(row, y, w) }
    if !model.text("empty").isEmpty {
      let h = max(64, height(model.text("empty"), w, 15) + 24)
      label(model.text("empty"), CGRect(x: 0, y: y, width: w, height: h), 15).textAlignment =
        .center
      y += h
    }
    for item in model.items("footer") {
      button(item.text("id"), item.text("title"), CGRect(x: 0, y: y, width: w, height: 46))
        .tintColor = blue
      y += 46
    }
    if !model.text("personalTitle").isEmpty {
      label(model.text("personalTitle"), CGRect(x: 0, y: y, width: w, height: 44), 19, .bold)
      y += 44
    }
    for item in model.items("personal") { y = personal(item, at: y, width: w) }
    y = disclosure(model.item("remaining"), at: y, width: w)
    for item in model.items("others") { y = personal(item, at: y, width: w) }
    let add = model.item("add")
    button(add.text("id"), add.text("title"), CGRect(x: 0, y: y, width: w, height: 44))
    content.frame = CGRect(x: (bounds.width - w) / 2, y: 0, width: w, height: y + 152)
    scroll.contentSize = CGSize(width: bounds.width, height: content.frame.height)
    scroll.contentOffset.y = max(0, min(y0, content.frame.height - bounds.height))
    navigation()
    notice.isHidden = model.text("notice").isEmpty
    notice.setTitle(
      model.text("notice") + (model.text("undo").isEmpty ? "" : "    撤销"), for: .normal)
  }
}
