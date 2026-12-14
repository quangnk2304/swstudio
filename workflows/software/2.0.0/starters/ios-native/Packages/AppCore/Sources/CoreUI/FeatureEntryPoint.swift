import SwiftUI

/// What the app needs to show a flag-gated feature. Implemented by each feature module,
/// registered explicitly in the app's `AppContainer`.
@MainActor
public protocol FeatureEntryPoint {
    /// Stable identifier, also used for navigation and accessibility identifiers.
    var id: String { get }
    var title: String { get }
    var systemImage: String { get }
    func makeRootView() -> AnyView
}
