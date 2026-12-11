import GoogleMaps
import WebKit

// The home map sits behind the web content. Keep touches on the sheet and
// floating controls in WebKit, and hand the exposed band to Google Maps.
@MainActor final class ExploreCanvas: UIView {
  let web = WKWebView()
  weak var baseMap: GMSMapView?
  var exposedMap = CGRect.zero

  init() {
    super.init(frame: .zero)
    backgroundColor = UIColor(white: 0.06, alpha: 1)
    web.frame = bounds
    web.autoresizingMask = [.flexibleWidth, .flexibleHeight]
    addSubview(web)
  }

  required init?(coder: NSCoder) { fatalError("Use init()") }

  override func hitTest(_ point: CGPoint, with event: UIEvent?) -> UIView? {
    if let baseMap, exposedMap.contains(point), baseMap.isUserInteractionEnabled, !baseMap.isHidden,
       let hit = baseMap.hitTest(baseMap.convert(point, from: self), with: event) {
      return hit
    }
    return super.hitTest(point, with: event)
  }
}

// Only the standard native map. No map ID, Street View, Places or Routes calls.
@MainActor final class EnjoyGoogleMap: NSObject, @MainActor GMSMapViewDelegate {
  static let configured: Bool = {
    guard let key = Bundle.main.object(forInfoDictionaryKey: "GMSApiKey") as? String,
          key.hasPrefix("AIza"), key.count == 39 else { return false }
    return GMSServices.provideAPIKey(key)
  }()
  private weak var web: WKWebView?
  private var map: GMSMapView?
  private weak var canvas: ExploreCanvas?
  private var markers: [String: GMSMarker] = [:]
  private var session = ""
  private var moved = false
  private var focus = ""
  private var laidOutZoom: Float?
  private var timeout: Task<Void, Never>?

