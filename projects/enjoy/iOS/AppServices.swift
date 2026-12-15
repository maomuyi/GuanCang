import UIKit
import CloudKit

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
