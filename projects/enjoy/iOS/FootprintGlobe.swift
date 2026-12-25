// The journal owns the data. The SDK surface only receives a camera and
// ephemeral numbers identifying public geographic locations.
import Foundation
import GoogleMaps3D
import SwiftUI
import WebKit

private typealias GlobeCamera = GoogleMaps3D.Camera
private typealias GlobeMap = GoogleMaps3D.Map

// One reservation per new SDK surface. No camera, pins, journal or device ID
// is needed to count a load. Never replay a cached or redirected grant.
private enum GlobeAdmission {
  private static let endpoint = URL(string: "https://enjoy-food-atlas.maomuyi.chatgpt.site/atlas-admission")!

  private final class NoRedirect: NSObject, URLSessionTaskDelegate {
    func urlSession(_ session: URLSession, task: URLSessionTask,
                    willPerformHTTPRedirection response: HTTPURLResponse, newRequest request: URLRequest,
                    completionHandler: @escaping @Sendable (URLRequest?) -> Void) {
      completionHandler(nil)
    }
  }

  private static let session: URLSession = {
    let config = URLSessionConfiguration.ephemeral
    config.httpShouldSetCookies = false
    config.httpCookieStorage = nil
    config.urlCache = nil
    config.urlCredentialStorage = nil
    config.timeoutIntervalForResource = 10
    return URLSession(configuration: config, delegate: NoRedirect(), delegateQueue: nil)
  }()

  static func reserve() async -> Bool {
    var request = URLRequest(url: endpoint, cachePolicy: .reloadIgnoringLocalCacheData, timeoutInterval: 10)
    request.httpMethod = "POST"
    request.setValue("ios", forHTTPHeaderField: "X-Enjoy-Client")
    request.setValue("ENJOY", forHTTPHeaderField: "User-Agent")
    request.setValue("no-store", forHTTPHeaderField: "Cache-Control")
    do {
      let (_, response) = try await session.data(for: request)
      return response.url == endpoint && (response as? HTTPURLResponse)?.statusCode == 204
    } catch {
      return false
    }
  }
}

private struct FootprintPin: Identifiable, Equatable {
  let ordinal: Int
  var id: String { "\(session)/\(revision)/\(ordinal)" }
  let session: String
  let revision: Int
  let lat: Double
  let lng: Double
  let label: String
  let selected: Bool
  let venue: Bool

  init?(_ values: [String:Any], session: String, revision: Int) {
    guard let id = values["id"] as? Int, id >= 0,
          let lat = values["lat"] as? Double, abs(lat) <= 90,
          let lng = values["lng"] as? Double, abs(lng) <= 180,
          let label = values["label"] as? String else { return nil }
    self.ordinal = id
    self.session = session
    self.revision = revision
    self.lat = lat
    self.lng = lng
    self.label = String(label.prefix(48))
    self.selected = values["selected"] as? Bool == true
    self.venue = values["venue"] as? Bool == true
  }
}

@MainActor private final class GlobeScene: ObservableObject {
  @Published var camera: GlobeCamera
  @Published var pins = [FootprintPin]()
  @Published var flight = 0
  var destination: GlobeCamera
  var duration = 0.8
  var onPin: ((FootprintPin) -> Void)?
  var onCamera: ((GlobeCamera) -> Void)?
  private var tracking = false
  private var settle: Task<Void,Never>?

  init(_ initial: GlobeCamera) {
    camera = initial
    destination = initial
  }

  func move(_ next: GlobeCamera, seconds: Double) {
    pause()
    destination = next
    if UIAccessibility.isReduceMotionEnabled || seconds <= 0 {
      camera = next
    } else {
      duration = min(3.6, max(0.18, seconds))
      flight += 1
    }
  }

  func beginGesture() { tracking = true }

  func pause() {
    tracking = false
    settle?.cancel()
    settle = nil
  }

  // Do not turn the intermediate frames of a programmatic flight into album
  // filters. A real gesture re-arms the camera, including a mid-flight grab.
  func changed() {
    guard tracking else { return }
    settle?.cancel()
    settle = Task { [weak self] in
      do { try await Task.sleep(for: .milliseconds(165)) } catch { return }
      guard let self, self.tracking else { return }
      self.settle = nil
      self.onCamera?(self.camera)
    }
  }
}

private struct GoogleFootprintSurface: View {
  @ObservedObject var scene: GlobeScene
  // The SDK reads the destination installed in the previous view update.
  // Present the new camera and pins first, then trigger that exact flight.
  @State private var launch = 0

