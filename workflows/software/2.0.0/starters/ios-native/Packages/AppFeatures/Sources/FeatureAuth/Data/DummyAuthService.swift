import Foundation

/// Template-only provider: accepts one demo account, keeps the session in memory (signed out on relaunch).
/// Replace it in `AppContainer` with a real provider; nothing else changes.
public actor DummyAuthService: AuthService {
    public static let demoEmail = "demo@example.com"
    public static let demoPassword = "password123"

    private var user: AuthUser?
    private let latency: Duration

    public init(latency: Duration = .milliseconds(400)) {
        self.latency = latency
    }

    public func currentUser() async -> AuthUser? { user }

    public func signIn(email: String, password: String) async throws(AuthError) -> AuthUser {
        try? await Task.sleep(for: latency)
        let email = email.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
        guard email == Self.demoEmail, password == Self.demoPassword else { throw .invalidCredentials }
        let signedIn = AuthUser(id: "demo-user", email: email, displayName: "Demo User")
        user = signedIn
        return signedIn
    }

    public func signOut() async throws(AuthError) {
        user = nil
    }
}
