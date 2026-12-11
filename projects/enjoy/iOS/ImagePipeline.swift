import ImageIO
import UIKit
import UniformTypeIdentifiers

enum ImagePipeline {
  enum Failure: Error { case invalid }
  // Decode at the destination size, including EXIF rotation and mirrored orientations.
  // Re-encoding the pixels discards the source metadata, including GPS coordinates.
  static func thumbnail(_ data: Data, limit: Int) throws -> CGImage {
    guard (1...4096).contains(limit),
      let source = CGImageSourceCreateWithData(
        data as CFData, [kCGImageSourceShouldCache: false] as CFDictionary),
      let image = CGImageSourceCreateThumbnailAtIndex(
        source, 0,
        [
          kCGImageSourceCreateThumbnailFromImageAlways: true,
          kCGImageSourceCreateThumbnailWithTransform: true,
          kCGImageSourceThumbnailMaxPixelSize: limit,
          kCGImageSourceShouldCacheImmediately: true,
        ] as CFDictionary)
    else { throw Failure.invalid }
    return image
  }
  static func jpeg(_ bytes: String, limit: Int, quality: Double) throws -> String {
    guard let data = Data(base64Encoded: bytes), (0...1).contains(quality) else {
      throw Failure.invalid
    }
    let image = try thumbnail(data, limit: limit)
    let output = NSMutableData()
    guard
      let dest = CGImageDestinationCreateWithData(
        output, UTType.jpeg.identifier as CFString, 1, nil)
    else { throw Failure.invalid }
    CGImageDestinationAddImage(
      dest, image, [kCGImageDestinationLossyCompressionQuality: quality] as CFDictionary)
    guard CGImageDestinationFinalize(dest) else { throw Failure.invalid }
    return "data:image/jpeg;base64," + (output as Data).base64EncodedString()
  }
  static func cardPhoto(_ source: String) throws -> CGImage? {
    if source.isEmpty { return nil }
    let data: Data
    if source.hasPrefix("data:image/"), let comma = source.firstIndex(of: ","),
      let bytes = Data(base64Encoded: String(source[source.index(after: comma)...]))
    {
      data = bytes
    } else if let i = Int(source), (0..<8).contains(i),
      let url = Bundle.main.url(forResource: String(i), withExtension: "jpg")
    {
      data = try Data(contentsOf: url)
    } else {
      throw Failure.invalid
    }
    return try thumbnail(data, limit: 1864)
  }
  static func card(title: String, subtitle: String, dishes: [String], photo: CGImage?) throws
    -> String
  {
    let size = CGSize(width: 1080, height: 1350)
    let format = UIGraphicsImageRendererFormat()
    format.scale = 1
    format.opaque = true
    let image = UIGraphicsImageRenderer(size: size, format: format).image { renderer in
      let ctx = renderer.cgContext
      UIColor(red: 248 / 255, green: 248 / 255, blue: 247 / 255, alpha: 1).setFill()
      ctx.fill(CGRect(origin: .zero, size: size))
      let ink = UIColor(white: 21 / 255, alpha: 1)
      func line(
        _ text: String, _ baseline: CGFloat, _ points: CGFloat, _ bold: Bool = false,
        _ color: UIColor? = nil
      ) {
        let font = UIFont.systemFont(ofSize: points, weight: bold ? .bold : .regular)
        let label = NSAttributedString(
          string: text.replacingOccurrences(of: "\n", with: " "),
          attributes: [.font: font, .foregroundColor: color ?? ink])
        ctx.saveGState()
        ctx.translateBy(x: 74, y: baseline - font.ascender)
        ctx.scaleBy(x: min(1, 930 / max(1, label.size().width)), y: 1)
        label.draw(at: .zero)
        ctx.restoreGState()
      }
      line("ENJOY", 105, 48, true)
      if let photo {
        let box = CGRect(x: 74, y: 165, width: 932, height: 580)
        let scale = max(box.width / CGFloat(photo.width), box.height / CGFloat(photo.height))
        let w = CGFloat(photo.width) * scale
        let h = CGFloat(photo.height) * scale
        ctx.saveGState()
        ctx.clip(to: box)
        UIImage(cgImage: photo).draw(
          in: CGRect(x: box.midX - w / 2, y: box.midY - h / 2, width: w, height: h))
        ctx.restoreGState()
      }
      let offset: CGFloat = photo == nil ? 0 : 585
      line(title, 270 + offset, 62, true)
      line(
        subtitle, 340 + offset, 36, false,
        UIColor(red: 36 / 255, green: 71 / 255, blue: 208 / 255, alpha: 1))
      for (i, name) in dishes.prefix(5).enumerated() {
        line(name, 435 + offset + CGFloat(i * 57), 36)
      }
    }
    guard let bytes = image.pngData() else { throw Failure.invalid }
    return "data:image/png;base64," + bytes.base64EncodedString()
  }
}
