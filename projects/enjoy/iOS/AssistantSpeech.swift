import Accelerate
import AVFoundation
import Speech
import WebKit

// Each activation owns one recognition task. Late permission and audio callbacks
// must not reopen the microphone after the user leaves the assistant.
@MainActor
final class AssistantSpeech: NSObject, AVSpeechSynthesizerDelegate {
  private let speaker = AVSpeechSynthesizer()
  private var speaking: AVSpeechUtterance?
  private var replyText = ""
  private var inputID: UUID?
  private weak var web: WKWebView?
  private var token: String?
  private var engine: AVAudioEngine?
  private var recognizer: SFSpeechRecognizer?
  private var recognition: SFSpeechRecognitionTask?
  private var request: SFSpeechAudioBufferRecognitionRequest?
  private var timeout: Task<Void, Never>?
  private var activeSession = false

  override init() {
    super.init()
    speaker.delegate = self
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
    if !prompt && (UIApplication.shared.applicationState != .active ||
                   AVAudioApplication.shared.recordPermission != .granted ||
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
      if !prompt {
        guard recognizer.isAvailable, UIApplication.shared.applicationState == .active else {
          return send("idle", end: true)
        }
        do { try listen(recognizer, token: token) }
        catch { send("unavailable", end: true) }
        return
      }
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

  // One token covers the spoken answer and its interruption window. A completed
  // answer gets a fresh recognition task, so its audio cannot become a new turn.
  func converse(web: WKWebView, token: String, chinese: Bool, text: String, outputChinese: Bool) {
    stop()
    self.web = web
    self.token = token
    guard UIApplication.shared.applicationState == .active,
          AVAudioApplication.shared.recordPermission == .granted,
          SFSpeechRecognizer.authorizationStatus() == .authorized else {
      send("stopped", end: true)
      return
    }
    let language = chinese ? "zh-CN" : "en-US"
    let utterance = AVSpeechUtterance(string: text)
    utterance.voice = AVSpeechSynthesisVoice(language: outputChinese ? "zh-CN" : "en-US")
    speaking = utterance
    replyText = text
    if let recognizer = SFSpeechRecognizer(locale: Locale(identifier: language)),
       recognizer.isAvailable, recognizer.supportsOnDeviceRecognition {
      self.recognizer = recognizer
      do {
        try listen(recognizer, token: token, duplex: true)
      } catch {
        cancelInput()
        releaseAudio()
      }
    }
    if engine == nil {
      do {
        let audio = AVAudioSession.sharedInstance()
        try audio.setCategory(.playback, mode: .spokenAudio)
        try audio.setActive(true)
        activeSession = true
      } catch {
        send("spoken", end: true)
        return
      }
    }
    send(engine == nil ? "speakingOnly" : "speaking")
    speaker.speak(utterance)
    timeout = Task { [weak self] in
      do { try await Task.sleep(for: .seconds(45)) } catch { return }
      if self?.token == token { self?.send("stopped", end: true) }
    }
  }

  nonisolated func speechSynthesizer(_ synthesizer: AVSpeechSynthesizer, didFinish utterance: AVSpeechUtterance) {
    let key = ObjectIdentifier(utterance)
    Task { @MainActor [weak self] in
      guard let self, let current = self.speaking, ObjectIdentifier(current) == key else { return }
      self.speaking = nil
      self.send("spoken", end: true)
    }
  }

  private func listen(_ recognizer: SFSpeechRecognizer, token: String, duplex: Bool = false) throws {
    let audio = AVAudioSession.sharedInstance()
    if duplex {
      try audio.setCategory(.playAndRecord, mode: .voiceChat, options: [.defaultToSpeaker, .allowBluetoothHFP])
    } else {
      try audio.setCategory(.record, mode: .measurement)
    }
    try audio.setActive(true)
    activeSession = true
    let engine = AVAudioEngine()
    let node = engine.inputNode
    if duplex {
      try node.setVoiceProcessingEnabled(true)
      guard node.isVoiceProcessingEnabled else { throw NSError(domain: "ENJOY.Voice", code: 1) }
    }
    let format = node.outputFormat(forBus: 0)
    guard format.sampleRate > 0, format.channelCount > 0 else {
      throw NSError(domain: "ENJOY.Voice", code: 2)
    }
    let request = SFSpeechAudioBufferRecognitionRequest()
    request.requiresOnDeviceRecognition = true
    request.shouldReportPartialResults = true
    request.taskHint = .dictation
    self.request = request
    self.engine = engine
    let capture = UUID()
    inputID = capture
    let tap = Self.audioTap(request) { [weak self] strength in
      Task { @MainActor in
        guard let self, self.inputID == capture, self.speaking == nil, self.token == token else { return }
        self.web?.callAsyncJavaScript("window.enjoyVoiceLevel?.(token, level)",
          arguments: ["token": token, "level": strength], in: nil, in: .page, completionHandler: nil)
      }
    }
    node.installTap(onBus: 0, bufferSize: 1024, format: format, block: tap)
    engine.prepare()
    try engine.start()
    NotificationCenter.default.addObserver(self, selector: #selector(interrupt),
      name: .AVAudioEngineConfigurationChange, object: engine)
    recognition = recognizer.recognitionTask(with: request) { [weak self] result, error in
      let text = result?.bestTranscription.formattedString ?? ""
      let final = result?.isFinal == true
      let failed = error != nil
      Task { @MainActor in
        guard let self, token == self.token, self.inputID == capture else { return }
        let words = self.userWords(text)
        if self.speaking != nil {
          if words.isEmpty || failed {
            if final || failed {
              self.cancelInput()
              self.send("speakingOnly")
            }
            return
          }
          self.speaking = nil
          self.speaker.stopSpeaking(at: .immediate)
          self.send("listening")
          self.armTimeout(token)
        }
        if final { self.send("final", text: words, end: true) }
        else if failed { self.send("recognitionFailed", end: true) }
        else if !words.isEmpty { self.send("partial", text: words) }
      }
    }
    if !duplex {
      send("listening")
      armTimeout(token)
    }
  }

  // Voice processing handles acoustic echo. Also drop exact transcript fragments
  // of the answer while the recognition task still includes playback audio.
  private func userWords(_ text: String) -> String {
    guard !replyText.isEmpty else { return text }
    let clean: (String) -> String = { $0.lowercased().filter { $0.isLetter || $0.isNumber } }
    let sentence = clean(replyText)
    let words = clean(text)
    guard !words.isEmpty, !sentence.contains(words) else { return "" }
    var prefix = ""
    var boundary = text.startIndex
    for index in text.indices {
      let next = prefix + clean(String(text[index]))
      if !sentence.contains(next) { break }
      prefix = next
      boundary = text.index(after: index)
    }
    return prefix.count >= 4 ? String(text[boundary...]) : text
  }

  private func armTimeout(_ token: String) {
    timeout?.cancel()
    timeout = Task { [weak self] in
      do { try await Task.sleep(for: .seconds(20)) } catch { return }
      if self?.token == token { self?.finish(token: token) }
    }
  }

  private nonisolated static func audioTap(_ request: SFSpeechAudioBufferRecognitionRequest,
                                            level: @escaping @Sendable (Float) -> Void) -> AVAudioNodeTapBlock {
    { buffer, time in
      request.append(buffer)
      // At most one scalar per ~80 ms, no captured audio crosses the web bridge.
      guard time.isSampleTimeValid, buffer.frameLength > 0, let channel = buffer.floatChannelData?[0],
            time.sampleTime % max(1, Int64(buffer.format.sampleRate / 12)) < Int64(buffer.frameLength) else { return }
      var rms: Float = 0
      vDSP_rmsqv(channel, 1, &rms, vDSP_Length(buffer.frameLength))
      level(min(1, max(0, (20 * log10f(max(0.00001, rms)) + 54) / 36)))
    }
  }

  private func send(_ state: String, text: String = "", end: Bool = false) {
    guard let token else { return }
    web?.callAsyncJavaScript("window.enjoySpeech?.(token, state, text)",
      arguments: ["token": token, "state": state, "text": text], in: nil, in: .page, completionHandler: nil)
    if end { stop() }
  }

  // End the audio stream and let Speech finalize the last words before dispatch.
  func finish(token expected: String) {
    guard token == expected, let request else { return }
    self.request = nil
    stopEngine()
    releaseAudio()
    request.endAudio()
    timeout?.cancel()
    timeout = Task { [weak self] in
      do { try await Task.sleep(for: .seconds(3)) } catch { return }
      if self?.token == expected { self?.send("stopped", end: true) }
    }
  }

  func stop(token expected: String? = nil) {
    if let expected, expected != token { return }
    token = nil
    timeout?.cancel()
    timeout = nil
    speaking = nil
    replyText = ""
    speaker.stopSpeaking(at: .immediate)
    cancelInput()
    releaseAudio()
  }

  private func stopEngine() {
    if let engine {
      NotificationCenter.default.removeObserver(self, name: .AVAudioEngineConfigurationChange, object: engine)
      engine.stop()
      engine.inputNode.removeTap(onBus: 0)
    }
    engine = nil
  }

  private func cancelInput() {
    inputID = nil
    stopEngine()
    request = nil
    recognition?.cancel()
    recognition = nil
    recognizer = nil
  }

  private func releaseAudio() {
    if activeSession {
      try? AVAudioSession.sharedInstance().setActive(false, options: .notifyOthersOnDeactivation)
      activeSession = false
    }
  }
}
