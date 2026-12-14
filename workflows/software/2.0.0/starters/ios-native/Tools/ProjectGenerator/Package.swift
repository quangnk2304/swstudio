// swift-tools-version: 6.4
import PackageDescription

// Template-only tool: excluded from generated projects. Tested with `swift test` (macOS).
let package = Package(
    name: "ProjectGenerator",
    platforms: [.macOS(.v14)],
    targets: [
        .target(name: "ProjectGeneratorCore"),
        .executableTarget(name: "create-project", dependencies: ["ProjectGeneratorCore"]),
        .testTarget(name: "ProjectGeneratorCoreTests", dependencies: ["ProjectGeneratorCore"]),
    ]
)
