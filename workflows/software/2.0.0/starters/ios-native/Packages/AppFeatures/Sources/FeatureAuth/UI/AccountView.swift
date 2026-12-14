import SwiftUI

struct AccountView: View {
    let session: AuthSession
    @State private var isSigningOut = false
    @State private var errorMessage: String?

    var body: some View {
        Form {
            if let user = session.user {
                Section {
                    LabeledContent { Text(user.displayName) } label: { Text("Name", bundle: .module) }
                    LabeledContent { Text(user.email) } label: { Text("Email", bundle: .module) }
                        .accessibilityIdentifier("account.email")
                }
            }
            Section {
                Button(role: .destructive) {
                    isSigningOut = true
                    Task {
                        do {
                            try await session.signOut()
                        } catch {
                            errorMessage = (error as? AuthError).map(LoginViewModel.message) ?? error.localizedDescription
                        }
                        isSigningOut = false
                    }
                } label: {
                    Text("Sign Out", bundle: .module)
                }
                .disabled(isSigningOut)
                .accessibilityIdentifier("account.signOut")
            }
        }
        .navigationTitle(Text("Account", bundle: .module))
        .alert(
            Text("Couldn't sign out", bundle: .module),
            isPresented: Binding(get: { errorMessage != nil }, set: { if !$0 { errorMessage = nil } })
        ) {
            Button { } label: { Text("OK", bundle: .module) }
        } message: {
            Text(errorMessage ?? "")
        }
    }
}
