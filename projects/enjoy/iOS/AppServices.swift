import UIKit
import CloudKit
import Photos
import ImageIO
import LinkPresentation

private final class ShareCardImage: NSObject, UIActivityItemSource {
  let image: UIImage
  let title: String
  init(_ image: UIImage, title: String) { self.image = image; self.title = title }
  func activityViewControllerPlaceholderItem(_ controller: UIActivityViewController) -> Any { image }
  func activityViewController(_ controller: UIActivityViewController,
                              itemForActivityType type: UIActivity.ActivityType?) -> Any? { image }
  func activityViewControllerLinkMetadata(_ controller: UIActivityViewController) -> LPLinkMetadata? {
    let preview = LPLinkMetadata()
    preview.title = title
    preview.imageProvider = NSItemProvider(object: image)
    preview.iconProvider = preview.imageProvider
    return preview
  }
}

@MainActor enum ShareCardRequest: String {
  case invitationCover, shareInvitation, saveInvitation, shareAward, saveAward, shareFootprint, saveFootprint

  func present(photo: String?, title: String?, from host: UIViewController,
               reply: @escaping (Any?, String?) -> Void) {
    let prefix = "data:image/jpeg;base64,"
    let height: Int
    let card: String
    switch self {
    case .invitationCover:
      // WKWebView can't export canvases drawn from file: URLs. Never accept a path from JS.
      guard let url = Bundle.main.url(forResource: "salon-invitation", withExtension: "jpg", subdirectory: "V2/images"),
            let data = try? Data(contentsOf: url) else {
        reply(nil, "Missing invitation cover")
        return
      }
      reply(prefix + data.base64EncodedString(), nil)
      return
    case .shareInvitation, .saveInvitation:
      height = 1920
      card = "invitation"
    case .shareAward, .saveAward:
      height = 1440
      card = "award"
    case .shareFootprint, .saveFootprint:
      height = 1440
      card = "footprint"
    }
    // Each card type accepts only the exact dimensions of its public artwork.
    guard let photo, photo.hasPrefix(prefix), photo.utf8.count < 6_000_000,
          let data = Data(base64Encoded: String(photo.dropFirst(prefix.count))),
          let source = CGImageSourceCreateWithData(data as CFData, nil),
          CGImageSourceGetType(source) as String? == "public.jpeg",
          let size = CGImageSourceCopyPropertiesAtIndex(source, 0, nil) as? [CFString:Any],
          size[kCGImagePropertyPixelWidth] as? Int == 1080, size[kCGImagePropertyPixelHeight] as? Int == height,
          let cgImage = CGImageSourceCreateImageAtIndex(source, 0, nil) else {
      reply(nil, "Invalid \(card)")
      return
    }
    if self == .shareInvitation || self == .shareAward || self == .shareFootprint {
      guard host.presentedViewController == nil else {
        reply(nil, "Share unavailable")
        return
      }
      let item = ShareCardImage(UIImage(cgImage: cgImage), title: String((title ?? "ENJOY").prefix(100)))
      let sheet = UIActivityViewController(activityItems: [item], applicationActivities: nil)
      sheet.popoverPresentationController?.sourceView = host.view
      sheet.popoverPresentationController?.sourceRect = CGRect(x: host.view.bounds.midX,
        y: host.view.bounds.maxY - host.view.safeAreaInsets.bottom - 36, width: 1, height: 1)
      sheet.completionWithItemsHandler = { _, completed, _, error in
        if let error { reply(nil, error.localizedDescription) }
        else { reply(completed, nil) }
      }
      host.present(sheet, animated: true)
      return
    }
    guard self == .saveInvitation || self == .saveAward || self == .saveFootprint else {
      reply(nil, "Unknown action")
      return
    }
    Task { @MainActor in
      let access = await PHPhotoLibrary.requestAuthorization(for: .addOnly)
      guard access == .authorized || access == .limited else {
        reply("denied", nil)
        return
      }
      do {
        try await PHPhotoLibrary.shared().performChanges {
          PHAssetCreationRequest.forAsset().addResource(with: .photo, data: data, options: nil)
        }
        reply(true, nil)
      } catch { reply(nil, "Could not save \(card)") }
    }
  }
}

