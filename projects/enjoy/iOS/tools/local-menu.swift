// Used only by the loopback launcher. Accepts input on stdin and never saves a photo.
import Foundation
import ImageIO

@main struct LocalMenuCLI {
  @MainActor static func main() async {
    do {
      let data = FileHandle.standardInput.readDataToEndOfFile()
      guard data.count <= 5_250_000 else { exit(1) }
      let output: Any
      switch CommandLine.arguments.dropFirst().first {
      case "read":
        guard let image = CGImageSourceCreateWithData(data as CFData, nil),
              CGImageSourceGetCount(image) == 1,
              CGImageSourceGetType(image) as String? == "public.jpeg",
              let metadata = CGImageSourceCopyPropertiesAtIndex(image, 0, nil) as? [String:Any],
              let w = metadata[kCGImagePropertyPixelWidth as String] as? Int, (1...2400).contains(w),
              let h = metadata[kCGImagePropertyPixelHeight as String] as? Int, (1...2400).contains(h)
        else { exit(1) }
        output = try menuObservations(data)
      case "translateMenu":
        guard data.count <= 60_000, let request = try JSONSerialization.jsonObject(with: data) as? [String:Any] else { exit(1) }
        if #available(macOS 26, *) { output = try await translateMenu(request) }
        else { output = ["installed":false] }
      default: exit(1)
      }
      FileHandle.standardOutput.write(try JSONSerialization.data(withJSONObject: output))
    } catch { exit(1) }
  }
}
