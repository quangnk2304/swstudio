import CoreConfig
import FeatureAuth
import FeatureHome
import FeatureSettings
import SwiftUI

struct RootView: View {
    let container: AppContainer
    @State private var router = AppRouter()

    private var appName: String {
        Bundle.main.object(forInfoDictionaryKey: "CFBundleDisplayName") as? String ?? ""
    }

    var body: some View {
        Group {
            // Sign-in is required only while the Auth feature is registered and its flag is on.
            if let auth = container.activeAuth {
                auth.gate(mainContent)
            } else {
                mainContent
            }
        }
        .task { await container.config.refresh() }
    }

    private var mainContent: some View {
        let features = container.visibleFeatures
        return NavigationSplitView {
            List(selection: $router.selection) {
                NavigationLink(value: AppRoute.home) { Label("Home", systemImage: "house") }
                    .accessibilityIdentifier("sidebar.home")
                ForEach(features) { feature in
                    NavigationLink(value: AppRoute.feature(feature.id)) {
                        Label(feature.entry.title, systemImage: feature.entry.systemImage)
                    }
                    .accessibilityIdentifier("sidebar.feature.\(feature.id)")
                }
                NavigationLink(value: AppRoute.settings) { Label("Settings", systemImage: "gear") }
                    .accessibilityIdentifier("sidebar.settings")
            }
            .navigationTitle(appName)
        } detail: {
            NavigationStack {
                detail(for: router.selection ?? .home, features: features)
            }
        }
    }

    @ViewBuilder
    private func detail(for route: AppRoute, features: [RegisteredFeature]) -> some View {
        switch route {
        case .home:
            HomeView(
                appName: appName,
                environment: container.config.snapshot.environment.rawValue,
                shortcuts: features.map { HomeShortcut(id: $0.id, title: $0.entry.title, systemImage: $0.entry.systemImage) },
                onOpen: { router.open(.feature($0.id)) }
            )
        case .feature(let id):
            if let feature = features.first(where: { $0.id == id }) {
                feature.entry.makeRootView()
            } else {
                ContentUnavailableView("Unavailable", systemImage: "nosign")
            }
        case .settings:
            SettingsView(info: settingsInfo)
        }
    }

    private var settingsInfo: SettingsInfo {
        let snapshot = container.config.snapshot
        let info = Bundle.main.infoDictionary ?? [:]
        let version = "\(info["CFBundleShortVersionString"] as? String ?? "?") (\(info["CFBundleVersion"] as? String ?? "?"))"
        return SettingsInfo(
            environment: snapshot.environment.rawValue,
            apiBaseURL: snapshot.apiBaseURL.absoluteString,
            version: version,
            flags: FeatureFlag.allCases.map { .init(name: $0.rawValue, isEnabled: snapshot.isEnabled($0)) }
        )
    }
}
