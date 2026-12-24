import CoreImage
import Network
import UIKit
import WebKit

/// One explicitly opened room per host page. The table and each guest's permissions stay in WebKit.
@MainActor final class TableRoom {
  typealias Reply = (Any?, String?) -> Void
  private weak var web: WKWebView?
  private var listener: NWListener?
  private var waiting: Reply?
  private var network: RoomNetwork?
  private var clients: [ObjectIdentifier: NWConnection] = [:]
  private var key = ""
  private var authority = ""
  private var deadline = ContinuousClock.now
  private var lifetime: Task<Void, Never>?
  private var chinese = true
  private var unavailable: String {
    chinese ? "无法开启一起点菜。请连接可信的私人 Wi-Fi，并在设置中允许 ENJOY 访问本地网络。"
      : "Connect to a trusted private Wi-Fi network and allow Local Network access for ENJOY in Settings."
  }

  func handle(_ action: String, body: [String: Any], web: WKWebView, chinese: Bool, reply: @escaping Reply) {
    self.chinese = chinese
    let invalid = chinese ? "邀请链接无效或已过期。" : "Invalid or expired invitation."
    guard web.url?.path == Bundle.main.url(forResource: "index", withExtension: "html", subdirectory: "V2")?.path,
          web.url?.isFileURL == true else { return reply(nil, invalid) }
    switch action {
    case "roomStop":
      stop()
      reply(true, nil)
    case "roomStart":
      guard let token = body["key"] as? String, token.utf8.count == 32,
            token.utf8.allSatisfy({ (48...57).contains($0) || (97...102).contains($0) })
      else { return reply(nil, invalid) }
      start(token, web: web, reply: reply)
    case "roomQR":
      guard let link = body["url"] as? String, link.utf8.count <= 1024,
            let parts = URLComponents(string: link), parts.host?.isEmpty == false,
            parts.user == nil, parts.password == nil,
            (!TableRelay.endpoint.isEmpty && link.hasPrefix(TableRelay.endpoint + "/#key=")) ||
            (!authority.isEmpty && link == invitation && stillValid())
      else { return reply(nil, invalid) }
      if let png = Self.qr(link) {
        reply(["qr": png], nil)
      } else { reply(nil, invalid) }
    default:
      reply(nil, invalid)
    }
  }

  private static func qr(_ link: String) -> String? {
    let filter = CIFilter(name: "CIQRCodeGenerator", parameters: [
      "inputMessage": Data(link.utf8), "inputCorrectionLevel": "M",
    ])
    guard let code = filter?.outputImage else { return nil }
    // Four clear modules on every side and an integral scale keep the edges scannable.
    let white = CIImage(color: .white).cropped(to: code.extent.insetBy(dx: -4, dy: -4))
    let image = code.composited(over: white).transformed(by: CGAffineTransform(scaleX: 10, y: 10))
    guard let rendered = CIContext().createCGImage(image, from: image.extent),
          let data = UIImage(cgImage: rendered).pngData() else { return nil }
    return "data:image/png;base64," + data.base64EncodedString()
  }

  private var invitation: String { "http://\(authority)/#key=\(key)" }

  private func start(_ token: String, web: WKWebView, reply: @escaping Reply) {
    stop()
    guard let network = RoomNetwork.current(),
          Bundle.main.url(forResource: "join", withExtension: "html", subdirectory: "V2") != nil
    else { return reply(nil, unavailable) }
    let parameters = NWParameters.tcp
    parameters.requiredLocalEndpoint = .hostPort(host: .ipv4(network.address), port: .any)
    #if targetEnvironment(simulator)
    if network.address == .loopback { parameters.requiredInterfaceType = .loopback }
    #else
    parameters.requiredInterfaceType = .wifi
    #endif
    guard let server = try? NWListener(using: parameters) else { return reply(nil, unavailable) }
    self.web = web
    self.network = network
    listener = server
    key = token
    waiting = reply
    deadline = .now + .seconds(7200)
    server.stateUpdateHandler = { [weak self, weak server] state in
      MainActor.assumeIsolated {
        guard let self, let server, self.listener === server else { return }
        switch state {
        case .ready:
          guard let callback = self.waiting, let port = server.port else { return }
          self.authority = "\(network.host):\(port.rawValue)"
          guard let png = Self.qr(self.invitation) else { return self.stop(notify: true) }
          self.waiting = nil
          callback(["url": self.invitation, "qr": png], nil)
        case .failed, .cancelled:
          self.stop(notify: true)
        case .waiting where self.waiting == nil:
          self.stop(notify: true)
        default: break
        }
      }
    }
    server.newConnectionHandler = { [weak self, weak server] client in
      MainActor.assumeIsolated {
        guard let self, let server, self.listener === server else { return client.cancel() }
        self.accept(client)
      }
    }
    server.start(queue: .main)
    lifetime = Task { [weak self] in
      do {
        try await Task.sleep(for: .seconds(10))
        if self?.waiting != nil { self?.stop(notify: true); return }
        while self?.stillValid() == true {
          try await Task.sleep(for: .seconds(10))
        }
      } catch { /* Stopped or replaced. */ }
    }
  }

