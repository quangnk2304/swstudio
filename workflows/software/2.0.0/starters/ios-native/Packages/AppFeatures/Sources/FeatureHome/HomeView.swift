import SwiftUI

public struct HomeShortcut: Identifiable, Hashable, Sendable {
    public let id: String
    public let title: String
    public let systemImage: String

    public init(id: String, title: String, systemImage: String) {
        self.id = id
        self.title = title
        self.systemImage = systemImage
    }
}

/// Landing screen. Knows nothing about other features: the app passes shortcuts and handles `onOpen`.
public struct HomeView: View {
    private let appName: String
    private let environment: String
    private let shortcuts: [HomeShortcut]
    private let onOpen: (HomeShortcut) -> Void

    public init(appName: String, environment: String, shortcuts: [HomeShortcut], onOpen: @escaping (HomeShortcut) -> Void) {
        self.appName = appName
        self.environment = environment
        self.shortcuts = shortcuts
        self.onOpen = onOpen
    }

    /// Non-production builds show a badge so testers know which backend they use.
    nonisolated static func environmentBadge(for environment: String) -> String? {
        environment == "Production" ? nil : environment
    }

    public var body: some View {
        List {
            Section {
                VStack(alignment: .leading, spacing: 8) {
                    Text("Welcome to \(appName)", bundle: .module)
                        .font(.title2.bold())
                    if let badge = Self.environmentBadge(for: environment) {
                        Text(badge)
                            .font(.caption.bold())
                            .padding(.horizontal, 8)
                            .padding(.vertical, 2)
                            .background(.tint.opacity(0.15), in: Capsule())
                            .accessibilityLabel(Text("Environment \(badge)", bundle: .module))
                    }
                }
                .padding(.vertical, 4)
            }
            if !shortcuts.isEmpty {
                Section {
                    ForEach(shortcuts) { shortcut in
                        Button { onOpen(shortcut) } label: {
                            Label(shortcut.title, systemImage: shortcut.systemImage)
                        }
                        .accessibilityIdentifier("home.shortcut.\(shortcut.id)")
                    }
                } header: {
                    Text("Features", bundle: .module)
                }
            }
        }
        .navigationTitle(Text("Home", bundle: .module))
    }
}
