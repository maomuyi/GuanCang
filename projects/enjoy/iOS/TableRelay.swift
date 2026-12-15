import Foundation

/// Optional installation-owned relay. The page cannot choose a destination or forward credentials.
@MainActor enum TableRelay {
  static var endpoint: String {
    #if DEBUG && targetEnvironment(simulator)
    if ProcessInfo.processInfo.arguments.contains("--enjoy-relay-local") {
      return "http://127.0.0.1:8414"
    }
    #endif
    guard let address = Bundle.main.object(forInfoDictionaryKey: "ENJOYTableRelayURL") as? String,
          let url = URL(string: address), url.scheme == "https", url.host?.isEmpty == false,
          url.user == nil, url.password == nil, url.port == nil, url.query == nil, url.fragment == nil,
          url.path.isEmpty || url.path == "/" else { return "" }
    return address.hasSuffix("/") ? String(address.dropLast()) : address
  }

  private final class SameOrigin: NSObject, URLSessionTaskDelegate {
    func urlSession(_ session: URLSession, task: URLSessionTask,
                    willPerformHTTPRedirection response: HTTPURLResponse,
                    newRequest request: URLRequest,
                    completionHandler: @escaping @Sendable (URLRequest?) -> Void) {
      completionHandler(nil)
    }
  }
  private static let session: URLSession = {
    let config = URLSessionConfiguration.ephemeral
    config.httpShouldSetCookies = false
    config.urlCache = nil
    config.urlCredentialStorage = nil
    return URLSession(configuration: config, delegate: SameOrigin(), delegateQueue: nil)
  }()

  static func send(_ body: [String: Any]) async -> [String: Any] {
    guard !endpoint.isEmpty, let url = URL(string: endpoint + "/host"),
          let payload = body["payload"] as? [String: Any],
          let bytes = try? JSONSerialization.data(withJSONObject: payload), bytes.count <= 2_000_000
    else { return ["error": "unavailable"] }
    var request = URLRequest(url: url, timeoutInterval: 22)
    request.httpMethod = "POST"
    request.setValue("application/json", forHTTPHeaderField: "Content-Type")
    request.httpBody = bytes
    do {
      let (data, response) = try await session.data(for: request)
      guard let http = response as? HTTPURLResponse else { return ["error": "network"] }
      guard http.statusCode == 200, data.count < 512_000,
            let json = try JSONSerialization.jsonObject(with: data) as? [String: Any]
      else { return ["error": http.statusCode == 410 ? "closed" : "network"] }
      return json
    } catch { return ["error": "network"] }
  }
}
