import SwiftUI

struct LoginView: View {
    @State private var viewModel: LoginViewModel
    private let hint: String?

    init(session: AuthSession, hint: String?) {
        _viewModel = State(initialValue: LoginViewModel(session: session))
        self.hint = hint
    }

    var body: some View {
        NavigationStack {
            Form {
                Section {
                    TextField(text: $viewModel.email) { Text("Email", bundle: .module) }
                        .textContentType(.username)
                        .keyboardType(.emailAddress)
                        .textInputAutocapitalization(.never)
                        .autocorrectionDisabled()
                        .accessibilityIdentifier("login.email")
                    SecureField(text: $viewModel.password) { Text("Password", bundle: .module) }
                        .textContentType(.password)
                        .accessibilityIdentifier("login.password")
                        .onSubmit { Task { await viewModel.submit() } }
                } footer: {
                    if let hint { Text(hint) }
                }
                if let error = viewModel.errorMessage {
                    Section {
                        Label(error, systemImage: "exclamationmark.circle")
                            .foregroundStyle(.red)
                            .accessibilityIdentifier("login.error")
                    }
                }
                Section {
                    Button {
                        Task { await viewModel.submit() }
                    } label: {
                        HStack {
                            Text("Sign In", bundle: .module)
                            if viewModel.isSubmitting { Spacer(); ProgressView() }
                        }
                    }
                    .disabled(!viewModel.canSubmit)
                    .accessibilityIdentifier("login.submit")
                }
            }
            .frame(maxWidth: 520)
            .frame(maxWidth: .infinity)
            .navigationTitle(Text("Sign In", bundle: .module))
        }
    }
}
