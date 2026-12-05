// Run from iOS with swift BrandAssets/Mark.swift. All sizes share the same silhouette.
import AppKit

func render(_ pixels: Int, rounded: Bool, file: String) throws {
  let alpha: CGImageAlphaInfo = rounded ? .premultipliedLast : .noneSkipLast
  let c = CGContext(data: nil, width: pixels, height: pixels, bitsPerComponent: 8,
    bytesPerRow: 0, space: CGColorSpace(name: CGColorSpace.sRGB)!, bitmapInfo: alpha.rawValue)!
  let source = try String(contentsOfFile: "BrandAssets/GuanCang.svg", encoding: .utf8)
  let svg = rounded ? source : source.replacingOccurrences(of: "rx=\"23\"", with: "rx=\"0\"")
  guard let mark = NSImage(data: Data(svg.utf8)) else { fatalError("Cannot read logo") }
  NSGraphicsContext.saveGraphicsState()
  NSGraphicsContext.current = NSGraphicsContext(cgContext: c, flipped: false)
  mark.draw(in: NSRect(x: 0, y: 0, width: pixels, height: pixels))
  NSGraphicsContext.restoreGraphicsState()
  let bitmap = NSBitmapImageRep(cgImage: c.makeImage()!)
  try bitmap.representation(using: .png, properties: [:])!.write(to: URL(fileURLWithPath: file))
}
let assets = "Assets.xcassets/"
try render(1024, rounded: false, file: assets + "AppIcon.appiconset/Icon.png")
for scale in 1...3 {
  try render(84 * scale, rounded: true, file: assets + "OpeningMark.imageset/eye\(scale).png")
}
