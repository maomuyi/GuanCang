import AVFoundation
import PhotosUI
import UIKit
import UniformTypeIdentifiers
import WebKit

private typealias DataRow = [String: Any]
extension Dictionary where Key == String, Value == Any {
  fileprivate func str(_ key: String) -> String { self[key] as? String ?? "" }
  fileprivate func flag(_ key: String) -> Bool { self[key] as? Bool ?? false }
  fileprivate var options: [DataRow] { self["options"] as? [DataRow] ?? [] }
}

/// Owns the visible controls for one navigation level. The shared document
/// renders the acknowledged values and supplies field descriptors.
@MainActor
final class SheetForm: UIView, UITextViewDelegate, UITextFieldDelegate,
  UIDocumentPickerDelegate, PHPickerViewControllerDelegate, UIImagePickerControllerDelegate,
  UINavigationControllerDelegate
{
  weak var web: WKWebView?
  weak var presenter: UIViewController?
  let scroll = UIScrollView()
  let bodyStack = UIStackView()
  let footer = UIStackView()
  private var views = [String: UIView]()
  private var signatures = [String: NSDictionary]()
  private var values = FieldValues()
  private var limits = [String: Int]()
  private var numbers = Set<String>()
  private var dates = [String: (UIDatePicker, DateFormatter)]()
  private var fileID = ""
  private var lastError = ""
  private static var sequence = 0
  private var panelID = ""
  private var lastWidth: CGFloat = 0
  var onResize: (() -> Void)?
  var onEdit: ((Int) -> Void)?

  init(web: WKWebView, page: UIViewController) {
    self.web = web
    presenter = page
    super.init(frame: .zero)
    backgroundColor = UIColor {
      $0.userInterfaceStyle == .dark ? .black : UIColor(white: 0.95, alpha: 1)
    }
    translatesAutoresizingMaskIntoConstraints = false
    page.view.addSubview(self)
    scroll.keyboardDismissMode = .interactive
    scroll.alwaysBounceVertical = true
    scroll.contentInsetAdjustmentBehavior = .never
    addSubview(scroll)
    addSubview(footer)
    scroll.addSubview(bodyStack)
    for stack in [bodyStack, footer] {
      stack.axis = .vertical
      stack.spacing = 8
      stack.translatesAutoresizingMaskIntoConstraints = false
    }
    scroll.translatesAutoresizingMaskIntoConstraints = false
    let safe = page.view.safeAreaLayoutGuide
    let bottom = bottomAnchor.constraint(equalTo: safe.bottomAnchor)
    bottom.priority = .defaultHigh
    NSLayoutConstraint.activate([
      topAnchor.constraint(equalTo: safe.topAnchor),
      leadingAnchor.constraint(equalTo: safe.leadingAnchor),
      trailingAnchor.constraint(equalTo: safe.trailingAnchor), bottom,
      bottomAnchor.constraint(lessThanOrEqualTo: page.view.keyboardLayoutGuide.topAnchor),
      scroll.topAnchor.constraint(equalTo: topAnchor),
      scroll.leadingAnchor.constraint(equalTo: leadingAnchor),
      scroll.trailingAnchor.constraint(equalTo: trailingAnchor),
      scroll.bottomAnchor.constraint(equalTo: footer.topAnchor, constant: -6),
      footer.leadingAnchor.constraint(equalTo: leadingAnchor, constant: 16),
      footer.trailingAnchor.constraint(equalTo: trailingAnchor, constant: -16),
      footer.bottomAnchor.constraint(equalTo: bottomAnchor, constant: -6),
      bodyStack.topAnchor.constraint(equalTo: scroll.contentLayoutGuide.topAnchor, constant: 8),
      bodyStack.bottomAnchor.constraint(
        equalTo: scroll.contentLayoutGuide.bottomAnchor, constant: -10),
      bodyStack.leadingAnchor.constraint(
        equalTo: scroll.contentLayoutGuide.leadingAnchor, constant: 16),
      bodyStack.trailingAnchor.constraint(
        equalTo: scroll.contentLayoutGuide.trailingAnchor, constant: -16),
      bodyStack.widthAnchor.constraint(equalTo: scroll.frameLayoutGuide.widthAnchor, constant: -32),
    ])
  }
  required init?(coder: NSCoder) { fatalError() }
  override func layoutSubviews() {
    super.layoutSubviews()
    if bounds.width > 0 && abs(lastWidth - bounds.width) > 1 {
      lastWidth = bounds.width
      DispatchQueue.main.async { [weak self] in self?.onResize?() }
    }
  }
  func fittedHeight(width: CGFloat) -> CGFloat {
    let size = CGSize(width: max(210, (bounds.width > 0 ? bounds.width : width) - 32), height: 0)
    return [bodyStack, footer].reduce(CGFloat(30)) { sum, stack in
      sum
        + stack.systemLayoutSizeFitting(
          size, withHorizontalFittingPriority: .required, verticalFittingPriority: .fittingSizeLevel
        ).height
    }
  }
  private func send(_ id: String, _ action: String = "click", _ value: Any = "") {
    guard window != nil, !isHidden else { return }
    Self.sequence += 1
    let version = Self.sequence
    if ["edit","set"].contains(action), let text=value as? String { values.edit(id,value:text,revision:version) }
    if action=="toggle", let checked=value as? Bool { values.edit(id,value:checked ? "1":"0",revision:version) }
    if ["edit","set","toggle","file"].contains(action) { onEdit?(version) }
    web?.callAsyncJavaScript(
      "window.enjoyControl(id,action,value,version)",
      arguments: ["id": id, "action": action, "value": value, "version": version], in: nil,
      in: .page
    ) { [weak self] result in
      if case .failure = result { self?.error("操作未完成，请重试。") }
    }
  }
  private func error(_ message: String) {
    guard presenter?.presentedViewController == nil else { return }
    let alert = UIAlertController(title: message, message: nil, preferredStyle: .alert)
    alert.addAction(UIAlertAction(title: "好", style: .default))
    presenter?.present(alert, animated: true)
  }
  private func label(_ text: String, _ style: UIFont.TextStyle = .body) -> UILabel {
    let v = UILabel()
    v.text = text
    v.font = .preferredFont(forTextStyle: style)
    v.adjustsFontForContentSizeCategory = true
    v.numberOfLines = 0
    return v
  }
  private func stack(_ children: [UIView], vertical: Bool = false, card: Bool = true) -> UIStackView
  {
    let s = UIStackView(arrangedSubviews: children)
    s.axis = vertical ? .vertical : .horizontal
    s.alignment = vertical ? .fill : .center
    s.spacing = 10
    if card {
      s.backgroundColor = UIColor {
        $0.userInterfaceStyle == .dark ? .secondarySystemBackground : .white
      }
      s.layer.cornerRadius = 14
      s.layer.cornerCurve = .continuous
      s.isLayoutMarginsRelativeArrangement = true
      s.directionalLayoutMargins = .init(top: 5, leading: 14, bottom: 5, trailing: 12)
      s.heightAnchor.constraint(greaterThanOrEqualToConstant: 50).isActive = true
    }
    return s
  }
  private func icon(_ name: String) -> UIImageView {
    let view = UIImageView(image: UIImage(systemName: name))
    view.tintColor = .systemBlue
    view.contentMode = .scaleAspectFit
    view.widthAnchor.constraint(equalToConstant: 23).isActive = true
    return view
  }
  private func field(_ r: DataRow, _ control: UIView, vertical: Bool = false) -> UIView {
    var pieces = [UIView]()
    if !r.str("icon").isEmpty { pieces.append(icon(r.str("icon"))) }
    let title = r.str("title")
    if !title.isEmpty {
      let caption = label(title)
      caption.setContentHuggingPriority(.defaultHigh, for: .horizontal)
      caption.isUserInteractionEnabled = true
      caption.addGestureRecognizer(
        UITapGestureRecognizer(target: self, action: #selector(activateField(_:))))
      if !vertical && !(control is UISwitch) {
        caption.widthAnchor.constraint(lessThanOrEqualToConstant: 155).isActive = true
      }
      pieces.append(caption)
    }
    control.accessibilityLabel = title.isEmpty ? r.str("hint") : title
    control.heightAnchor.constraint(greaterThanOrEqualToConstant: 40).isActive = true
    if control is UISwitch || control is UIDatePicker && !vertical {
      let spacer = UIView()
      spacer.setContentHuggingPriority(.defaultLow, for: .horizontal)
      pieces.append(spacer)
      control.setContentHuggingPriority(.required, for: .horizontal)
    }
    pieces.append(control)
    return stack(pieces, vertical: vertical)
  }
  @objc private func activateField(_ gesture: UITapGestureRecognizer) {
    guard let control = (gesture.view?.superview as? UIStackView)?.arrangedSubviews.last else {
      return
    }
    if let toggle = control as? UISwitch, toggle.isEnabled {
      toggle.setOn(!toggle.isOn, animated: true)
      toggle.sendActions(for: .valueChanged)
    } else if let button = control as? UIButton, button.isEnabled {
      button.performPrimaryAction()
    } else if control is UITextField {
      control.becomeFirstResponder()
    }
  }
  private func button(
    _ text: String, primary: Bool = false, icon: String = "", action: @escaping () -> Void
  ) -> UIButton {
    var c: UIButton.Configuration = primary ? .filled() : .plain()
    c.title = text
    c.titleLineBreakMode = .byWordWrapping
    c.cornerStyle = .large
    c.baseBackgroundColor = UIColor(red: 0.08, green: 0.27, blue: 0.84, alpha: 1)
    c.baseForegroundColor = primary ? .white : .label
    if !icon.isEmpty {
      c.image = UIImage(systemName: icon)
      c.imagePadding = 12
      if !primary { c.imageColorTransformer = UIConfigurationColorTransformer { _ in .systemBlue } }
    }
    let b = UIButton(configuration: c, primaryAction: UIAction { _ in action() })
    b.heightAnchor.constraint(greaterThanOrEqualToConstant: 48).isActive = true
    b.contentHorizontalAlignment = primary ? .center : .leading
    b.titleLabel?.numberOfLines = 0
    return b
  }
  private func accessory() -> UIToolbar {
    let bar = UIToolbar()
    bar.items = [
      .flexibleSpace(),
      UIBarButtonItem(
        systemItem: .done, primaryAction: UIAction { [weak self] _ in self?.endEditing(true) }),
    ]
    bar.sizeToFit()
    return bar
  }
  private func reveal(_ view: UIView) {
    DispatchQueue.main.asyncAfter(deadline: .now() + 0.3) { [weak self, weak view] in
      guard let self, let view, view.isDescendant(of: self.scroll) else { return }
      self.scroll.scrollRectToVisible(
        view.convert(view.bounds, to: self.scroll).insetBy(dx: 0, dy: -12), animated: true)
    }
  }
  func textField(
    _ textField: UITextField, shouldChangeCharactersIn range: NSRange,
    replacementString string: String
  ) -> Bool {
    let id = textField.accessibilityIdentifier ?? ""
    guard let nextRange = Range(range, in: textField.text ?? "") else { return false }
    let next = (textField.text ?? "").replacingCharacters(in: nextRange, with: string)
    if let limit = limits[id], limit > 0, next.utf16.count > limit && !string.isEmpty {
      return false
    }
    if numbers.contains(id) {
      return next.range(of: "^-?[0-9]*([.,][0-9]*)?$", options: .regularExpression) != nil
    }
    return true
  }
  func textFieldDidBeginEditing(_ textField: UITextField) { reveal(textField) }
  func textViewDidBeginEditing(_ textView: UITextView) { reveal(textView) }
  func textFieldShouldReturn(_ textField: UITextField) -> Bool {
    textField.resignFirstResponder()
    return true
  }
  func textViewDidChange(_ v: UITextView) {
    v.viewWithTag(991)?.isHidden = !v.text.isEmpty
    send(v.accessibilityIdentifier ?? "", "edit", v.text ?? "")
  }
  func textViewDidEndEditing(_ v: UITextView) { send(v.accessibilityIdentifier ?? "", "commit") }

  private func image(_ id: String, large: Bool, fixedWidth: Bool = true) -> UIImageView {
    let v = UIImageView()
    v.contentMode = large ? .scaleAspectFit : .scaleAspectFill
    v.clipsToBounds = true
    v.layer.cornerRadius = 12
    v.heightAnchor.constraint(equalToConstant: large ? 210 : 56).isActive = true
    if !large && fixedWidth { v.widthAnchor.constraint(equalToConstant: 56).isActive = true }
    web?.callAsyncJavaScript(
      "return window.enjoyImage(id)", arguments: ["id": id], in: nil, in: .page
    ) { [weak v] result in
      guard let v, case .success(let raw) = result, let path = raw as? String else { return }
      Task { [weak v] in
        let image = await Task.detached(priority: .userInitiated) { () -> CGImage? in
          let data: Data?
          if path.hasPrefix("data:"), let comma = path.firstIndex(of: ",") {
            data = Data(base64Encoded: String(path[path.index(after: comma)...]))
          } else if let url = URL(string: path), url.scheme == "enjoy",
                    let local = Bundle.main.url(forResource: url.lastPathComponent, withExtension: nil) {
            data = try? Data(contentsOf: local)
          } else { return nil }
          guard let data else { return nil }
          return try? ImagePipeline.thumbnail(data,limit:large ? 1280 : 384)
        }.value
        if let image { v?.image = UIImage(cgImage:image) }
      }
    }
    return v
  }
  private func make(_ r: DataRow) -> UIView {
    let id = r.str("id")
    let type = r.str("type")
    let title = r.str("title")
    let value = r.str("value")
    switch type {
    case "heading", "note":
      let l = label(title, type == "heading" ? .headline : .subheadline)
      if type == "note" { l.textColor = .secondaryLabel }
      return l
    case "photos":
      let pictures = r.options.map { option -> UIView in
        let photo = image(option.str("value"), large: false, fixedWidth: false)
        photo.isAccessibilityElement = true
        photo.accessibilityLabel = option.str("title")
        return photo
      }
      let strip = stack(pictures, card: false)
      strip.distribution = .fillEqually
      return strip
    case "order":
      let translation = label(r.str("subtitle"), .subheadline)
      translation.textColor = .secondaryLabel
      let names = stack([label(title, .headline), translation], vertical: true, card: false)
      names.spacing = 2
      let qty = label(r.str("quantity"), .headline)
      qty.setContentHuggingPriority(.required, for: .horizontal)
      return stack([names, qty])
    case "image":
      let photo = image(id, large: true)
      if r.flag("cover") { photo.contentMode = .scaleAspectFill }
      photo.isAccessibilityElement = true
      photo.accessibilityLabel = title
      return photo
    case "memo":
      let v = UITextView()
      v.delegate = self
      v.accessibilityIdentifier = id
      v.text = value
      v.font = .preferredFont(forTextStyle: .body)
      v.adjustsFontForContentSizeCategory = true
      v.backgroundColor = .clear
      v.isEditable = !r.flag("readOnly")
      v.inputAccessoryView = accessory()
      v.heightAnchor.constraint(equalToConstant: r.str("field") == "wish" ? 72 : 128).isActive =
        true
      v.accessibilityLabel = title
      v.accessibilityHint = r.str("hint")
      let hint = label(r.str("hint").isEmpty ? title : r.str("hint"))
      hint.tag = 991
      hint.textColor = .placeholderText
      hint.isUserInteractionEnabled = false
      hint.isHidden = !value.isEmpty
      hint.translatesAutoresizingMaskIntoConstraints = false
      v.addSubview(hint)
      NSLayoutConstraint.activate([
        hint.leadingAnchor.constraint(equalTo: v.frameLayoutGuide.leadingAnchor, constant: 5),
        hint.trailingAnchor.constraint(equalTo: v.frameLayoutGuide.trailingAnchor, constant: -5),
        hint.topAnchor.constraint(equalTo: v.frameLayoutGuide.topAnchor, constant: 8),
      ])
      return stack([v])
    case "checkbox" where !["dish", "pick", "liked"].contains(r.str("field")):
      let toggle = UISwitch()
      toggle.isOn = r.flag("checked")
      toggle.isEnabled = !r.flag("disabled")
      toggle.addAction(UIAction { [weak self, weak toggle] _ in
        self?.send(id,"toggle",toggle?.isOn ?? false)
      }, for: .valueChanged)
      return field(r, toggle)
    case "checkbox", "radio":
      var config = UIButton.Configuration.plain()
      config.title = title
      config.titleLineBreakMode = .byWordWrapping
      config.image = UIImage(systemName: r.flag("checked") ? "checkmark.circle.fill" : "circle")
      config.imagePadding = 10
      config.baseForegroundColor = .label
      config.imageColorTransformer = UIConfigurationColorTransformer { _ in
        r.flag("checked") ? .systemBlue : .tertiaryLabel
      }
      let b = UIButton(
        configuration: config, primaryAction: UIAction { [weak self] _ in self?.send(id) })
      b.contentHorizontalAlignment = .leading
      b.isEnabled = !r.flag("disabled")
      b.accessibilityValue = r.flag("checked") ? "已选" : "未选"
      b.heightAnchor.constraint(greaterThanOrEqualToConstant: 44).isActive = true
      return stack([b])
    case "segments":
      let options = r.options
      let c = UISegmentedControl(items: options.map { $0.str("title") })
      c.selectedSegmentIndex =
        options.firstIndex { $0.flag("checked") } ?? UISegmentedControl.noSegment
      c.addAction(
        UIAction { [weak self, weak c] _ in
          if let i = c?.selectedSegmentIndex, options.indices.contains(i) {
            self?.send(options[i].str("value"))
          }
        }, for: .valueChanged)
      return field(r, c, vertical: !title.isEmpty)
    case "chips":
      let lines = stride(from: 0, to: r.options.count, by: 3).map { start -> UIView in
        let buttons = r.options[start..<min(start + 3, r.options.count)].map { option -> UIView in
          let b = button(option.str("title"), primary: option.flag("checked")) { [weak self] in
            self?.send(option.str("value"))
          }
          if !option.flag("checked") {
            b.configuration?.background.backgroundColor = .tertiarySystemFill
          }
          b.contentHorizontalAlignment = .center
          b.accessibilityValue = option.flag("checked") ? "已选" : "未选"
          return b
        }
        let row = stack(buttons, card: false)
        row.distribution = .fillEqually
        return row
      }
      return stack((title.isEmpty ? [] : [label(title, .headline)]) + lines, vertical: true)
    case "select":
      let b = UIButton(type: .system)
      b.setTitle(r.options.first { $0.str("value") == value }?.str("title") ?? "选择", for: .normal)
      b.titleLabel?.font = .preferredFont(forTextStyle: .body)
      b.setImage(UIImage(systemName: "chevron.up.chevron.down"), for: .normal)
      b.semanticContentAttribute = .forceRightToLeft
      b.contentHorizontalAlignment = .right
      b.setContentHuggingPriority(.defaultLow, for: .horizontal)
      b.titleLabel?.lineBreakMode = .byTruncatingTail
      b.setContentCompressionResistancePriority(.defaultLow, for: .horizontal)
      b.showsMenuAsPrimaryAction = true
      b.isEnabled = !r.flag("disabled")
      b.menu = UIMenu(
        children: r.options.map { o in
          UIAction(
            title: o.str("title"), attributes: o.flag("disabled") ? [.disabled] : [],
            state: o.str("value") == value ? .on : .off
          ) { [weak self] _ in self?.send(id, "set", o.str("value")) }
        })
      return field(r, b)
    case "date", "time", "month": return dateField(r)
    case "file":
      let name = value.isEmpty ? title : value
      let b = button(
        name.isEmpty ? "选择文件" : name, icon: r.str("accept").contains("image") ? "photo" : "doc"
      ) { [weak self] in self?.pickFile(r) }
      if r.str("accept").contains("image") {
        var actions = [
          UIAction(title: "相册", image: UIImage(systemName: "photo")) { [weak self] _ in
            self?.pickFile(r)
          }
        ]
        if UIImagePickerController.isSourceTypeAvailable(.camera) {
          actions.insert(
            UIAction(title: "拍照", image: UIImage(systemName: "camera")) { [weak self] _ in
              self?.capture(id)
            }, at: 0)
        }
        actions.append(
          UIAction(title: "文件", image: UIImage(systemName: "folder")) { [weak self] _ in
            self?.fileID = id
            let picker = UIDocumentPickerViewController(
              forOpeningContentTypes: [.image], asCopy: true)
            picker.delegate = self
            self?.presenter?.present(picker, animated: true)
          })
        b.menu = UIMenu(children: actions)
        b.showsMenuAsPrimaryAction = true
      }
      return stack([b])
    case "button", "disclosure":
      let primary = r.flag("primary")
      let b = button(title, primary: primary, icon: r.str("icon")) { [weak self] in self?.send(id) }
      if !r.str("subtitle").isEmpty {
        b.configuration?.subtitle = r.str("subtitle")
        b.configuration?.titlePadding = 4
      }
      b.isEnabled = !r.flag("disabled")
      if !r.str("aria").isEmpty { b.accessibilityLabel = r.str("aria") }
      if r.flag("destructive") {
        b.configuration?.baseForegroundColor = .systemRed
        b.configuration?.imageColorTransformer = UIConfigurationColorTransformer { _ in .systemRed }
      }
      if !r.str("price").isEmpty {
        let amount = label(r.str("price"), .title3)
        amount.setContentHuggingPriority(.defaultHigh, for: .horizontal)
        return stack([amount, b], card: false)
      }
      if primary { return b }
      if r.flag("checked") && type == "button" {
        b.configuration?.baseForegroundColor = .systemBlue
        b.accessibilityTraits.insert(.selected)
      }
      var parts: [UIView] = [b]
      if !r.str("image").isEmpty { parts.insert(image(r.str("image"), large: false), at: 0) }
      if type == "disclosure" || r.flag("arrow") {
        let arrow = icon(
          type == "disclosure" && r.flag("checked") ? "chevron.down" : "chevron.right")
        arrow.tintColor = .tertiaryLabel
        parts.append(arrow)
        if type == "disclosure" { b.accessibilityValue = r.flag("checked") ? "已展开" : "已收起" }
      }
      let row = stack(parts)
      row.addGestureRecognizer(
        UITapGestureRecognizer(target: b, action: #selector(UIButton.enjoyTap)))
      return row
    default:
      limits[id] = r["limit"] as? Int
      if type == "number" { numbers.insert(id) }
      let t = UITextField()
      t.delegate = self
      t.accessibilityIdentifier = id
      t.text = value
      t.placeholder = r.str("hint")
      t.font = .preferredFont(forTextStyle: .body)
      t.adjustsFontForContentSizeCategory = true
      t.textAlignment = title.isEmpty ? .left : .right
      t.clearButtonMode = .whileEditing
      t.isEnabled = !r.flag("disabled") && !r.flag("readOnly")
      t.setContentCompressionResistancePriority(.defaultLow, for: .horizontal)
      t.keyboardType = type == "number" ? .decimalPad : type == "url" ? .URL : .default
      t.returnKeyType = .done
      t.inputAccessoryView = accessory()
      if type == "url" {
        t.autocapitalizationType = .none
        t.autocorrectionType = .no
      }
      t.addAction(
        UIAction { [weak self, weak t] _ in
          var text = t?.text ?? ""
          if type == "number" { text = text.replacingOccurrences(of: ",", with: ".") }
          self?.send(id, "edit", text)
        }, for: .editingChanged)
      t.addAction(UIAction { [weak self] _ in self?.send(id, "commit") }, for: .editingDidEnd)
      return field(r, t)
    }
  }
  private func dateField(_ r: DataRow) -> UIView {
    let type = r.str("type")
    let id = r.str("id")
    let format = DateFormatter()
    format.locale = Locale(identifier: "en_US_POSIX")
    format.dateFormat = type == "time" ? "HH:mm" : type == "month" ? "yyyy-MM" : "yyyy-MM-dd"
    let picker = UIDatePicker()
    picker.locale = Locale(identifier: "zh_CN")
    picker.datePickerMode = type == "time" ? .time : type == "month" ? .yearAndMonth : .date
    picker.preferredDatePickerStyle = type == "month" ? .wheels : .compact
    picker.minimumDate = format.date(from: r.str("min"))
    picker.maximumDate = format.date(from: r.str("max"))
    picker.date = format.date(from: r.str("value")) ?? Date()
    dates[id] = (picker, format)
    picker.isEnabled = !r.flag("disabled")
    let change = UIAction { [weak self, weak picker] _ in
      if let date = picker?.date { self?.send(id, "set", format.string(from: date)) }
    }
    picker.addAction(change, for: .valueChanged)
    if !r.flag("required") && r.str("value").isEmpty {
      let b = button("选择") { [weak self] in
        guard let self else { return }
        let page = UIViewController()
        page.title = r.str("title")
        page.view.backgroundColor = .systemBackground
        picker.preferredDatePickerStyle = .wheels
        picker.removeAction(identifiedBy: change.identifier, for: .valueChanged)
        picker.translatesAutoresizingMaskIntoConstraints = false
        page.view.addSubview(picker)
        NSLayoutConstraint.activate([
          picker.centerXAnchor.constraint(equalTo: page.view.centerXAnchor),
          picker.topAnchor.constraint(equalTo: page.view.safeAreaLayoutGuide.topAnchor),
        ])
        let nav = UINavigationController(rootViewController: page)
        nav.sheetPresentationController?.detents = [.custom { _ in 310 }]
        page.navigationItem.leftBarButtonItem = UIBarButtonItem(
          systemItem: .cancel,
          primaryAction: UIAction { [weak nav] _ in nav?.dismiss(animated: true) })
        page.navigationItem.rightBarButtonItem = UIBarButtonItem(
          systemItem: .done,
          primaryAction: UIAction { [weak self, weak nav] _ in
            let value = format.string(from: picker.date)
            nav?.dismiss(animated: true) { self?.send(id, "set", value) }
          })
        self.presenter?.present(nav, animated: true)
      }
      b.contentHorizontalAlignment = .trailing
      b.configuration?.baseForegroundColor = .systemBlue
      return field(r, b)
    }
    if !r.flag("required") {
      let clear = button("", icon: "xmark.circle.fill") { [weak self] in self?.send(id, "set", "") }
      clear.accessibilityLabel = "清除日期"
      clear.widthAnchor.constraint(equalToConstant: 44).isActive = true
      return field(r, stack([picker, clear], card: false))
    }
    return field(r, picker, vertical: type == "month")
  }

  func render(_ request: [String: Any]) {
    let rows = request["rows"] as? [DataRow] ?? []
    if panelID != request.str("panelID") {
      panelID = request.str("panelID")
      scroll.contentOffset = .zero
      lastError = ""
    }
    let ids = Set(rows.map { $0.str("id") })
    values.retain(ids)
    for id in views.keys.filter({ !ids.contains($0) }) {
      views.removeValue(forKey: id)?.removeFromSuperview()
      signatures[id] = nil

      dates[id] = nil
      limits[id] = nil
      numbers.remove(id)
    }
    var index = 0
    for (offset, r) in rows.enumerated() {
      let id = r.str("id")
      let type = r.str("type")
      var r = r
      let revision = request["revision"] as? Int ?? 0
      if type=="checkbox" {
        r["checked"]=values.resolve(id,remote:r.flag("checked") ? "1":"0",revision:revision)=="1"
      } else if r["value"] is String {
        r["value"]=values.resolve(id,remote:r.str("value"),revision:revision)
      }
      var signature = r
      let editable = ["text", "number", "url", "search", "memo", "tel", "email"].contains(type)
      if editable { signature["value"] = nil }
      if type == "segments" {
        signature["options"] = r.options.map {
          ["title": $0.str("title"), "value": $0.str("value")]
        }
      }
      if type == "checkbox" && !["dish", "pick", "liked"].contains(r.str("field")) {
        signature["checked"] = nil
      }
      // Preserve the live calendar or wheel during value changes. Only the
      // transition between an unset optional value and a date changes the row.
      if ["date", "month", "time"].contains(type) {
        signature["value"] = r.str("value").isEmpty
      }
      let layout = signature as NSDictionary
      if signatures[id] != layout {
        views[id]?.removeFromSuperview()
        let row = make(r)
        row.accessibilityIdentifier = "row-" + id
        views[id] = row
        signatures[id] = layout
      }
      if let (picker, format) = dates[id], format.string(from: picker.date) != r.str("value"),
        let updated = format.date(from: r.str("value"))
      {
        picker.setDate(updated, animated: false)
      }
      guard let row = views[id] else { continue }
      if let toggle = row.subviews.compactMap({ $0 as? UISwitch }).first,
        toggle.isOn != r.flag("checked")
      {
        toggle.setOn(r.flag("checked"), animated: true)
      }
      if let segments = row.subviews.compactMap({ $0 as? UISegmentedControl }).first {
        segments.selectedSegmentIndex =
          r.options.firstIndex { $0.flag("checked") } ?? UISegmentedControl.noSegment
      }
      let fixed = r.flag("footer")
      let stack = fixed ? footer : bodyStack
      let position = fixed ? 0 : index
      if !fixed { index += 1 }
      if row.superview !== stack || stack.arrangedSubviews.firstIndex(of: row) != position {
        stack.insertArrangedSubview(row, at: min(position, stack.arrangedSubviews.count))
      }
      let section = r.str("section")
      let above = !section.isEmpty && offset > 0 && rows[offset - 1].str("section") == section
      let below =
        !section.isEmpty && offset + 1 < rows.count && rows[offset + 1].str("section") == section
      if !fixed {
        bodyStack.setCustomSpacing(below ? 0 : 10, after: row)
        var corners: CACornerMask = []
        if !above { corners.formUnion([.layerMinXMinYCorner, .layerMaxXMinYCorner]) }
        if !below { corners.formUnion([.layerMinXMaxYCorner, .layerMaxXMaxYCorner]) }
        row.layer.maskedCorners = corners
        let separator = row.viewWithTag(992)
        if below && separator == nil {
          let line = UIView()
          line.tag = 992
          line.backgroundColor = .separator
          line.translatesAutoresizingMaskIntoConstraints = false
          row.addSubview(line)
          NSLayoutConstraint.activate([
            line.leadingAnchor.constraint(equalTo: row.leadingAnchor, constant: 16),
            line.trailingAnchor.constraint(equalTo: row.trailingAnchor, constant: -12),
            line.bottomAnchor.constraint(equalTo: row.bottomAnchor),
            line.heightAnchor.constraint(equalToConstant: 0.5),
          ])
        } else if !below {
          separator?.removeFromSuperview()
        }
      }
      if editable {
        if let t = row.subviews.compactMap({ $0 as? UITextField }).first, !t.isFirstResponder,
          t.text != r.str("value")
        {
          t.text = r.str("value")
        }
        if let t = row.subviews.compactMap({ $0 as? UITextView }).first, !t.isFirstResponder,
          t.text != r.str("value")
        {
          t.text = r.str("value")
          t.viewWithTag(991)?.isHidden = !t.text.isEmpty
        }
      }
    }
    if let failure = request["invalid"] as? DataRow {
      let key = failure.str("id") + failure.str("message")
      if key != lastError {
        lastError = key
        if let row = views[failure.str("id")] { reveal(row) }
        error(failure.str("message"))
      }
    } else {
      lastError = ""
    }
  }
  #if ENJOY_QA
    func test(_ request: [String: Any]) -> Any {
      func descendants(_ v: UIView) -> [UIView] { [v] + v.subviews.flatMap(descendants) }
      let all = descendants(self)
      let name = request.str("name")
      if request.str("op") == "list" {
        return all.compactMap { v -> String? in
          if let b = v as? UIButton {
            return "button " + (b.configuration?.title ?? b.currentTitle ?? "")
          }
          if v is UITextField || v is UITextView || v is UIDatePicker || v is UISegmentedControl {
            return String(describing: type(of: v)) + " " + (v.accessibilityLabel ?? "")
          }
          return nil
        }
      }
      if let t = all.compactMap({ $0 as? UITextField }).first(where: {
        $0.accessibilityLabel == name
      }) {
        t.text = request.str("value")
        t.sendActions(for: .editingChanged)
        return true
      }
      if let t = all.compactMap({ $0 as? UITextView }).first(where: {
        $0.accessibilityLabel == name
      }) {
        t.text = request.str("value")
        textViewDidChange(t)
        return true
      }
      if let toggle = all.compactMap({ $0 as? UISwitch }).first(where: {
        $0.accessibilityLabel == name
      }) {
        toggle.isOn.toggle()
        toggle.sendActions(for: .valueChanged)
        return true
      }
      if let (picker, format) = dates.values.first(where: { $0.0.accessibilityLabel == name }),
        let date = format.date(from: request.str("value"))
      {
        picker.date = date
        picker.sendActions(for: .valueChanged)
        return true
      }
      if let c = all.compactMap({ $0 as? UISegmentedControl }).first(where: {
        $0.accessibilityLabel == name
      }) {
        c.selectedSegmentIndex = request["index"] as? Int ?? 0
        c.sendActions(for: .valueChanged)
        return true
      }
      if let b = all.compactMap({ $0 as? UIButton }).first(where: {
        ($0.configuration?.title ?? $0.currentTitle) == name
      }) {
        b.sendActions(for: .primaryActionTriggered)
        return true
      }
      return false
    }
  #endif
  private func capture(_ id: String) {
    Task { [weak self] in
      guard let self else { return }
      guard await AVCaptureDevice.requestAccess(for: .video) else {
        return self.error("请在系统设置中允许访问相机。")
      }
      fileID = id
      let picker = UIImagePickerController()
      picker.sourceType = .camera
      picker.delegate = self
      presenter?.present(picker, animated: true)
    }
  }
  func imagePickerControllerDidCancel(_ picker: UIImagePickerController) {
    picker.dismiss(animated: true)
  }
  func imagePickerController(
    _ picker: UIImagePickerController,
    didFinishPickingMediaWithInfo info: [UIImagePickerController.InfoKey: Any]
  ) {
    let id = fileID
    picker.dismiss(animated: true) { [weak self] in
      guard let data = (info[.originalImage] as? UIImage)?.jpegData(compressionQuality: 0.88) else {
        self?.error("无法读取照片")
        return
      }
      self?.send(
        id, "file", ["name": "photo.jpg", "mime": "image/jpeg", "data": data.base64EncodedString()])
    }
  }
  private func pickFile(_ r: DataRow) {
    fileID = r.str("id")
    if r.str("accept").contains("image") {
      var config = PHPickerConfiguration(photoLibrary: .shared())
      config.filter = .images
      config.selectionLimit = 1
      let picker = PHPickerViewController(configuration: config)
      picker.delegate = self
      presenter?.present(picker, animated: true)
    } else {
      let picker = UIDocumentPickerViewController(forOpeningContentTypes: [.json], asCopy: true)
      picker.delegate = self
      presenter?.present(picker, animated: true)
    }
  }
  func documentPicker(_ controller: UIDocumentPickerViewController, didPickDocumentsAt urls: [URL])
  {
    guard let url = urls.first, let data = try? Data(contentsOf: url) else {
      return error("无法读取文件")
    }
    send(
      fileID, "file",
      [
        "name": url.lastPathComponent,
        "mime": UTType(filenameExtension: url.pathExtension)?.preferredMIMEType
          ?? "application/octet-stream", "data": data.base64EncodedString(),
      ])
  }
  func picker(_ picker: PHPickerViewController, didFinishPicking results: [PHPickerResult]) {
    picker.dismiss(animated: true)
    guard let provider = results.first?.itemProvider else { return }
    let id = fileID
    let type =
      provider.registeredTypeIdentifiers.compactMap { UTType($0) }.first { $0.conforms(to: .image) }
      ?? .image
    provider.loadDataRepresentation(forTypeIdentifier: type.identifier) { [weak self] bytes, _ in
      DispatchQueue.main.async {
        guard let bytes else {
          self?.error("无法读取照片")
          return
        }
        self?.send(
          id, "file",
          [
            "name": "photo." + (type.preferredFilenameExtension ?? "jpg"),
            "mime": type.preferredMIMEType ?? "image/jpeg", "data": bytes.base64EncodedString(),
          ])
      }
    }
  }
}
extension UIButton {
  @objc fileprivate func enjoyTap() { if isEnabled { sendActions(for: .primaryActionTriggered) } }
}
