import CoreUI
import SwiftUI

/// Login/logout sample. The app wraps its content with `gate(_:)` when the `auth` flag is on;
/// the sidebar entry is the Account screen (user info + sign out).
public struct AuthFeature: FeatureEntryPoint {
    public let id = "auth"
    public let systemImage = "person.crop.circle"
    public var title: String { String(localized: "Account", bundle: .module) }

    public let session: AuthSession
    private let loginHint: String?

    /// - Parameter loginHint: optional footer on the login screen, e.g. demo credentials.
    public init(service: any AuthService, loginHint: String? = nil) {
        session = AuthSession(service: service)
        self.loginHint = loginHint
    }

    public func makeRootView() -> AnyView {
        AnyView(AccountView(session: session))
    }

    /// Requires sign-in before showing `content`.
    public func gate(_ content: some View) -> some View {
        AuthGate(session: session, hint: loginHint, content: content)
    }
}

extension DummyAuthService {
    /// Login screen footer for the dummy provider.
    public static var loginHint: String {
        String(localized: "Demo account: \(demoEmail) / \(demoPassword)", bundle: .module)
    }
}
