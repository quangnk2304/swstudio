import SwiftUI

/// Shows the login screen until the session is signed in, then `content`.
struct AuthGate<Content: View>: View {
    let session: AuthSession
    let hint: String?
    let content: Content

    var body: some View {
        switch session.state {
        case .checking:
            ProgressView()
                .task { await session.restore() }
        case .signedOut:
            LoginView(session: session, hint: hint)
        case .signedIn:
            content
        }
    }
}
