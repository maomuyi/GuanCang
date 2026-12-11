import AVFoundation
import Speech
import WebKit

// Each activation owns one recognition task. Late permission and audio callbacks
// must not reopen the microphone after the user leaves the assistant.
@MainActor
final class AssistantSpeech: NSObject {
  private weak var web: WKWebView?
  private var token: String?
  private var engine: AVAudioEngine?
  private var recognizer: SFSpeechRecognizer?
  private var recognition: SFSpeechRecognitionTask?
  private var timeout: Task<Void, Never>?
  private var activeSession = false

  override init() {
    super.init()
    let center = NotificationCenter.default
    center.addObserver(self, selector: #selector(interrupt), name: UIApplication.didEnterBackgroundNotification, object: nil)
    center.addObserver(self, selector: #selector(interrupt), name: AVAudioSession.interruptionNotification, object: nil)
  }

  @objc private nonisolated func interrupt(_ notification: Notification) {
    Task { @MainActor [weak self] in self?.send("stopped", end: true) }
  }

  func begin(web: WKWebView, token: String, chinese: Bool, prompt: Bool) {
    stop()
    self.web = web
    self.token = token
    if !prompt && (AVAudioApplication.shared.recordPermission != .granted ||
                   SFSpeechRecognizer.authorizationStatus() != .authorized) {
      send("idle", end: true)
      return
    }
    guard let recognizer = SFSpeechRecognizer(locale: Locale(identifier: chinese ? "zh-CN" : "en-US")),
          recognizer.supportsOnDeviceRecognition else {
      send(prompt ? "unavailable" : "idle", end: true)
      return
    }
    self.recognizer = recognizer
    Task { [weak self] in
      guard let self, self.token == token else { return }
      let allowed = await AVAudioApplication.requestRecordPermission()
      guard self.token == token else { return }
      guard allowed else { return send("denied", end: true) }
      let status = await withCheckedContinuation { continuation in
        SFSpeechRecognizer.requestAuthorization { continuation.resume(returning: $0) }
      }
      guard self.token == token else { return }
      guard status == .authorized else { return send("denied", end: true) }
      guard UIApplication.shared.applicationState != .background, recognizer.isAvailable else {
        return send("unavailable", end: true)
      }
      do {
        try listen(recognizer, token: token)
      } catch {
        send("unavailable", end: true)
      }
    }
  }

  private func listen(_ recognizer: SFSpeechRecognizer, token: String) throws {
    let audio = AVAudioSession.sharedInstance()
    try audio.setCategory(.record, mode: .measurement)
    try audio.setActive(true)
    activeSession = true
    let engine = AVAudioEngine()
    let node = engine.inputNode
    let format = node.outputFormat(forBus: 0)
    guard format.sampleRate > 0, format.channelCount > 0 else {
      return send("unavailable", end: true)
    }
    let request = SFSpeechAudioBufferRecognitionRequest()
    request.requiresOnDeviceRecognition = true
    request.shouldReportPartialResults = true
    request.taskHint = .confirmation
    self.engine = engine
    node.installTap(onBus: 0, bufferSize: 1024, format: format, block: Self.audioTap(request))
    engine.prepare()
    try engine.start()
    NotificationCenter.default.addObserver(self, selector: #selector(interrupt),
      name: .AVAudioEngineConfigurationChange, object: engine)
    recognition = recognizer.recognitionTask(with: request) { [weak self] result, error in
      let text = result?.bestTranscription.formattedString ?? ""
      let final = result?.isFinal == true
      let failed = error != nil
      Task { @MainActor in
        guard let self, token == self.token else { return }
        if final { self.send("final", text: text, end: true) }
        else if failed { self.send("stopped", end: true) }
        else { self.send("partial", text: text) }
      }
    }
    send("listening")
    timeout = Task { [weak self] in
      do { try await Task.sleep(for: .seconds(20)) } catch { return }
      if self?.token == token { self?.send("stopped", end: true) }
    }
  }

  private nonisolated static func audioTap(_ request: SFSpeechAudioBufferRecognitionRequest) -> AVAudioNodeTapBlock {
    { buffer, _ in request.append(buffer) }
  }

  private func send(_ state: String, text: String = "", end: Bool = false) {
    guard let token else { return }
    web?.callAsyncJavaScript("window.enjoySpeech?.(token, state, text)",
      arguments: ["token": token, "state": state, "text": text], in: nil, in: .page, completionHandler: nil)
    if end { stop() }
  }

  func stop(token expected: String? = nil) {
    if let expected, expected != token { return }
    token = nil
    timeout?.cancel()
    timeout = nil
    if let engine {
      NotificationCenter.default.removeObserver(self, name: .AVAudioEngineConfigurationChange, object: engine)
      engine.stop()
    }
    engine?.inputNode.removeTap(onBus: 0)
    engine = nil
    recognition?.cancel()
    recognition = nil
    recognizer = nil
    if activeSession {
      try? AVAudioSession.sharedInstance().setActive(false, options: .notifyOthersOnDeactivation)
      activeSession = false
    }
  }
}