  var body: some View {
    // The satellite mode carries aerial imagery and terrain at all scales.
    // Where Google has a 3D surface it is streamed on top of that imagery.
    GlobeMap(camera: $scene.camera, mode: .satellite) {
      ForEach(scene.pins) { pin in
        GoogleMaps3D.Marker3D(
          position: .init(latitude: pin.lat, longitude: pin.lng, altitude: pin.venue ? 2 : 0),
          altitudeMode: pin.venue ? .relativeToMesh : .clampToGround,
          collisionBehavior: pin.selected ? .requiredAndHidesOptional :
            (!pin.venue && scene.pins.count <= 4 ? .required : .optionalAndHidesLowerPriority),
          drawsWhenOccluded: pin.selected, sizePreserved: true, zIndex: pin.selected ? 10 : 1,
          label: pin.label,
          style: .pin(.init(
            backgroundColor: pin.selected ? Color(red: 1,green: 0.94,blue: 0.77) : Color(red: 0.94,green: 0.71,blue: 0.35),
            borderColor: Color(red: 0.31,green: 0.19,blue: 0.07),
            scale: pin.selected ? 1.05 : 0.86,
            innerCircleColor: Color(red: 0.25,green: 0.15,blue: 0.07)
          ))
        )
        .onTap { scene.onPin?(pin) }
      }
    }
    .cameraRestrictions([.tilt(0...72), .altitude(18...38_000_000)])
    .flyCameraTo(scene.destination, duration: scene.duration, trigger: launch)
    .onChange(of: scene.flight) { _,next in launch = next }
    .onChange(of: scene.camera) { _,_ in scene.changed() }
    .ignoresSafeArea()
  }
}

// Observe the start of manipulation without claiming Apple's or Google's
// recognizers. The list and all surrounding controls stay in WebKit.
private final class GlobeTouchObserver: UIGestureRecognizer {
  var begin: (() -> Void)?
  override func touchesBegan(_ touches: Set<UITouch>, with event: UIEvent) {
    begin?()
    state = .failed
  }
}

@MainActor final class FootprintGlobe {
  // A separate, explicit opt-in. In particular, do not try the existing
  // standard iOS SDK key against a different, billable Google product.
  private static let key: String? = {
    guard let value = Bundle.main.object(forInfoDictionaryKey: "EnjoyMaps3DKey") as? String,
          value.hasPrefix("AIza"), value.count == 39 else { return nil }
    return value
  }()
  private static let configureSDK: Void = {
    if let key { GlobeMap.apiKey = key }
  }()

  static var enabled: Bool {
    #if DEBUG
    let args = ProcessInfo.processInfo.arguments
    if args.contains("--enjoy-demo") { return false }
    #if targetEnvironment(simulator)
    if !args.contains("--enjoy-live") { return false }
    #endif
    #endif
    return key != nil
  }

  private var host: UIHostingController<GoogleFootprintSurface>?
  private var scene: GlobeScene?
  private weak var web: WKWebView?
  private var session: String?
  private var revision = 0
  private var retire: Task<Void,Never>?
  private var admission: Task<Void,Never>?
  private var pendingFrame: [String:Any]?

  private func camera(_ values: [String:Any]) -> GlobeCamera? {
    guard let item = values["camera"] as? [String:Any],
          let lat = item["lat"] as? Double, abs(lat) <= 90,
          let lng = item["lng"] as? Double, abs(lng) <= 180,
          let range = item["range"] as? Double, (40...63_000_000).contains(range),
          let tilt = item["tilt"] as? Double, (0...72).contains(tilt),
          let heading = item["heading"] as? Double, heading.isFinite else { return nil }
    return GlobeCamera(center: .init(latitude: lat, longitude: lng),
                       heading: heading, tilt: tilt, range: range, altitudeMode: .absolute)
  }

  private func send(_ payload: [String:Any]) {
    guard let session, let web, web.url?.isFileURL == true else { return }
    web.callAsyncJavaScript("window.enjoyEarthEvent?.(session, payload)",
                            arguments: ["session": session, "payload": payload],
                            in: nil, in: .page) { _ in }
  }

  // The page may re-render or move during the round trip. Coalesce pending
  // shows, use only the latest scene, and never save a permit for later.
  private func requestSurface() {
    guard admission == nil else { return }
    admission = Task { [weak self] in
      guard !Task.isCancelled else { return }
      guard self?.session != nil else {
        self?.admission = nil
        return
      }
      let start = ContinuousClock.now
      let allowed = await GlobeAdmission.reserve()
      guard !Task.isCancelled, let self else { return }
      self.admission = nil
      guard self.session != nil, let state = self.scene, let frame = self.pendingFrame else { return }
      self.pendingFrame = nil
      guard allowed, ContinuousClock.now - start < .seconds(10),
            let web = self.web, web.url?.isFileURL == true,
            let container = web.superview as? ExploreCanvas else {
        self.send(["event":"failed"])
        self.session = nil
        self.scene = nil
        return
      }
      self.install(state, in: container)
      self.position(frame, in: container)
      self.send(["event":"mounted"])
    }
  }

