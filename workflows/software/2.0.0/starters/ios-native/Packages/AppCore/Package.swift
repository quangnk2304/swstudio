// swift-tools-version: 6.4
import PackageDescription

let package = Package(
    name: "AppCore",
    defaultLocalization: "en",
    platforms: [.iOS(.v17)],
    products: [
        .library(name: "CoreConfig", targets: ["CoreConfig"]),
        .library(name: "CoreNetworking", targets: ["CoreNetworking"]),
        .library(name: "CoreUI", targets: ["CoreUI"]),
    ],
    dependencies: [
        .package(url: "https://github.com/Alamofire/Alamofire.git", .upToNextMinor(from: "5.12.2")),
    ],
    targets: [
        .target(name: "CoreConfig"),
        .target(name: "CoreNetworking", dependencies: [.product(name: "Alamofire", package: "Alamofire")]),
        .target(name: "CoreUI", resources: [.process("Resources")]),
        .testTarget(name: "CoreConfigTests", dependencies: ["CoreConfig"]),
        .testTarget(name: "CoreNetworkingTests", dependencies: ["CoreNetworking"]),
    ]
)