@MainActor final class EnjoyAppDelegate: NSObject, UIApplicationDelegate {
  func application(_ application: UIApplication, configurationForConnecting session: UISceneSession,
                   options: UIScene.ConnectionOptions) -> UISceneConfiguration {
    if let item = options.shortcutItem { MealLinks.open(item.type, "") }
    let config = UISceneConfiguration(name: nil, sessionRole: session.role)
    config.delegateClass = EnjoyShortcutDelegate.self
    return config
  }
}

@MainActor final class EnjoyShortcutDelegate: NSObject, UIWindowSceneDelegate {
  func windowScene(_ windowScene: UIWindowScene, performActionFor item: UIApplicationShortcutItem,
                   completionHandler: @escaping (Bool) -> Void) {
    MealLinks.open(item.type, "")
    completionHandler(true)
  }
}

enum EnjoyUpdates {
  struct Listing: Decodable {
    let bundleId: String
    let version: String
    let trackId: Int
  }
  struct Response: Decodable { let results: [Listing] }

  static func check() async throws -> [String:String] {
    guard let bundle = Bundle.main.bundleIdentifier,
          let version = Bundle.main.infoDictionary?["CFBundleShortVersionString"] as? String else {
      throw URLError(.badURL)
    }
    var parts = URLComponents(string: "https://itunes.apple.com/lookup")!
    let region = Locale.current.region?.identifier ?? "SG"
    parts.queryItems = [URLQueryItem(name:"bundleId", value:bundle), URLQueryItem(name:"country",value:region)]
    let request = URLRequest(url:parts.url!,cachePolicy:.reloadIgnoringLocalCacheData,timeoutInterval:12)
    let (data,response) = try await URLSession.shared.data(for:request)
    guard (response as? HTTPURLResponse)?.statusCode == 200 else { throw URLError(.badServerResponse) }
    let entries = try JSONDecoder().decode(Response.self, from:data)
    guard let match = entries.results.first(where: { $0.bundleId == bundle && $0.trackId > 0 })
    else { return ["state":"unlisted"] }
    return ["state":match.version.compare(version,options:.numeric) == .orderedDescending ? "new" : "current",
            "version":match.version,"storeID":String(match.trackId)]
  }
}

// One private record; every write is conditional on the change tag read by this client.
@MainActor final class DiningCloud {
  private var fetched: CKRecord?
  private var account: String?
  private let id = CKRecord.ID(recordName: "dining-v1")

  func exchange(_ body: [String:Any]) async throws -> [String:String] {
    #if targetEnvironment(simulator)
    return ["state":"unavailable"]
    #else
    let container = CKContainer.default()
    guard try await container.accountStatus() == .available else { return ["state":"unavailable"] }
    let user = try await container.userRecordID().recordName
    let db = container.privateCloudDatabase
    guard body["action"] as? String == "cloudWrite" else {
      var record: CKRecord
      var contents = "{}"
      do {
        record = try await db.record(for:id)
        guard let file = (record["payload"] as? CKAsset)?.fileURL else { throw CocoaError(.fileReadCorruptFile) }
        contents = try String(contentsOf:file,encoding:.utf8)
      } catch let error as CKError where error.code == .unknownItem {
        record = CKRecord(recordType:"EnjoyDining",recordID:id)
      }
      account = user
      fetched = record
      return ["state":"ready","account":user,"contents":contents]
    }
    guard let record = fetched, account == user, body["account"] as? String == user,
          let contents = body["contents"] as? String else { throw CocoaError(.fileWriteUnknown) }
    fetched = nil
    let file = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
    defer { try? FileManager.default.removeItem(at:file) }
    try Data(contents.utf8).write(to:file,options:[.atomic,.completeFileProtection])
    record["payload"] = CKAsset(fileURL:file)
    let result = try await db.modifyRecords(saving:[record],deleting:[],savePolicy:.ifServerRecordUnchanged)
    guard let saved = result.saveResults[id] else { throw CocoaError(.fileWriteUnknown) }
    _ = try saved.get()
    return ["state":"saved"]
    #endif
  }
}

// The Files picker owns the destination. Keep the private staging file only until
// the system has finished copying it or the user has cancelled the sheet.
@MainActor final class DiningExport: NSObject, UIDocumentPickerDelegate {
  private var pending: ((Any?, String?) -> Void)?
  private var directory: URL?

