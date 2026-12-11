import ImagePlayground
import ImageIO
import Foundation
import MapKit
import Translation
import Vision

func output(_ value: Any) {
  guard let data = try? JSONSerialization.data(withJSONObject: value) else { exit(1) }
  FileHandle.standardOutput.write(data)
  exit(0)
}
func photoCoordinates(_ data: Data) -> [String: Double] {
  guard let source = CGImageSourceCreateWithData(data as CFData, nil),
    let properties = CGImageSourceCopyPropertiesAtIndex(source, 0, nil) as? [String: Any],
    let gps = properties[kCGImagePropertyGPSDictionary as String] as? [String: Any],
    let lat = gps["Latitude"] as? Double, (0...90).contains(lat),
    let lon = gps["Longitude"] as? Double, (0...180).contains(lon),
    let ns = gps["LatitudeRef"] as? String, ["N","S"].contains(ns),
    let ew = gps["LongitudeRef"] as? String, ["E","W"].contains(ew)
  else { return [:] }
  return ["lat": ns == "S" ? -lat : lat, "lon": ew == "W" ? -lon : lon]
}
let args = CommandLine.arguments
if args[1] == "coordinates" { output(photoCoordinates(FileHandle.standardInput.readDataToEndOfFile())) }
if args[1] == "illustrate" {
  if #available(macOS 15.4, *) {
    Task {
      do { output(["jpeg": try await dishIllustration(args[2])]) }
      catch { exit(1) }
    }
    RunLoop.main.run()
  }
  exit(1)
}
if args[1] == "translate" {
  if #available(macOS 26.0, *) {
    Task {
      let source = Locale.Language(identifier: args[2])
      let target = Locale.Language(identifier: args.count > 3 ? args[3] : "zh-Hans")
      guard await LanguageAvailability().status(from: source, to: target) == .installed else {
        exit(1)
      }
      do {
        let session = TranslationSession(installedSource: source, target: target)
        let lines = try JSONDecoder().decode(
          [String].self, from: FileHandle.standardInput.readDataToEndOfFile())
        var translated = [String]()
        for line in lines { translated.append(try await session.translate(line).targetText) }
        output(translated)
      } catch { exit(1) }
    }
    RunLoop.main.run()
  }
  exit(1)
}

if args[1] == "read" {
  let data = FileHandle.standardInput.readDataToEndOfFile()
  let request = VNRecognizeTextRequest()
  request.recognitionLevel = .accurate
  request.automaticallyDetectsLanguage = true
  request.recognitionLanguages = [
    "en-US", "zh-Hans", "zh-Hant", "ja-JP", "fr-FR", "es-ES", "it-IT", "de-DE",
  ]
  do {
    try VNImageRequestHandler(data: data).perform([request])
    output(
      (request.results ?? []).compactMap { item -> [String: Any]? in
        guard let match = item.topCandidates(1).first else { return nil }
        return [
          "text": match.string, "confidence": match.confidence, "x": item.boundingBox.minX,
          "y": item.boundingBox.midY, "height": item.boundingBox.height,
        ]
      })
  } catch { exit(1) }
}
let request = MKLocalSearch.Request()
request.naturalLanguageQuery = args[2]
request.resultTypes = .pointOfInterest
request.pointOfInterestFilter = MKPointOfInterestFilter(including: [.restaurant, .cafe, .bakery])
if args.count == 5, let lat = Double(args[3]), let lon = Double(args[4]) {
  request.region = MKCoordinateRegion(
    center: CLLocationCoordinate2D(latitude: lat, longitude: lon), latitudinalMeters: 4000,
    longitudinalMeters: 4000)
}
let search = MKLocalSearch(request: request)
search.start { result, error in
  guard let result = result else { exit(1) }
  output(
    result.mapItems.map { item -> [String: Any] in
      [
        "name": item.name ?? "", "address": item.placemark.title ?? "",
        "city": item.placemark.locality ?? "", "lat": item.placemark.coordinate.latitude,
        "lon": item.placemark.coordinate.longitude, "phone": item.phoneNumber ?? "",
        "url": item.url?.absoluteString ?? "",
      ]
    })
}
RunLoop.main.run()

@available(iOS 18.4, macOS 15.4, *)
func dishIllustration(_ dish: String) async throws -> String {
  let creator = try await ImageCreator()
  let prompt = "Food illustration, a single serving of " + String(dish.prefix(180)) + ", on a plain table, no lettering"
  for try await image in creator.images(for: [.text(prompt)], style: .illustration, limit: 1) {
    let data = NSMutableData()
    guard let dest = CGImageDestinationCreateWithData(data, "public.jpeg" as CFString, 1, nil) else {
      throw URLError(.cannotCreateFile)
    }
    CGImageDestinationAddImage(dest, image.cgImage, [kCGImageDestinationLossyCompressionQuality: 0.78] as CFDictionary)
    guard CGImageDestinationFinalize(dest) else { throw URLError(.cannotCreateFile) }
    return data.base64EncodedString()
  }
  throw URLError(.resourceUnavailable)
}
