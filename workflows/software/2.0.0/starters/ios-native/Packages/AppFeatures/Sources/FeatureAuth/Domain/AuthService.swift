import Foundation

public enum AuthError: Error, Equatable, Sendable {
    case invalidCredentials
    case network(String)
    case unknown(String)
}

/// Authentication provider contract. Implementations: `DummyAuthService` (template), and later e.g.
/// `RemoteAuthService` (your backend through `HTTPClient`, token in Keychain) or `FirebaseAuthService`
/// (FirebaseAuth SDK in a separate integration package). See "Auth" in AI/architecture.md.
public protocol AuthService: Sendable {
    /// The signed-in user restored from the provider's own session storage, or nil.
    func currentUser() async -> AuthUser?
    func signIn(email: String, password: String) async throws(AuthError) -> AuthUser
    func signOut() async throws(AuthError)
}

/// Client-side input checks before calling the provider. The provider stays the authority.
public enum CredentialsCheck: Equatable, Sendable {
    case invalidEmail
    case passwordTooShort

    public static let minimumPasswordLength = 6

    public static func problem(email: String, password: String) -> CredentialsCheck? {
        let email = email.trimmingCharacters(in: .whitespacesAndNewlines)
        guard email.wholeMatch(of: /[^@\s]+@[^@\s]+\.[^@\s]+/) != nil else { return .invalidEmail }
        guard password.count >= minimumPasswordLength else { return .passwordTooShort }
        return nil
    }
}