  var locate: ((@escaping (CLLocationCoordinate2D?, String?) -> Void) -> Void)?
  private var locationRequest: UUID?
  private lazy var locationButton: UIButton = {
    var style = UIButton.Configuration.filled()
    style.baseBackgroundColor = UIColor(white: 0.115, alpha: 0.98)
    style.baseForegroundColor = .white
    style.cornerStyle = .capsule
    style.image = UIImage(systemName: "scope", withConfiguration:
      UIImage.SymbolConfiguration(pointSize: 21, weight: .medium))
    let button = UIButton(configuration: style)
    button.accessibilityIdentifier = "map.recenter"
    button.layer.shadowOpacity = 0.36
    button.layer.shadowRadius = 5
    button.layer.shadowOffset = CGSize(width: 0, height: 2)
    button.addTarget(self, action: #selector(returnToLocation), for: .touchUpInside)
    return button
  }()

  private func endRequest() {
    locationRequest = nil
    locationButton.configuration?.showsActivityIndicator = false
  }

  @objc private func returnToLocation() {
    guard let map, let locate, locationRequest == nil else { return }
    let token = UUID()
    locationRequest = token
    locationButton.configuration?.showsActivityIndicator = true
    locate { [weak self, weak map] point, error in
      guard let self, self.locationRequest == token else { return }
      self.endRequest()
      guard let map, self.map === map, map.isUserInteractionEnabled, !self.locationButton.isHidden else { return }
      guard let point else {
        self.send(["event":"locationError", "denied":error == "denied"])
        return
      }
      map.isMyLocationEnabled = true
      self.moved = false
      self.locationButton.configuration?.baseForegroundColor = UIColor(red: 1, green: 0.67, blue: 0.44, alpha: 1)
      let camera = GMSCameraPosition.camera(withTarget: point, zoom: max(map.camera.zoom, 15))
      if UIAccessibility.isReduceMotionEnabled { map.camera = camera }
      else { map.animate(to: camera) }
      self.send(["event":"located", "lat":point.latitude, "lng":point.longitude, "zoom":camera.zoom])
    }
  }

  func close() {
    endRequest()
    locationButton.removeFromSuperview()
    locationButton.configuration?.baseForegroundColor = .white
    map?.isMyLocationEnabled = false
    timeout?.cancel()
    canvas?.baseMap = nil
    canvas = nil
    map?.delegate = nil
    map?.removeFromSuperview()
    map = nil
    markers.removeAll()
    session = ""
    moved = false
    focus = ""
  }

  func handle(_ message: [String: Any], web: WKWebView) {
    guard Self.configured, let action = message["action"] as? String else { return }
    if action == "close" { close(); return }
    if action == "license" {
      let text = GMSServices.openSourceLicenseInfo()
      web.callAsyncJavaScript("alert(text)", arguments: ["text": text], in: nil, in: .page) { _ in }
      return
    }
    guard let id = message["session"] as? String else { return }
    if action == "sheet", id == session {
      layoutSheet(message)
      return
    }
    if action == "focus", id == session {
      select(message["id"] as? String ?? "", recenter: true)
      return
    }
    guard action == "show", let x = message["x"] as? Double, let y = message["y"] as? Double,
          let w = message["w"] as? Double, let h = message["h"] as? Double,
          w > 0, h > 0, let pins = message["pins"] as? [[String: Any]] else { return }
    if id != session { close() }
    self.web = web
    session = id
    let frame = CGRect(x: x, y: y, width: w, height: h)
    let fresh = map == nil
    if fresh {
      let options = GMSMapViewOptions()
      options.frame = frame
      options.backgroundColor = .secondarySystemBackground
      options.camera = GMSCameraPosition.camera(withLatitude: message["lat"] as? Double ?? 1.298,
        longitude: message["lng"] as? Double ?? 103.868, zoom: (message["zoom"] as? NSNumber)?.floatValue ?? 12)
      let view = GMSMapView(options: options)
      view.overrideUserInterfaceStyle = .dark
      view.settings.rotateGestures = false
      view.settings.tiltGestures = false
      view.layer.cornerRadius = 18
      view.clipsToBounds = true
      view.delegate = self
      if message["sheetTop"] != nil, let host = web.superview as? ExploreCanvas {
        canvas = host
        host.baseMap = view
        host.insertSubview(view, belowSubview: web)
        view.layer.cornerRadius = 0
        view.paddingAdjustmentBehavior = .never
      } else {
        web.scrollView.addSubview(view)
      }
      view.addSubview(locationButton)
      map = view
      timeout = Task { [weak self] in
        try? await Task.sleep(for: .seconds(12))
        guard !Task.isCancelled, let self, self.session == id else { return }
        self.send(["event": "failed"])
        self.close()
      }
    }
    guard let map else { return }
    map.frame = frame
    let obscured = message["hidden"] as? Bool ?? false
    map.isHidden = canvas == nil && obscured
    map.isUserInteractionEnabled = !obscured
    locationButton.accessibilityLabel = message["locationLabel"] as? String ?? "My location"
    if obscured { endRequest() }
    layoutSheet(message)
    laidOutZoom = nil
    map.clear()
    markers.removeAll()
    for pin in pins {
      guard let key = pin["id"] as? String, let lat = pin["lat"] as? Double,
            let lng = pin["lng"] as? Double, let label = pin["label"] as? String else { continue }
      let marker = GMSMarker(position: CLLocationCoordinate2D(latitude: lat, longitude: lng))
      marker.userData = key
      marker.title = pin["name"] as? String
      marker.snippet = label
      marker.groundAnchor = CGPoint(x: 0.5, y: 0.5)
      marker.map = map
      markers[key] = marker
    }
    select(message["id"] as? String ?? "", recenter: false)
    placeLabels(map)
    if fresh, message["zoom"] == nil, !markers.isEmpty {
      let bounds = markers.values.reduce(GMSCoordinateBounds()) { $0.includingCoordinate($1.position) }
      if markers.count > 1 { map.moveCamera(.fit(bounds, withPadding: 42)) }
      else if let marker = markers.values.first { map.moveCamera(.setTarget(marker.position, zoom: 15)) }
    }
  }

  private func layoutSheet(_ message: [String: Any]) {
    guard let map else { return }
    let height = map.bounds.height
    let top = message["controlsBottom"] as? CGFloat ?? 0
    let bottom = min(height, message["sheetTop"] as? CGFloat ?? height)
    let space = max(0, bottom - top)
    locationButton.isHidden = space < 92 || !map.isUserInteractionEnabled
    locationButton.frame = CGRect(x: map.bounds.width - 62, y: bottom - 62, width: 48, height: 48)
    map.bringSubviewToFront(locationButton)
    guard let canvas else { return }
    canvas.exposedMap = CGRect(x: 0, y: top, width: map.bounds.width, height: space)
    map.accessibilityElementsHidden = space < 44 || !map.isUserInteractionEnabled
    // Keep attribution above the sheet. Avoid a degenerate projection when the
    // sheet fully covers the map or the keyboard shrinks a landscape viewport.
    let padding = UIEdgeInsets(top: min(top, max(0, bottom - 96)), left: 0,
                               bottom: max(0, height - max(96, bottom) + 4), right: 0)
    if map.padding != padding { map.padding = padding }
  }

  // Keep each coordinate inside its own label. At city zoom, neighbouring
  // venues can share a few pixels, so try other corners before overlapping.
  private func placeLabels(_ view: GMSMapView) {
    guard laidOutZoom != view.camera.zoom else { return }
    laidOutZoom = view.camera.zoom
    let projection = view.projection
    let anchors = [CGPoint(x: 0.5, y: 0.5), CGPoint(x: 1, y: 1), CGPoint(x: 0, y: 1),
                   CGPoint(x: 1, y: 0), CGPoint.zero, CGPoint(x: 0.5, y: 1), CGPoint(x: 0.5, y: 0)]
    let ordered = markers.values.sorted { $0.position.longitude < $1.position.longitude }
    var occupied: [CGRect] = []
    for marker in ordered {
      guard let size = marker.icon?.size else { continue }
      let point = projection.point(for: marker.position)
      var best = CGFloat.infinity
      var chosen = CGRect.zero
      for anchor in anchors {
        let rect = CGRect(x: point.x - size.width * anchor.x, y: point.y - size.height * anchor.y,
                          width: size.width, height: size.height)
        let overlap = occupied.reduce(CGFloat.zero) { total, other in
          let hit = other.intersection(rect)
          return total + (hit.isNull ? 0 : hit.width * hit.height)
        }
        if overlap < best {
          best = overlap
          chosen = rect
          marker.groundAnchor = anchor
        }
        if overlap == 0 { break }
      }
      occupied.append(chosen.insetBy(dx: -3, dy: -3))
    }
  }

  private func select(_ key: String, recenter: Bool) {
    let old = focus
    focus = key
    for (id, marker) in markers where marker.icon == nil || id == old || id == key {
      let active = id == key
      let label = UILabel()
      label.text = marker.snippet
      label.font = .systemFont(ofSize: 14, weight: .semibold)
      label.textAlignment = .center
      label.textColor = active ? .black : .white
      label.backgroundColor = active ? UIColor(red: 1, green: 0.67, blue: 0.44, alpha: 1) : .darkGray
      label.frame.size = CGSize(width: max(46, label.intrinsicContentSize.width + 20), height: 34)
      label.layer.cornerRadius = 17
      label.layer.masksToBounds = true
      marker.icon = UIGraphicsImageRenderer(size: label.bounds.size).image { label.layer.render(in: $0.cgContext) }
      marker.zIndex = active ? 2 : 1
    }
    if recenter, old != key, let marker = markers[key], let map,
       !map.projection.contains(marker.position) {
      endRequest()
      locationButton.configuration?.baseForegroundColor = .white
      map.animate(toLocation: marker.position)
    }
  }

  private func send(_ payload: [String: Any]) {
    web?.callAsyncJavaScript("window.receiveMapEvent(token, value)",
      arguments: ["token": session, "value": payload], in: nil, in: .page) { _ in }
  }
  func mapViewDidFinishTileRendering(_ mapView: GMSMapView) { timeout?.cancel() }
  func mapView(_ mapView: GMSMapView, didTap marker: GMSMarker) -> Bool {
    guard let key = marker.userData as? String else { return false }
    send(["event": "pin", "id": key])
    return true
  }
  func mapView(_ mapView: GMSMapView, willMove gesture: Bool) {
    if gesture {
      endRequest()
      locationButton.configuration?.baseForegroundColor = .white
      moved = true
    }
  }
  func mapView(_ mapView: GMSMapView, idleAt position: GMSCameraPosition) {
    placeLabels(mapView)
    let region = mapView.projection.visibleRegion()
    send(["event": "camera", "lat": position.target.latitude, "lng": position.target.longitude,
          "zoom": position.zoom, "north": region.farLeft.latitude, "south": region.nearLeft.latitude,
          "west": region.nearLeft.longitude, "east": region.nearRight.longitude, "moved": moved])
    moved = false
  }
}
