import Observation

/// App-wide authentication state, shared by the login gate and the Account screen.
@MainActor
@Observable
public final class AuthSession {
    public enum State: Equatable {
        case checking
        case signedOut
        case signedIn(AuthUser)
    }

    public private(set) var state: State = .checking
    private let service: any AuthService

    public init(service: any AuthService) {
        self.service = service
    }

    public var user: AuthUser? {
        if case .signedIn(let user) = state { user } else { nil }
    }

    public func restore() async {
        state = await service.currentUser().map(State.signedIn) ?? .signedOut
    }

    public func signIn(email: String, password: String) async throws(AuthError) {
        state = .signedIn(try await service.signIn(email: email, password: password))
    }

    /// Stays signed in if the provider fails, so the user can retry.
    public func signOut() async throws(AuthError) {
        try await service.signOut()
        state = .signedOut
    }
}
