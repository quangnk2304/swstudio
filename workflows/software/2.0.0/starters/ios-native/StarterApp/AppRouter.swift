import Observation

enum AppRoute: Hashable {
    case home
    case feature(String)
    case settings
}

/// Cross-feature navigation only. Features never navigate to each other directly.
@MainActor
@Observable
final class AppRouter {
    var selection: AppRoute?

    func open(_ route: AppRoute) {
        selection = route
    }
}
