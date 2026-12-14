import SwiftUI

/// Read-only build information shown in Settings. Built by the app from its configuration.
public struct SettingsInfo: Sendable, Equatable {
    public struct Flag: Sendable, Equatable, Identifiable {
        public let name: String
        public let isEnabled: Bool
        public var id: String { name }

        public init(name: String, isEnabled: Bool) {
            self.name = name
            self.isEnabled = isEnabled
        }
    }

    public let environment: String
    public let apiBaseURL: String
    public let version: String
    public let flags: [Flag]

    public init(environment: String, apiBaseURL: String, version: String, flags: [Flag]) {
        self.environment = environment
        self.apiBaseURL = apiBaseURL
        self.version = version
        self.flags = flags.sorted { $0.name < $1.name }
    }
}

public struct SettingsView: View {
    private let info: SettingsInfo

    public init(info: SettingsInfo) {
        self.info = info
    }

    public var body: some View {
        Form {
            Section {
                LabeledContent { Text(info.environment) } label: { Text("Environment", bundle: .module) }
                    .accessibilityIdentifier("settings.environment")
                LabeledContent { Text(info.apiBaseURL).textSelection(.enabled) } label: { Text("API", bundle: .module) }
                LabeledContent { Text(info.version) } label: { Text("Version", bundle: .module) }
            } header: {
                Text("Build", bundle: .module)
            }
            if !info.flags.isEmpty {
                Section {
                    ForEach(info.flags) { flag in
                        LabeledContent(flag.name) {
                            Text(flag.isEnabled ? "On" : "Off", bundle: .module)
                        }
                    }
                } header: {
                    Text("Feature Flags", bundle: .module)
                }
            }
        }
        .navigationTitle(Text("Settings", bundle: .module))
    }
}
