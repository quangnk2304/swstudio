import Foundation
import Observation

@MainActor
@Observable
public final class LoginViewModel {
    public var email = ""
    public var password = ""
    public private(set) var isSubmitting = false
    public private(set) var errorMessage: String?

    private let session: AuthSession

    public init(session: AuthSession) {
        self.session = session
    }

    public var canSubmit: Bool { !isSubmitting && !email.isEmpty && !password.isEmpty }

    public func submit() async {
        errorMessage = nil
        if let problem = CredentialsCheck.problem(email: email, password: password) {
            errorMessage = Self.message(for: problem)
            return
        }
        isSubmitting = true
        defer { isSubmitting = false }
        do {
            try await session.signIn(email: email, password: password)
            password = ""
        } catch {
            errorMessage = Self.message(for: error)
        }
    }

    static func message(for problem: CredentialsCheck) -> String {
        switch problem {
        case .invalidEmail: String(localized: "Enter a valid email address.", bundle: .module)
        case .passwordTooShort:
            String(localized: "Password must be at least \(CredentialsCheck.minimumPasswordLength) characters.", bundle: .module)
        }
    }

    static func message(for error: AuthError) -> String {
        switch error {
        case .invalidCredentials: String(localized: "Incorrect email or password.", bundle: .module)
        case .network: String(localized: "Can't reach the server. Check your connection and try again.", bundle: .module)
        case .unknown(let detail): detail
        }
    }
}
