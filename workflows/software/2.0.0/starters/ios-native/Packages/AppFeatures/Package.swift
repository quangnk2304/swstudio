// swift-tools-version: 6.4
import PackageDescription

/// One entry per feature: target `Feature<Name>` in Sources/, tests `Feature<Name>Tests` in Tests/.
/// Scripts/create-feature.sh and Scripts/remove-feature.sh edit only the generated block.
let features: [String] = [
    // BEGIN GENERATED FEATURES
    "Home",
    "Settings",
    "Example",
    "Auth",
    // END GENERATED FEATURES
]

let package = Package(
    name: "AppFeatures",
    defaultLocalization: "en",
    platforms: [.iOS(.v17)],
    products: [
        .library(name: "AppFeatures", targets: features.map { "Feature\($0)" }),
    ],
    dependencies: [
        .package(path: "../AppCore"),
    ],
    targets: features.flatMap { name -> [Target] in
        [
            .target(
                name: "Feature\(name)",
                dependencies: [
                    .product(name: "CoreUI", package: "AppCore"),
                    .product(name: "CoreNetworking", package: "AppCore"),
                ],
                resources: [.process("Resources")]
            ),
            .testTarget(name: "Feature\(name)Tests", dependencies: [.target(name: "Feature\(name)")]),
        ]
    }
)