  func stop(notify: Bool = false) {
    lifetime?.cancel()
    lifetime = nil
    listener?.cancel()
    listener = nil
    clients.values.forEach { $0.cancel() }
    clients.removeAll()
    key = ""
    authority = ""
    network = nil
    if let waiting {
      self.waiting = nil
      waiting(nil, unavailable)
    } else if notify {
      web?.evaluateJavaScript("window.tableParty?.stopped?.()")
    }
    web = nil
  }

  private func stillValid() -> Bool {
    guard listener != nil else { return false }
    guard web != nil, ContinuousClock.now < deadline, let network, network == RoomNetwork.current()
    else { stop(notify: true); return false }
    return true
  }

  private func accept(_ client: NWConnection) {
    guard clients.count < 24, !authority.isEmpty, stillValid(),
          network?.contains(client.endpoint) == true else { return client.cancel() }
    clients[ObjectIdentifier(client)] = client
    client.start(queue: .main)
    DispatchQueue.main.asyncAfter(deadline: .now() + 10) { [weak self, weak client] in
      if let client { self?.close(client) }
    }
    read(client, request: RoomRequest())
  }

  private func close(_ client: NWConnection) {
    clients.removeValue(forKey: ObjectIdentifier(client))
    client.cancel()
  }

  private func read(_ client: NWConnection, request: RoomRequest) {
    client.receive(minimumIncompleteLength: 1, maximumLength: 16384) { [weak self] data, _, complete, error in
      MainActor.assumeIsolated {
        guard let self, self.clients[ObjectIdentifier(client)] != nil else { return }
        guard let data, error == nil else { return self.close(client) }
        switch request.append(data, authority: self.authority) {
        case .incomplete:
          if complete { self.close(client) } else { self.read(client, request: request) }
        case .invalid(let code):
          self.send(client, status: code)
        case .file(let url, let mime):
          guard var data = try? Data(contentsOf: url, options: .mappedIfSafe) else { return self.send(client, status: 404) }
          if url.lastPathComponent == "join.html",
             let script = Bundle.main.url(forResource: "figures", withExtension: "js", subdirectory: "V2"),
             let source = try? String(contentsOf: script, encoding: .utf8) {
            let js = source.replacingOccurrences(of: "</script", with: "<\\/script", options: .caseInsensitive)
            let html = String(decoding: data, as: UTF8.self)
            data = Data(html.replacingOccurrences(of: "<!-- ENJOY:figures -->", with: "<script>\(js)</script>").utf8)
          }
          self.send(client, mime: mime, data: data)
        case .table(let object):
          guard object["key"] as? String == self.key else { return self.send(client, status: 403) }
          guard let web = self.web, self.stillValid() else { return self.close(client) }
          web.callAsyncJavaScript("return window.tableParty.receive(request)",
            arguments: ["request": object], in: nil, in: .page) { [weak self] result in
            guard let self, self.clients[ObjectIdentifier(client)] != nil else { return }
            guard case let .success(value) = result, JSONSerialization.isValidJSONObject(value),
                  let data = try? JSONSerialization.data(withJSONObject: value), data.count <= 2_097_152
            else { return self.send(client, status: 503) }
            self.send(client, data: data)
          }
        }
      }
    }
  }

  private func send(_ client: NWConnection, status: Int = 200, mime: String = "application/json", data: Data = Data()) {
    let response = [
      "HTTP/1.1 \(status) \(status == 200 ? "OK" : "Rejected")",
      "Connection: close", "Cache-Control: no-store", "Content-Type: \(mime)", "Content-Length: \(data.count)",
      "X-Content-Type-Options: nosniff", "Referrer-Policy: no-referrer", "Cross-Origin-Resource-Policy: same-origin",
      "Content-Security-Policy: default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'",
      "", "",
    ].joined(separator: "\r\n")
    client.send(content: Data(response.utf8) + data, completion: .contentProcessed { [weak self] _ in
      MainActor.assumeIsolated {
        self?.close(client)
      }
    })
  }
}

/// An address on the Wi-Fi interface, never a wildcard, hotspot, VPN or cellular address.
private struct RoomNetwork: Equatable {
  let address: IPv4Address
  let mask: Data
  var host: String { address.rawValue.map { String($0) }.joined(separator: ".") }

  static func current() -> Self? {
    #if targetEnvironment(simulator)
    // The simulator shares the Mac's network. Keep automated QA on loopback.
    let local = Self(address: .loopback, mask: Data(repeating: 255, count: 4))
    if ProcessInfo.processInfo.arguments.contains("--enjoy-room-loopback") { return local }
    return primaryInterface() ?? local
    #else
    return primaryInterface()
    #endif
  }

