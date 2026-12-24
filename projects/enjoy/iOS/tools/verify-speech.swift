// Run on macOS against a built app. Decodes every embedded phrase without
// opening the microphone, contacting a service or playing sound.
import AVFoundation
import Foundation

enum AuditFailure: Error {
  case missingApp, invalidManifest, invalidAudio(String)
}

func audit() throws {
  guard CommandLine.arguments.count == 2 else { throw AuditFailure.missingApp }
  let folder = URL(fileURLWithPath: CommandLine.arguments[1]).appendingPathComponent("V2/speech")
  let index = try JSONDecoder().decode([String: String].self,
    from: Data(contentsOf: folder.appendingPathComponent("index.json")))
  let files = try FileManager.default.contentsOfDirectory(atPath: folder.path)
    .filter { $0.hasSuffix(".m4a") }.map { String($0.dropLast(4)) }
  guard !index.isEmpty, Set(files) == Set(index.values), files.count == index.count else {
    throw AuditFailure.invalidManifest
  }
  var total = 0.0
  var minDuration = Double.infinity
  var maxDuration = 0.0
  for (sentence, stem) in index {
    guard !sentence.isEmpty, !stem.contains("/"), !stem.contains("..") else { throw AuditFailure.invalidManifest }
    let seconds = try autoreleasepool { () -> Double in
      let url = folder.appendingPathComponent(stem).appendingPathExtension("m4a")
      let file = try AVAudioFile(forReading: url)
      let rate = file.processingFormat.sampleRate
      let time = Double(file.length) / rate
      guard rate >= 24_000, file.processingFormat.channelCount == 1, (0.25...15).contains(time),
            let audio = AVAudioPCMBuffer(pcmFormat: file.processingFormat, frameCapacity: AVAudioFrameCount(file.length))
      else { throw AuditFailure.invalidAudio(stem) }
      try file.read(into: audio)
      guard let samples = audio.floatChannelData?[0], Double(audio.frameLength) / rate >= time - 0.1 else {
        throw AuditFailure.invalidAudio(stem)
      }
      var energy = 0.0
      var peak: Float = 0
      for i in 0..<Int(audio.frameLength) {
        let sample = samples[i]
        peak = max(peak, abs(sample))
        energy += Double(sample * sample)
      }
      guard energy.isFinite, energy / Double(audio.frameLength) > 0.00001, peak > 0.05, peak < 1 else {
        throw AuditFailure.invalidAudio(stem)
      }
      return time
    }
    total += seconds
    minDuration = min(minDuration, seconds)
    maxDuration = max(maxDuration, seconds)
  }
  print("Decoded \(index.count) local phrases, \(Int(total)) seconds. Range \(minDuration) to \(maxDuration) s.")
}

do { try audit() }
catch {
  FileHandle.standardError.write(Data("Speech audit failed. \(error)\n".utf8))
  exit(1)
}
