// swift-tools-version: 5.9
import PackageDescription

let package = Package(
  name: "MealCore", platforms: [.macOS(.v13), .iOS(.v16)],
  products: [.library(name: "MealCore", targets: ["MealCore"])],
  targets: [
    .target(name: "MealCore"), .testTarget(name: "MealCoreTests", dependencies: ["MealCore"]),
  ])