  private func install(_ state: GlobeScene, in container: ExploreCanvas) {
    Self.configureSDK
    state.onPin = { [weak self] pin in
      guard let self, self.host?.view.isHidden == false,
            self.session == pin.session, self.revision == pin.revision else { return }
      self.scene?.pause()
      self.send(["event": "pin", "id": pin.ordinal, "revision": pin.revision])
    }
    state.onCamera = { [weak self] next in
      guard let self, self.host?.view.isHidden == false else { return }
      self.send(["event":"camera","lat":next.center.latitude,"lng":next.center.longitude,
                 "range":next.range,"tilt":next.tilt,"heading":next.heading,"revision":self.revision])
    }
    let view = UIHostingController(rootView: GoogleFootprintSurface(scene: state))
    view.safeAreaRegions = []
    view.view.accessibilityIdentifier = "journal.google.earth"
    view.view.backgroundColor = .black
    view.view.clipsToBounds = true
    view.view.layer.cornerRadius = 24
    view.view.layer.cornerCurve = .continuous
    view.view.layer.maskedCorners = [.layerMinXMinYCorner, .layerMaxXMinYCorner]
    let touch = GlobeTouchObserver(target: nil, action: nil)
    touch.cancelsTouchesInView = false
    touch.delaysTouchesBegan = false
    touch.begin = { [weak state] in state?.beginGesture() }
    view.view.addGestureRecognizer(touch)
    var responder: UIResponder? = container
    while responder != nil && !(responder is UIViewController) { responder = responder?.next }
    let parent = responder as? UIViewController
    parent?.addChild(view)
    container.insertSubview(view.view, aboveSubview: container.web)
    view.didMove(toParent: parent)
    host = view
  }

  private func position(_ values: [String:Any], in container: ExploreCanvas) {
    guard let surface = host?.view else { return }
    guard let x = values["x"] as? Double, let y = values["y"] as? Double,
          let width = values["w"] as? Double, let height = values["h"] as? Double,
          x.isFinite, y.isFinite, width > 0, height > 0,
          width <= container.bounds.width + 2, height <= container.bounds.height + 2,
          values["hidden"] as? Bool != true else {
      surface.isHidden = true
      return
    }
    let frame = CGRect(x:x,y:y,width:width,height:height)
    surface.frame = frame
    surface.isHidden = !container.bounds.intersects(frame)
  }

  func handle(_ values: [String:Any], web: WKWebView) {
    guard Self.enabled, let container = web.superview as? ExploreCanvas,
          let action = values["action"] as? String else { return }
    if action == "license" {
      let info = GlobeMap.openSourceLicenseInfo
      web.callAsyncJavaScript("alert(info)", arguments:["info":info], in:nil, in:.page) { _ in }
      return
    }
    guard let id = values["session"] as? String, !id.isEmpty, id.count <= 96 else { return }
    if action == "show" {
      guard let initial = camera(values), values["revision"] is Int else { return }
      retire?.cancel()
      retire = nil
      self.web = web
      session = id
      if host == nil { scene = GlobeScene(initial) }
      else { scene?.move(initial, seconds:0) }
    }
    guard id == session else { return }
    switch action {
    case "close":
      // Keep the existing map instance during a short drill-in and return.
      scene?.pause()
      host?.view.isHidden = true
      session = nil
      pendingFrame = nil
      if host == nil { scene = nil; return }
      retire?.cancel()
      retire = Task { [weak self] in
        do { try await Task.sleep(for:.seconds(35)) } catch { return }
        self?.close()
      }
    case "frame":
      if host == nil { pendingFrame = values }
      else { position(values, in: container) }
    case "show", "update":
      guard let version = values["revision"] as? Int,
            action == "show" || version >= revision else { return }
      revision = version
      if let rows = values["pins"] as? [[String:Any]], rows.count <= 80 {
        let pins = rows.compactMap { FootprintPin($0, session: id, revision: version) }
        if scene?.pins != pins { scene?.pins = pins }
      }
      if action == "show" {
        if host == nil {
          pendingFrame = values
          requestSurface()
          return
        }
        position(values, in: container)
        send(["event":"mounted"])
      } else if let next = camera(values) {
        scene?.move(next, seconds: host == nil ? 0 : (values["seconds"] as? Double ?? 0))
      }
    default: break
    }
  }

  func close() {
    admission?.cancel()
    admission = nil
    pendingFrame = nil
    retire?.cancel()
    retire = nil
    scene?.pause()
    host?.willMove(toParent:nil)
    host?.view.removeFromSuperview()
    host?.removeFromParent()
    session = nil
    scene = nil
    host = nil
    web = nil
  }
}
