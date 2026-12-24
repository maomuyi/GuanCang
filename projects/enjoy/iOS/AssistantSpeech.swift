import Accelerate
import AVFoundation
import Speech
import WebKit

// Each activation owns one recognition task. Late permission and audio callbacks
// must not reopen the microphone after the user leaves the assistant.
@MainActor
final class AssistantSpeech: NSObject {
  private var reader: AdvisorReading?
  private var turn = SpeechTurn()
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

  // An explicit read from a typed proposal never asks for microphone access.
  // Only an existing voice conversation can continue with a duplex recognizer.
  func reply(web: WKWebView, token: String, lines: [SpeechLine], chinese: Bool,
             outputChinese: Bool, converse: Bool, slow: Bool) {
    stop()
    self.web = web
    self.token = token
    guard UIApplication.shared.applicationState == .active, !lines.isEmpty else {
      send("stopped", end: true)
      return
    }
    if converse {
      guard AVAudioApplication.shared.recordPermission == .granted,
            SFSpeechRecognizer.authorizationStatus() == .authorized else {
        send("stopped", end: true)
        return
      }
      let locale = Locale(identifier: chinese ? "zh-CN" : "en-US")
      if let recognizer = SFSpeechRecognizer(locale: locale),
         recognizer.isAvailable, recognizer.supportsOnDeviceRecognition {
        self.recognizer = recognizer
        do { try listen(recognizer, token: token, duplex: true) }
        catch { cancelInput(); releaseAudio() }
      }
    }
    if engine == nil {
      do {
        let audio = AVAudioSession.sharedInstance()
        try audio.setCategory(.playback, mode: .spokenAudio)
        try audio.setActive(true)
        activeSession = true
      } catch {
        send("unavailable", end: true)
        return
      }
    }
    let reading = AdvisorReading(lines: lines, chinese: outputChinese, slow: slow)
    reader = reading
    reading.progress = { [weak self] at, spoken, level in
      guard let self, self.token == token else { return }
      if self.inputID != nil { self.turn.heard(spoken) }
      self.web?.callAsyncJavaScript("window.enjoySpeakingProgress?.(token, start, 1, level)",
        arguments: ["token": token, "start": at, "level": level],
        in: nil, in: .page, completionHandler: nil)
    }
    reading.finish = { [weak self] success in
      guard let self, self.token == token else { return }
      self.send(success ? "spoken" : "stopped", end: true)
    }
    send(engine == nil ? "speakingOnly" : "speaking")
    reading.play()
    guard reader === reading else { return }
    timeout = Task { [weak self] in
      do { try await Task.sleep(for: .seconds(45)) } catch { return }
      if self?.token == token { self?.send("stopped", end: true) }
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
    request.contextualStrings = ["Odette", "Les Amis", "Burnt Ends", "夏苑", "Labyrinth", "Candlenut",
      "素食菜单", "新币", "开瓶费", "先等一下", "推迟半小时", "接着说", "只说安排"]
    self.request = request
    self.engine = engine
    let capture = UUID()
    inputID = capture
    let tap = Self.audioTap(request) { [weak self] strength in
      Task { @MainActor in
        guard let self, self.inputID == capture, self.token == token else { return }
        if let reader = self.reader {
          if self.turn.shouldLowerVolume(strength) { reader.duck() }
          return
        }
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
        let words = duplex ? self.turn.words(in: text, final: final) : text
        if let reader = self.reader {
          if words.isEmpty || failed {
            if final || failed {
              self.cancelInput()
              self.send("speakingOnly")
            }
            return
          }
          // Transfer the existing recognition stream without discarding the
          // start of the interruption or arming a second microphone.
          reader.cancel()
          self.reader = nil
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
    reader?.cancel()
    reader = nil
    turn = SpeechTurn()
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

// A response uses a single voice. Exact matches include the number, currency
// and qualifier in the sentence. Missing lines fall back to one installed
// system voice for the entire response, never a similar price or party size.
@MainActor
private final class AdvisorReading: NSObject, AVSpeechSynthesizerDelegate, AVAudioPlayerDelegate {
  private static let recordings: [String: String] = {
    guard let url = Bundle.main.url(forResource: "index", withExtension: "json", subdirectory: "V2/speech"),
          let data = try? Data(contentsOf: url),
          let index = try? JSONDecoder().decode([String: String].self, from: data) else { return [:] }
    return index
  }()
  private let lines: [SpeechLine]
  private let slow: Bool
  private var index = 0
  private var clips: [AVAudioPlayer] = []
  private var active: AVAudioPlayer?
  private let speaker = AVSpeechSynthesizer()
  private var utterance: AVSpeechUtterance?
  private var voice: AVSpeechSynthesisVoice?
  private var nextLine: Task<Void, Never>?
  private var tracking: Task<Void, Never>?
  private var restore: Task<Void, Never>?
  private var cancelled = false
  private var completed = ""
  var progress: ((Int, String, Float) -> Void)?
  var finish: ((Bool) -> Void)?

  init(lines: [SpeechLine], chinese: Bool, slow: Bool) {
    self.lines = lines
    self.slow = slow
    super.init()
    if chinese {
      for line in lines {
        guard let key = Self.recordings[line.say],
              let url = Bundle.main.url(forResource: key, withExtension: "m4a", subdirectory: "V2/speech"),
              let player = try? AVAudioPlayer(contentsOf: url), player.duration > 0 else {
          clips.removeAll()
          break
        }
        if slow { player.enableRate = true; player.rate = 0.88 }
        player.isMeteringEnabled = true
        player.delegate = self
        clips.append(player)
      }
    }
    if clips.isEmpty {
      let locale = chinese ? "zh-CN" : "en-US"
      let installed = AVSpeechSynthesisVoice.speechVoices().filter {
        $0.language == locale && $0.quality != .default &&
          !$0.voiceTraits.contains(.isNoveltyVoice) && !$0.voiceTraits.contains(.isPersonalVoice)
      }
      voice = installed.sorted {
        if $0.quality != $1.quality { return $0.quality.rawValue > $1.quality.rawValue }
        if $0.gender != $1.gender { return $0.gender == .male }
        return $0.identifier < $1.identifier
      }.first ?? AVSpeechSynthesisVoice(language: locale)
      speaker.delegate = self
    }
  }

  func play() {
    guard !cancelled, lines.indices.contains(index) else { return }
    let line = lines[index]
    if !clips.isEmpty {
      let player = clips[index]
      active = player
      guard player.play() else { finish?(false); return }
      tracking = Task { [weak self, weak player] in
        while !Task.isCancelled {
          guard let player, self?.active === player else { return }
          player.updateMeters()
          let level = max(0, min(1, (player.averagePower(forChannel: 0) + 45) / 38))
          self?.mark(player.currentTime / player.duration, level)
          do { try await Task.sleep(for: .milliseconds(80)) } catch { return }
        }
      }
    } else {
      let item = AVSpeechUtterance(string: line.say)
      item.voice = voice
      // Keep the numbers unhurried. Give a short acknowledgement a lighter
      // attack, then settle back to the same pitch and voice.
      let (pace, pitch): (Float, Float) = switch line.tone {
      case .ack: (0.989, 1.00)
      case .detail: (0.944, 0.985)
      case .guide: (0.958, 0.978)
      case .quote: (0.90, 0.97)
      case .caution: (0.932, 0.965)
      case .question: (0.945, 1.005)
      }
      item.rate = AVSpeechUtteranceDefaultSpeechRate * pace * (slow ? 0.88 : 1)
      item.pitchMultiplier = pitch
      utterance = item
      speaker.speak(item)
    }
  }

  func duck() {
    guard let player = active else { return }
    restore?.cancel()
    player.setVolume(0.23, fadeDuration: 0.045)
    restore = Task { [weak player] in
      do { try await Task.sleep(for: .milliseconds(380)) } catch { return }
      player?.setVolume(1, fadeDuration: 0.16)
    }
  }

  private func mark(_ fraction: Double, _ level: Float) {
    let line = lines[index]
    // Include a small margin for recognizer timing, never a future sentence.
    let end = min(line.say.count, Int(ceil(Double(line.say.count) * fraction)) + 3)
    progress?(line.position(fraction), completed + line.say.prefix(end), level)
  }

  private func advance(_ success: Bool) {
    guard !cancelled else { return }
    tracking?.cancel()
    restore?.cancel()
    active = nil
    utterance = nil
    let line = lines[index]
    completed += line.say
    index += 1
    guard success, index < lines.count else { finish?(success); return }
    let gap = line.pause + (slow ? 85 : 0)
    nextLine = Task { [weak self] in
      do { try await Task.sleep(for: .milliseconds(gap)) } catch { return }
      self?.play()
    }
  }

  func cancel() {
    cancelled = true
    progress = nil
    finish = nil
    nextLine?.cancel()
    tracking?.cancel()
    restore?.cancel()
    utterance = nil
    active?.stop()
    active = nil
    speaker.stopSpeaking(at: .immediate)
  }

  nonisolated func audioPlayerDidFinishPlaying(_ player: AVAudioPlayer, successfully flag: Bool) {
    let key = ObjectIdentifier(player)
    Task { @MainActor [weak self] in
      guard let self, let active, ObjectIdentifier(active) == key else { return }
      advance(flag)
    }
  }

  nonisolated func audioPlayerDecodeErrorDidOccur(_ player: AVAudioPlayer, error: Error?) {
    audioPlayerDidFinishPlaying(player, successfully: false)
  }

  nonisolated func speechSynthesizer(_ synthesizer: AVSpeechSynthesizer,
      willSpeakRangeOfSpeechString range: NSRange, utterance: AVSpeechUtterance) {
    let key = ObjectIdentifier(utterance)
    Task { @MainActor [weak self] in
      guard let self, let item = self.utterance, ObjectIdentifier(item) == key else { return }
      let fraction = Double(range.location) / Double(max(1, item.speechString.utf16.count))
      mark(fraction, 0.33)
    }
  }

  nonisolated func speechSynthesizer(_ synthesizer: AVSpeechSynthesizer, didFinish utterance: AVSpeechUtterance) {
    let key = ObjectIdentifier(utterance)
    Task { @MainActor [weak self] in
      guard let self, let item = self.utterance, ObjectIdentifier(item) == key else { return }
      advance(true)
    }
  }
}