  private static func primaryInterface() -> Self? {
    var list: UnsafeMutablePointer<ifaddrs>?
    guard getifaddrs(&list) == 0, let first = list else { return nil }
    defer { freeifaddrs(first) }
    for item in sequence(first: first, next: { $0.pointee.ifa_next }) {
      let entry = item.pointee
      guard String(cString: entry.ifa_name) == "en0", entry.ifa_flags & UInt32(IFF_UP) != 0,
            let ip = entry.ifa_addr, let mask = entry.ifa_netmask,
            ip.pointee.sa_family == AF_INET else { continue }
      func octets(_ address: UnsafeMutablePointer<sockaddr>) -> Data {
        var value = address.withMemoryRebound(to: sockaddr_in.self, capacity: 1) { $0.pointee.sin_addr }
        return Data(bytes: &value, count: 4)
      }
      let bytes = octets(ip)
      if isPrivate(bytes), let address = IPv4Address(bytes) { return Self(address: address, mask: octets(mask)) }
    }
    return nil
  }

  private static func isPrivate(_ bytes: Data) -> Bool {
    bytes.count == 4 && (bytes[0] == 10 || (bytes[0] == 172 && (16...31).contains(bytes[1]))
      || (bytes[0] == 192 && bytes[1] == 168))
  }

  func contains(_ endpoint: NWEndpoint) -> Bool {
    guard case .hostPort(.ipv4(let peer), _) = endpoint else { return false }
    if address == .loopback { return peer.rawValue == address.rawValue }
    let remote = peer.rawValue, local = address.rawValue
    return Self.isPrivate(remote) && (0..<4).allSatisfy { remote[$0] & mask[$0] == local[$0] & mask[$0] }
  }
}

/// A single bounded HTTP/1.1 request. Never serve a path supplied by the guest.
@MainActor private final class RoomRequest {
  enum Result {
    case incomplete, invalid(Int), file(URL, String), table([String: Any])
  }
  private var buffer = Data()
  private var expected: Int?
  private static let separator = Data("\r\n\r\n".utf8)

  func append(_ bytes: Data, authority: String) -> Result {
    let searchStart = max(0, buffer.count - 3)
    buffer.append(bytes)
    if expected == nil {
      guard let end = buffer.range(of: Self.separator, in: searchStart..<buffer.count) else {
        return buffer.count > 12288 ? .invalid(413) : .incomplete
      }
      guard end.lowerBound <= 12288, let header = String(data: buffer.prefix(end.lowerBound), encoding: .ascii)
      else { return .invalid(400) }
      var lines = header.components(separatedBy: "\r\n")
      let request = lines.removeFirst().split(separator: " ")
      guard request.count == 3, request[2] == "HTTP/1.1" else { return .invalid(400) }
      var fields: [String: String] = [:]
      for line in lines {
        let parts = line.split(separator: ":", maxSplits: 1, omittingEmptySubsequences: false)
        guard parts.count == 2 else { return .invalid(400) }
        let name = parts[0].lowercased()
        guard fields[name] == nil else { return .invalid(400) }
        fields[name] = parts[1].trimmingCharacters(in: .whitespaces)
      }
      let origin = "http://" + authority
      guard fields["host"] == authority, fields["origin"] == nil || fields["origin"] == origin
      else { return .invalid(403) }
      guard fields["transfer-encoding"] == nil, let count = Int(fields["content-length"] ?? "0"),
            (0...65536).contains(count) else { return .invalid(413) }
      let path = String(request[1])
      buffer.removeSubrange(0..<end.upperBound)
      if request[0] == "GET", count == 0, buffer.isEmpty {
        if let site = fields["sec-fetch-site"], site != "same-origin",
           !(path == "/" && (site == "none" || fields["sec-fetch-mode"] == "navigate")) {
          return .invalid(403)
        }
        return Self.asset(path)
      }
      guard request[0] == "POST", path == "/table" else { return .invalid(404) }
      guard fields["origin"] == origin, fields["sec-fetch-site"].map({ $0 == "same-origin" }) != false
      else { return .invalid(403) }
      guard fields["content-type"]?.lowercased().split(separator: ";").first == "application/json", count > 0
      else { return .invalid(400) }
      expected = count
    }
    guard let expected, buffer.count >= expected else { return .incomplete }
    guard buffer.count == expected, let object = try? JSONSerialization.jsonObject(with: buffer) as? [String: Any]
    else { return .invalid(400) }
    return .table(object)
  }

  private static func asset(_ path: String) -> Result {
    if path == "/", let url = Bundle.main.url(forResource: "join", withExtension: "html", subdirectory: "V2") {
      return .file(url, "text/html; charset=utf-8")
    }
    guard path.hasPrefix("/images/") else { return .invalid(404) }
    let file = String(path.dropFirst("/images/".count))
    guard file.range(of: #"^[a-z0-9-]{1,64}\.jpg$"#, options: .regularExpression) != nil else { return .invalid(404) }
    let name = String(file.dropLast(4))
    let isRoot = name.hasPrefix("sg-") || (name.count == 1 && "01234567".contains(name))
    guard let url = Bundle.main.url(forResource: name, withExtension: "jpg", subdirectory: isRoot ? nil : "V2/images")
    else { return .invalid(404) }
    return .file(url, "image/jpeg")
  }
}