  func present(contents: String, from host: UIViewController, reply: @escaping (Any?, String?) -> Void) {
    guard pending == nil, host.presentedViewController == nil, host.view.window != nil,
          !contents.isEmpty, contents.utf8.count <= 20_000_000 else {
      reply(nil, "Export unavailable")
      return
    }
    let folder = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
    pending = reply
    directory = folder
    do {
      try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
      let file = folder.appendingPathComponent("ENJOY-records.json")
      try Data(contents.utf8).write(to: file, options: [.atomic, .completeFileProtection])
      let picker = UIDocumentPickerViewController(forExporting: [file], asCopy: true)
      picker.delegate = self
      host.present(picker, animated: true)
    } catch {
      finish(false, error: "Cannot prepare file")
    }
  }

  func documentPickerWasCancelled(_ controller: UIDocumentPickerViewController) { finish(false) }
  func documentPicker(_ controller: UIDocumentPickerViewController, didPickDocumentsAt urls: [URL]) {
    finish(!urls.isEmpty)
  }
  func finish(_ saved: Bool, error: String? = nil) {
    if let directory { try? FileManager.default.removeItem(at: directory) }
    directory = nil
    let reply = pending
    pending = nil
    reply?(saved, error)
  }
}

/// Discover uses its own authenticated HTTP session. The web view receives
/// public content only, never a session cookie or a URL it can change.
@MainActor enum DiscoverService {
  static var endpoint: URL? {
    #if DEBUG
    let args = ProcessInfo.processInfo.arguments
    if args.contains("--enjoy-demo") || args.contains("--enjoy-rehearsal") { return nil }
    #if targetEnvironment(simulator)
    if args.contains("--enjoy-community-local") {
      return URL(string: "http://127.0.0.1:8415/api/community")
    }
    #endif
    #endif
    guard let raw = Bundle.main.object(forInfoDictionaryKey: "ENJOYCommunityURL") as? String,
          let url = URL(string: raw), url.scheme == "https", url.host?.isEmpty == false,
          url.user == nil, url.password == nil, url.port == nil, url.query == nil, url.fragment == nil,
          url.path.isEmpty || url.path == "/" else { return nil }
    return url.appending(path: "api/community")
  }
  private final class OriginDelegate: NSObject, URLSessionTaskDelegate {
    func urlSession(_ session: URLSession, task: URLSessionTask,
                    willPerformHTTPRedirection response: HTTPURLResponse, newRequest request: URLRequest,
                    completionHandler: @escaping @Sendable (URLRequest?) -> Void) {
      completionHandler(nil)
    }
  }
  private static let session: URLSession = {
    let config = URLSessionConfiguration.default
    config.urlCredentialStorage = nil
    config.urlCache = nil
    config.httpShouldSetCookies = true
    config.httpCookieAcceptPolicy = .always
    config.timeoutIntervalForResource = 24
    return URLSession(configuration: config, delegate: OriginDelegate(), delegateQueue: nil)
  }()
  static func send(_ body: [String:Any]) async -> [String:Any] {
    guard let url = endpoint, let payload = body["payload"] as? [String:Any],
          let op = payload["op"] as? String,
          ["session","feed","photo","detail","register","login","logout","deleteAccount",
           "publish","follow","like","reply","removeReply","withdraw","feedback","report","block","seen"].contains(op),
          let bytes = try? JSONSerialization.data(withJSONObject: payload),
          bytes.count <= 7_000_000 else { return ["error":"invalid"] }
    var request = URLRequest(url: url, cachePolicy: .reloadIgnoringLocalCacheData, timeoutInterval: 16)
    request.httpMethod = "POST"
    request.setValue("application/json", forHTTPHeaderField: "Content-Type")
    request.setValue("1", forHTTPHeaderField: "X-Enjoy-Client")
    request.httpBody = bytes
    do {
      let (data, response) = try await session.data(for: request)
      guard let http = response as? HTTPURLResponse, http.url == url,
            http.mimeType == "application/json", data.count <= 6_000_000,
            let value = try JSONSerialization.jsonObject(with: data) as? [String:Any],
            http.statusCode == 200 || value["error"] != nil else { return ["error":"unavailable"] }
      return value
    } catch { return ["error":"unavailable"] }
  }
}
