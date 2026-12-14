import Testing
@testable import FeatureAuth

private actor StubAuthService: AuthService {
    var user: AuthUser?
    var signInResult: Result<AuthUser, AuthError>
    var signOutError: AuthError?

    init(user: AuthUser? = nil, signIn: Result<AuthUser, AuthError> = .failure(.invalidCredentials), signOutError: AuthError? = nil) {
        self.user = user
        self.signInResult = signIn
        self.signOutError = signOutError
    }

    func currentUser() async -> AuthUser? { user }
    func signIn(email: String, password: String) async throws(AuthError) -> AuthUser { try signInResult.get() }
    func signOut() async throws(AuthError) { if let signOutError { throw signOutError } }
}

private let alice = AuthUser(id: "1", email: "alice@example.com", displayName: "Alice")

@Suite struct DummyAuthServiceTests {
    @Test func acceptsDemoAccountIgnoringEmailCaseAndSpaces() async throws {
        let service = DummyAuthService(latency: .zero)
        let user = try await service.signIn(email: "  Demo@Example.com ", password: DummyAuthService.demoPassword)
        #expect(user.email == DummyAuthService.demoEmail)
        #expect(await service.currentUser() == user)
    }

    @Test(arguments: [("demo@example.com", "wrong-pass"), ("other@example.com", "password123")])
    func rejectsWrongCredentials(email: String, password: String) async {
        let service = DummyAuthService(latency: .zero)
        await #expect(throws: AuthError.invalidCredentials) { try await service.signIn(email: email, password: password) }
        #expect(await service.currentUser() == nil)
    }

    @Test func signOutClearsSession() async throws {
        let service = DummyAuthService(latency: .zero)
        _ = try await service.signIn(email: DummyAuthService.demoEmail, password: DummyAuthService.demoPassword)
        try await service.signOut()
        #expect(await service.currentUser() == nil)
    }
}

@Suite struct CredentialsCheckTests {
    @Test(arguments: ["", "demo", "demo@", "@example.com", "a b@example.com", "demo@example"])
    func rejectsInvalidEmail(email: String) {
        #expect(CredentialsCheck.problem(email: email, password: "password123") == .invalidEmail)
    }

    @Test func rejectsShortPassword() {
        #expect(CredentialsCheck.problem(email: "a@b.co", password: "12345") == .passwordTooShort)
    }

    @Test func acceptsValidInput() {
        #expect(CredentialsCheck.problem(email: " a@b.co ", password: "123456") == nil)
    }
}

@MainActor
@Suite struct AuthSessionTests {
    @Test func restoresSignedOutAndSignedIn() async {
        let signedOut = AuthSession(service: StubAuthService())
        await signedOut.restore()
        #expect(signedOut.state == .signedOut)

        let signedIn = AuthSession(service: StubAuthService(user: alice))
        await signedIn.restore()
        #expect(signedIn.state == .signedIn(alice))
        #expect(signedIn.user == alice)
    }

    @Test func signInThenSignOut() async throws {
        let session = AuthSession(service: StubAuthService(signIn: .success(alice)))
        await session.restore()
        try await session.signIn(email: alice.email, password: "secret1")
        #expect(session.state == .signedIn(alice))
        try await session.signOut()
        #expect(session.state == .signedOut)
    }

    @Test func failedSignInStaysSignedOut() async {
        let session = AuthSession(service: StubAuthService(signIn: .failure(.network("offline"))))
        await session.restore()
        await #expect(throws: AuthError.network("offline")) { try await session.signIn(email: "a@b.co", password: "secret1") }
        #expect(session.state == .signedOut)
    }

    @Test func failedSignOutStaysSignedIn() async {
        let session = AuthSession(service: StubAuthService(user: alice, signOutError: .network("offline")))
        await session.restore()
        await #expect(throws: AuthError.network("offline")) { try await session.signOut() }
        #expect(session.state == .signedIn(alice))
    }
}

@MainActor
@Suite struct LoginViewModelTests {
    private func model(_ service: StubAuthService) async -> (LoginViewModel, AuthSession) {
        let session = AuthSession(service: service)
        await session.restore()
        return (LoginViewModel(session: session), session)
    }

    @Test func validatesBeforeCallingProvider() async {
        let (viewModel, session) = await model(StubAuthService(signIn: .success(alice)))
        viewModel.email = "not-an-email"
        viewModel.password = "secret1"
        await viewModel.submit()
        #expect(viewModel.errorMessage == LoginViewModel.message(for: .invalidEmail))
        #expect(session.state == .signedOut)
    }

    @Test func showsProviderError() async {
        let (viewModel, session) = await model(StubAuthService(signIn: .failure(.invalidCredentials)))
        viewModel.email = "a@b.co"
        viewModel.password = "wrong-pass"
        await viewModel.submit()
        #expect(viewModel.errorMessage == LoginViewModel.message(for: AuthError.invalidCredentials))
        #expect(!viewModel.isSubmitting)
        #expect(session.state == .signedOut)
    }

    @Test func signsInAndClearsPassword() async {
        let (viewModel, session) = await model(StubAuthService(signIn: .success(alice)))
        viewModel.email = alice.email
        viewModel.password = "secret1"
        #expect(viewModel.canSubmit)
        await viewModel.submit()
        #expect(viewModel.errorMessage == nil)
        #expect(viewModel.password.isEmpty)
        #expect(session.state == .signedIn(alice))
    }

    @Test func cannotSubmitEmptyFields() async {
        let (viewModel, _) = await model(StubAuthService())
        #expect(!viewModel.canSubmit)
    }
}
