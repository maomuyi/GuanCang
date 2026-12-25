"""Run the native 3D admission lifecycle on macOS without credentials or network."""
from pathlib import Path
import subprocess
import tempfile

s=Path(__file__).resolve().with_name('FootprintGlobe.swift').read_text()
# Compile actual gate, session, show/update/close handling against only fake
# URL transport and fake UI objects. No SDK, key, app state or network.
policy=s[s.index('private enum GlobeAdmission'):s.index('private struct FootprintPin')]
policy=policy.replace('let config = URLSessionConfiguration.ephemeral','let config = URLSessionConfiguration.ephemeral\n    config.protocolClasses = [Stub.self]')
if policy.count('config.protocolClasses = [Stub.self]') != 1:
    raise RuntimeError('Refusing to run without an isolated URL protocol')
props=s[s.index('  private var host:'):s.index('  private func camera(')]
request=s[s.index('  private func requestSurface('):s.index('  private func install(')]
events=s[s.index('  func handle(_ values:'):]
test=r'''
import Foundation
private final class Stub: URLProtocol, @unchecked Sendable {
  static var starts = 0
  static var status = 204
  static var badOrigin = false
  override class func canInit(with request: URLRequest) -> Bool { true }
  override class func canonicalRequest(for request: URLRequest) -> URLRequest { request }
  override func startLoading() {
    Self.starts += 1
    let u = request.url!
    precondition(u.absoluteString == "https://enjoy-food-atlas.maomuyi.chatgpt.site/atlas-admission")
    precondition(request.httpMethod == "POST")
    precondition(request.value(forHTTPHeaderField:"X-Enjoy-Client") == "ios")
    precondition(request.value(forHTTPHeaderField:"Cache-Control") == "no-store")
    precondition(request.value(forHTTPHeaderField:"User-Agent") == "ENJOY")
    precondition(request.value(forHTTPHeaderField:"Authorization") == nil)
    precondition(request.value(forHTTPHeaderField:"Cookie") == nil)
    precondition(request.value(forHTTPHeaderField:"Referer") == nil)
    precondition(request.httpBody?.isEmpty != false && request.httpBodyStream == nil)
    let code = Self.status
    let responseURL=Self.badOrigin ? URL(string:"https://example.org/foreign")! : u
    DispatchQueue.main.asyncAfter(deadline:.now()+0.05) {
      if code == -1 {
        self.client?.urlProtocol(self,didFailWithError:URLError(.timedOut))
        return
      }
      let reply = HTTPURLResponse(url:responseURL,statusCode:code,httpVersion:"HTTP/1.1",headerFields:nil)!
      self.client?.urlProtocol(self,didReceive:reply,cacheStoragePolicy:.notAllowed)
      self.client?.urlProtocolDidFinishLoading(self)
    }
  }
  override func stopLoading() {}
}
''' +policy+r'''
private typealias GlobeCamera = Int
private struct FootprintPin: Equatable {
  let session:String
  let revision:Int
  init?(_ data:[String:Any],session:String,revision:Int){
    self.session=session; self.revision=revision
  }
}
private class GlobeScene {
  var pins = [FootprintPin]()
  var camera:Int
  init(_ camera:Int){ self.camera=camera }
  func pause(){}
  func move(_ camera: Int, seconds:Double){ self.camera=camera }
}
private class DummyView {
  var isHidden=false
  func removeFromSuperview(){}
}
private class UIHostingController<T> {
  var view=DummyView()
  func willMove(toParent: Int?){}
  func removeFromParent(){}
}
private typealias GoogleFootprintSurface=String
private enum GlobeMap { static let openSourceLicenseInfo = "local" }
private class ExploreCanvas {}
private class WKWebView {
  var superview:Any?=ExploreCanvas()
  var url=URL(fileURLWithPath:"/local").absoluteURL as URL?
  func callAsyncJavaScript(_ s:String,arguments:[String:Any],in frame:Int?,in world:World,completionHandler: (Bool)->Void) {}
}
private enum World { case page }
@MainActor private final class FootprintGlobe {
  static var enabled=true
  var installed=0
  var position=0
  var events=[String]()
  var current:Int? { scene?.camera }
  var currentPin:FootprintPin? { scene?.pins.first }
  func camera(_ x:[String:Any])->Int? { x["camera"] as? Int }
  func send(_ x:[String:Any]){ events.append(session! + ":" + (x["event"] as! String)) }
  func install(_ state:GlobeScene,in container:ExploreCanvas){
    installed+=1;host=UIHostingController()
  }
  func position(_ x:[String:Any],in container:ExploreCanvas){position=x["x"] as! Int}
''' +props+request+events+r'''
@main struct Test {
 @MainActor static func main() async {
  let web = WKWebView()
  let globe = FootprintGlobe()
  func wait() async { try! await Task.sleep(for:.milliseconds(130)) }
  func send(_ action:String, _ id:String, revision:Int=0, camera:Int=123, x:Int=7) {
    globe.handle(["session":id,"action":action,"revision":revision,"camera":camera,"x":x,"pins":[["label":"private record"]]], web:web)
  }
  send("show","a")
  send("close","a")
  send("show","b")
  send("update","b",revision:3,camera:456)
  send("update","b",revision:1,camera:321)
  send("frame","b",x:13)
  send("close","a")
  precondition(globe.installed == 0 && globe.events.isEmpty)
  await wait()
  precondition(globe.installed==1 && globe.events==["b:mounted"] && Stub.starts==1)
  precondition(globe.position==13 && globe.current==456)
  precondition(globe.currentPin?.session=="b" && globe.currentPin?.revision==3)
  send("close","b")
  send("show","c")
  for i in 1...100 {send("update","c",revision:i,camera:i);send("frame","c",x:i)}
  await wait()
  precondition(Stub.starts==1 && globe.installed==1 && globe.current==100)
  precondition(globe.events.last=="c:mounted")
  globe.close()
  for code in [429, 200, 202, 302, 401, 403, 500, -1, 204] {
    Stub.status=code
    Stub.badOrigin = code==204
    send("show","deny-\(code)")
    await wait()
    precondition(globe.events.last=="deny-\(code):failed" && globe.installed==1)
  }
  Stub.badOrigin=false
  let events=globe.events
  let before = Stub.starts
  send("show","gone")
  send("close","gone")
  await wait()
  precondition(Stub.starts==before && globe.installed==1 && globe.events==events)
  send("show","left")
  try! await Task.sleep(for:.milliseconds(20))
  send("close","left")
  await wait()
  precondition(Stub.starts==before+1 && globe.installed==1 && globe.events==events)
  send("show","cancel")
  try! await Task.sleep(for:.milliseconds(20))
  globe.close()
  await wait()
  precondition(globe.installed==1 && globe.events==events)
  send("show","retry")
  await wait()
  precondition(globe.installed==2 && globe.events.last=="retry:mounted")
  globe.close()
  send("show","expired")
  // Let the HTTP request finish with 204, then simulate resumption after a long suspension.
  try! await Task.sleep(for:.milliseconds(20))
  let until=Date().addingTimeInterval(10.1)
  while Date() < until { usleep(20000) }
  await wait()
  precondition(globe.installed==2 && globe.events.last=="expired:failed")
  print("PASS expired grant, privacy, POST + 204 only, fail closed, 100 camera and layout updates, single in-flight reservation, latest geometry and pins, quick return, cancellation, retry")
 }
}
'''
with tempfile.TemporaryDirectory(prefix="enjoy-admission-") as folder:
    work = Path(folder)
    source = work / "offline.swift"
    binary = work / "offline"
    source.write_text(test)
    subprocess.run(["xcrun", "swiftc", "-swift-version", "5", "-parse-as-library",
                    "-module-cache-path", str(work / "modules"), str(source), "-o", str(binary)], check=True)
    subprocess.run([str(binary)], check=True, timeout=45)
