import SwiftUI

/// Renders loading, error, empty and loaded states with system components.
public struct LoadStateView<Value: Sendable, Content: View>: View {
    private let state: LoadState<Value>
    private let emptyTitle: Text
    private let emptySystemImage: String
    private let isEmpty: (Value) -> Bool
    private let retry: (() -> Void)?
    private let content: (Value) -> Content

    public init(
        _ state: LoadState<Value>,
        emptyTitle: Text,
        emptySystemImage: String = "tray",
        isEmpty: @escaping (Value) -> Bool,
        retry: (() -> Void)? = nil,
        @ViewBuilder content: @escaping (Value) -> Content
    ) {
        self.state = state
        self.emptyTitle = emptyTitle
        self.emptySystemImage = emptySystemImage
        self.isEmpty = isEmpty
        self.retry = retry
        self.content = content
    }

    public var body: some View {
        switch state {
        case .idle, .loading:
            ProgressView()
                .frame(maxWidth: .infinity, maxHeight: .infinity)
        case .failed(let message):
            ContentUnavailableView {
                Label { Text("Something went wrong", bundle: .module) } icon: { Image(systemName: "exclamationmark.triangle") }
            } description: {
                Text(message)
            } actions: {
                if let retry {
                    Button(action: retry) { Text("Try Again", bundle: .module) }
                        .accessibilityIdentifier("loadState.retry")
                }
            }
        case .loaded(let value) where isEmpty(value):
            ContentUnavailableView {
                Label { emptyTitle } icon: { Image(systemName: emptySystemImage) }
            }
        case .loaded(let value):
            content(value)
        }
    }
}
