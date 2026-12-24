import GoogleMaps
import MapKit
import ImageIO
import WebKit

// The home map sits behind the web content. Keep touches on the sheet and
// floating controls in WebKit, and hand the exposed band to the active map.
@MainActor final class ExploreCanvas: UIView {
  let web = WKWebView()
  weak var baseMap: UIView?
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
  private static let pinColor = UIColor(red: 36 / 255, green: 71 / 255, blue: 208 / 255, alpha: 1)
  static let configured: Bool = {
    guard let key = Bundle.main.object(forInfoDictionaryKey: "GMSApiKey") as? String,
          key.hasPrefix("AIza"), key.count == 39 else { return false }
    return GMSServices.provideAPIKey(key)
  }()
  private lazy var apple = NativeVenueMap()
  private weak var web: WKWebView?
  private var map: GMSMapView?
  private weak var canvas: ExploreCanvas?
  private var photos: [String: UIImage] = [:]
  private let pinImages = NSCache<NSString, UIImage>()

  // Pins share the same small thumbnail across branches. Avoid decoding a
  // full-size menu photograph for each marker when the map is redrawn.
  private func pinImage(_ asset: String) -> UIImage? {
    guard asset.range(of: #"\A(?:sg-[a-z-]+|V2/images/[a-z0-9-]{1,64})\.jpg\z"#,
                      options: .regularExpression) != nil else { return nil }
    if let cached = pinImages.object(forKey: asset as NSString) { return cached }
    guard let url = Bundle.main.resourceURL?.appendingPathComponent(asset),
          let source = CGImageSourceCreateWithURL(url as CFURL, nil) else { return nil }
    let options: [CFString: Any] = [kCGImageSourceCreateThumbnailFromImageAlways: true,
                                   kCGImageSourceCreateThumbnailWithTransform: true,
                                   kCGImageSourceThumbnailMaxPixelSize: 224]
    guard let cgImage = CGImageSourceCreateThumbnailAtIndex(source, 0, options as CFDictionary) else { return nil }
    let image = UIImage(cgImage: cgImage)
    pinImages.setObject(image, forKey: asset as NSString)
    return image
  }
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
      self.locationButton.configuration?.baseForegroundColor = .white
      let camera = GMSCameraPosition.camera(withTarget: point, zoom: max(map.camera.zoom, 15))
      if UIAccessibility.isReduceMotionEnabled { map.camera = camera }
      else { map.animate(to: camera) }
      self.send(["event":"located", "lat":point.latitude, "lng":point.longitude, "zoom":camera.zoom])
    }
  }

  func close() {
    if !Self.configured { apple.close(); return }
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
    photos.removeAll()
    markers.removeAll()
    session = ""
    moved = false
    focus = ""
  }

  func handle(_ message: [String: Any], web: WKWebView) {
    if !Self.configured {
      apple.locate = locate
      apple.handle(message, web: web)
      return
    }
    guard let action = message["action"] as? String else { return }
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
    // Keep one SDK view and its current camera when switching base layers.
    // Hybrid retains street labels above satellite imagery.
    let type: GMSMapViewType = message["satellite"] as? Bool == true ? .hybrid : .normal
    if map.mapType != type { map.mapType = type }
    let obscured = message["hidden"] as? Bool ?? false
    map.isHidden = canvas == nil && obscured
    map.isUserInteractionEnabled = !obscured
    locationButton.accessibilityLabel = message["locationLabel"] as? String ?? "My location"
    if obscured { endRequest() }
    layoutSheet(message)
    laidOutZoom = nil
    map.clear()
    photos.removeAll()
    markers.removeAll()
    for pin in pins {
      guard let key = pin["id"] as? String, let lat = pin["lat"] as? Double,
            let lng = pin["lng"] as? Double, let label = pin["label"] as? String else { continue }
      let marker = GMSMarker(position: CLLocationCoordinate2D(latitude: lat, longitude: lng))
      if let asset = pin["photo"] as? String {
        photos[key] = pinImage(asset)
      }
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
    // The journal map can be offset by either side of the navigation rail.
    let exposed = CGRect(x: 0, y: top, width: map.bounds.width, height: space)
    canvas.exposedMap = map.convert(exposed, to: canvas)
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

  private func photoPin(_ image: UIImage, marker: GMSMarker, active: Bool) -> UIImage {
    let accent = Self.pinColor
    let frame = CGRect(x: 25, y: 7, width: 50, height: 50)
    return UIGraphicsImageRenderer(size: CGSize(width: 100, height: 78)).image { context in
      (active ? accent : UIColor.white).setFill()
      UIBezierPath(roundedRect: frame, cornerRadius: 15).fill()
      context.cgContext.saveGState()
      UIBezierPath(roundedRect: frame.insetBy(dx: 3, dy: 3), cornerRadius: 12).addClip()
      let scale = 44 / min(image.size.width, image.size.height)
      let size = CGSize(width: image.size.width * scale, height: image.size.height * scale)
      image.draw(in: CGRect(x: frame.midX - size.width / 2, y: frame.midY - size.height / 2,
                            width: size.width, height: size.height))
      context.cgContext.restoreGState()
      let caption = UILabel(frame: CGRect(x: 0, y: 57, width: 100, height: 21))
      caption.text = marker.title
      caption.textColor = .white
      caption.shadowColor = .black
      caption.shadowOffset = CGSize(width: 0, height: 1)
      caption.font = .systemFont(ofSize: 12, weight: .bold)
      caption.textAlignment = .center
      caption.drawText(in: caption.frame)
      if let label = marker.snippet, label.hasPrefix("★ "), let count = Int(label.dropFirst(2)), count > 1 {
        let badge = CGRect(x: 60, y: 0, width: 26, height: 20)
        accent.setFill()
        UIBezierPath(roundedRect: badge, cornerRadius: 10).fill()
        caption.shadowColor = nil
        caption.textColor = .white
        caption.text = count > 99 ? "99+" : String(count)
        caption.drawText(in: badge)
      }
    }
  }

  private func select(_ key: String, recenter: Bool) {
    let old = focus
    focus = key
    for (id, marker) in markers where marker.icon == nil || id == old || id == key {
      let active = id == key
      marker.zIndex = active ? 2 : 1
      if let image = photos[id] {
        marker.icon = photoPin(image, marker: marker, active: active)
        continue
      }
      let label = UILabel()
      label.text = marker.snippet
      label.font = .systemFont(ofSize: 14, weight: .semibold)
      label.textAlignment = .center
      label.textColor = .white
      label.backgroundColor = active ? Self.pinColor : .darkGray
      label.frame.size = CGSize(width: max(46, label.intrinsicContentSize.width + 20), height: 34)
      label.layer.cornerRadius = 17
      label.layer.masksToBounds = true
      marker.icon = UIGraphicsImageRenderer(size: label.bounds.size).image { label.layer.render(in: $0.cgContext) }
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

// Without a configured Google SDK, the same sheet uses MapKit. Only the
// supplied public outlet coordinates are plotted. No place search or billing
// key is necessary for panning, selecting or re-centering the map.
@MainActor private final class NativeVenueMap: NSObject, @MainActor MKMapViewDelegate {
  private final class Outlet: MKPointAnnotation {
    let key: String
    init(key: String) { self.key = key; super.init() }
  }
  private weak var web: WKWebView?
  private weak var canvas: ExploreCanvas?
  private var map: MKMapView?
  private var token = ""
  private var focus = ""
  private var moved = false
  private var fullFrame = CGRect.zero
  private var exposed = CGRect.zero
  private var target: (center: CLLocationCoordinate2D, zoom: Double)?
  private var refit: Task<Void,Never>?
  private var points: [String:Outlet] = [:]
  private var requestID: UUID?
  var locate: ((@escaping (CLLocationCoordinate2D?, String?) -> Void) -> Void)?
  private lazy var locateButton: UIButton = {
    var style = UIButton.Configuration.filled()
    style.image = UIImage(systemName: "scope")
    style.baseBackgroundColor = .secondarySystemBackground
    style.baseForegroundColor = .label
    style.cornerStyle = .capsule
    let button = UIButton(configuration: style)
    button.accessibilityIdentifier = "map.recenter"
    button.addTarget(self, action: #selector(recenter), for: .touchUpInside)
    return button
  }()
  func close() {
    requestID = nil
    locateButton.configuration?.showsActivityIndicator = false
    locateButton.removeFromSuperview()
    canvas?.baseMap = nil
    map?.delegate = nil
    map?.showsUserLocation = false
    map?.removeFromSuperview()
    map = nil
    canvas = nil
    points.removeAll()
    refit?.cancel()
    target = nil
    web = nil
    token = ""
    focus = ""
    moved = false
  }
  private func emit(_ data: [String:Any]) {
    web?.callAsyncJavaScript("window.receiveMapEvent(token, value)",
      arguments: ["token":token,"value":data], in:nil, in:.page) { _ in }
  }
  @objc private func recenter() {
    guard let locate,requestID == nil else { return }
    let request = UUID()
    requestID = request
    locateButton.configuration?.showsActivityIndicator = true
    locate { [weak self] point,error in
      guard let self,requestID == request,let map else { return }
      requestID = nil
      locateButton.configuration?.showsActivityIndicator = false
      guard !locateButton.isHidden,map.isUserInteractionEnabled else { return }
      guard let point else { emit(["event":"locationError","denied":error == "denied"]); return }
      map.showsUserLocation = true
      frame(point, zoom:15, animated:!UIAccessibility.isReduceMotionEnabled)
      emit(["event":"located","lat":point.latitude,"lng":point.longitude,"zoom":15])
    }
  }
  func handle(_ message: [String:Any], web: WKWebView) {
    guard let action = message["action"] as? String else { return }
    if action == "close" { close(); return }
    guard let key = message["session"] as? String else { return }
    if action == "sheet",key == token { layout(message); return }
    if action == "focus",key == token,let value = message["id"] as? String {
      select(value, move:true)
      return
    }
    guard action == "show",let x = message["x"] as? CGFloat,let y = message["y"] as? CGFloat,
          let w = message["w"] as? CGFloat,let h = message["h"] as? CGFloat,w > 0,h > 0,
          let pins = message["pins"] as? [[String:Any]] else { return }
    if key != token { close() }
    self.web = web
    token = key
    let frame = CGRect(x:x,y:y,width:w,height:h)
    let fresh = map == nil
    if fresh {
      let view = MKMapView(frame:frame)
      view.delegate = self
      view.isRotateEnabled = false
      view.isPitchEnabled = false
      view.accessibilityIdentifier = "enjoy.outlets"
      view.insetsLayoutMarginsFromSafeArea = false
      view.layoutMargins = .zero
      view.pointOfInterestFilter = .excludingAll
      if message["sheetTop"] != nil,let host = web.superview as? ExploreCanvas {
        canvas = host
        host.baseMap = view
        host.insertSubview(view, belowSubview:web)
      } else { web.scrollView.addSubview(view) }
      view.addSubview(locateButton)
      map = view
    }
    guard let map else { return }
    fullFrame = frame
    let type: MKMapType = message["satellite"] as? Bool == true ? .hybrid : .standard
    if map.mapType != type { map.mapType = type }
    let hidden = message["hidden"] as? Bool ?? false
    map.isHidden = canvas == nil && hidden
    map.isUserInteractionEnabled = !hidden
    locateButton.accessibilityLabel = message["locationLabel"] as? String ?? "My location"
    layout(message)
    let active = Set(pins.compactMap { $0["id"] as? String })
    for id in Array(points.keys) where !active.contains(id) {
      if let old = points.removeValue(forKey:id) { map.removeAnnotation(old) }
    }
    for pin in pins {
      guard let id = pin["id"] as? String,let lat = pin["lat"] as? Double,let lng = pin["lng"] as? Double else { continue }
      let coord = CLLocationCoordinate2D(latitude:lat,longitude:lng)
      guard CLLocationCoordinate2DIsValid(coord) else { continue }
      let item = points[id] ?? Outlet(key:id)
      if item.coordinate.latitude != lat || item.coordinate.longitude != lng { item.coordinate = coord }
      if item.title != pin["name"] as? String { item.title = pin["name"] as? String }
      if item.subtitle != pin["label"] as? String { item.subtitle = pin["label"] as? String }
      if points[id] == nil { points[id] = item;map.addAnnotation(item) }
    }
    if fresh {
      if let lat=message["lat"] as? Double,let lng=message["lng"] as? Double {
        let point=CLLocationCoordinate2D(latitude:lat,longitude:lng)
        if CLLocationCoordinate2DIsValid(point) {
          let zoom=min(20,max(1,message["zoom"] as? Double ?? 12))
          self.frame(point, zoom:zoom, animated:false)
        }
      } else if !points.isEmpty {
        map.showAnnotations(Array(points.values),animated:false)
      }
    }
    select(message["id"] as? String ?? "",move:false)
  }
  // A region fitted to the whole device can put every pin behind the sheet.
  // Fit only the unobstructed area. MapKit's layout margins reserve the rest.
  private func frame(_ coordinate: CLLocationCoordinate2D, zoom: Double, animated: Bool) {
    guard let map else { return }
    target=(coordinate,zoom)
    // MapKit fits an edge-padded rect to the safe area. A short strip can
    // leave it with zero height. Use the whole surface, offset the centre
    // to the visible band, and keep the sheet out of the map projection.
    let scale=MKMapRect.world.width/256/pow(2,min(20,max(1,zoom)))
    let point=MKMapPoint(coordinate)
    let rect=MKMapRect(x:point.x-exposed.midX*scale,y:point.y-exposed.midY*scale,
                       width:map.bounds.width*scale,height:map.bounds.height*scale)
    map.setVisibleMapRect(rect,edgePadding:.zero,animated:animated)
  }
  private func layout(_ data:[String:Any]) {
    guard let map else { return }
    let height=fullFrame.height
    let top=max(0,data["controlsBottom"] as? CGFloat ?? 0)
    let bottom=min(height,data["sheetTop"] as? CGFloat ?? height)
    let space=max(0,bottom-top)
    let previous=exposed
    var visibleFrame=fullFrame
    if canvas != nil { visibleFrame.size.height=min(height,max(145,bottom)) }
    if map.frame != visibleFrame { map.frame=visibleFrame }
    exposed=CGRect(x:0,y:top,width:map.bounds.width,height:space)
    locateButton.isHidden=space<92 || !map.isUserInteractionEnabled
    locateButton.frame=CGRect(x:map.bounds.width-62,y:bottom-62,width:48,height:48)
    map.bringSubviewToFront(locateButton)
    if let canvas {
      canvas.exposedMap=map.convert(exposed,to:canvas)
      map.accessibilityElementsHidden = space<44 || !map.isUserInteractionEnabled
      if previous != exposed {
        refit?.cancel()
        if target != nil && space>=64 {
          // Wait for the sheet to settle before centring, never fight a pan.
          refit=Task { [weak self] in
            try? await Task.sleep(for:.milliseconds(120))
            guard !Task.isCancelled,let self,let target=self.target,!self.moved else { return }
            self.frame(target.center,zoom:target.zoom,animated:false)
          }
        }
      }
    }
  }
  private func select(_ id:String, move:Bool) {
    let prior=focus
    focus=id
    guard let map else { return }
    for key in [prior,id] {
      guard let pin=points[key],let mark=map.view(for:pin) as? MKMarkerAnnotationView else { continue }
      mark.markerTintColor = key == id ? .systemOrange : .systemIndigo
      mark.displayPriority = key == id ? .required : .defaultHigh
    }
    if move,let item=points[id] {
      let z=log2(Double(map.bounds.width)/256*MKMapRect.world.width/max(1,map.visibleMapRect.width))
      frame(item.coordinate,zoom:z,animated:!UIAccessibility.isReduceMotionEnabled)
    }
  }
  func mapView(_ mapView: MKMapView, viewFor annotation: MKAnnotation) -> MKAnnotationView? {
    guard let pin=annotation as? Outlet else { return nil }
    let view=mapView.dequeueReusableAnnotationView(withIdentifier:"branch") as? MKMarkerAnnotationView ??
      MKMarkerAnnotationView(annotation:pin,reuseIdentifier:"branch")
    view.annotation=pin
    view.glyphImage=UIImage(systemName:"fork.knife")
    view.markerTintColor = focus == pin.key ? .systemOrange : .systemIndigo
    view.displayPriority = focus == pin.key ? .required : .defaultHigh
    return view
  }
  func mapView(_ mapView: MKMapView, didSelect view: MKAnnotationView) {
    guard let pin=view.annotation as? Outlet else { return }
    select(pin.key,move:false)
    emit(["event":"pin","id":pin.key])
    mapView.deselectAnnotation(pin,animated:false)
  }
  func mapView(_ mapView: MKMapView, regionWillChangeAnimated animated: Bool) {
    moved=mapView.subviews.contains { $0.gestureRecognizers?.contains {
      $0.state == .began || $0.state == .changed
    } == true }
  }
  func mapView(_ view: MKMapView,regionDidChangeAnimated animated: Bool) {
    guard view === map else {return}
    guard exposed.height>20 else { return }
    let r=view.convert(exposed,toRegionFrom:view),c=r.center,lat=r.span.latitudeDelta/2,lng=r.span.longitudeDelta/2
    let z=log2(Double(exposed.width)/256.0*360.0/max(0.000001,r.span.longitudeDelta))
    if moved { target=(c,z);refit?.cancel() }
    emit(["event":"camera","lat":c.latitude,"lng":c.longitude,"zoom":z,
          "north":c.latitude+lat,"south":c.latitude-lat,"west":c.longitude-lng,"east":c.longitude+lng,"moved":moved])
    moved=false
  }
}

