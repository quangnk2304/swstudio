import CoreConfig
import CoreNetworking
import CoreUI
import Foundation
// BEGIN GENERATED FEATURE IMPORTS
import FeatureExample
import FeatureAuth
// END GENERATED FEATURE IMPORTS

/// A flag-gated feature registered in the app. `flag == nil` means always available.
struct RegisteredFeature: Identifiable {
    let id: String
    let entry: any FeatureEntryPoint
    let flag: FeatureFlag?

    @MainActor
    init(entry: any FeatureEntryPoint, flag: FeatureFlag?) {
        self.id = entry.id
        self.entry = entry
        self.flag = flag
    }
}

/// Composition root: picks concrete dependencies and registers features explicitly.
@MainActor
final class AppContainer {
    let config: AppConfigStore
    let httpClient: any HTTPClient
    let features: [RegisteredFeature]

    init(bundle: Bundle = .main) {
        let snapshot: ConfigSnapshot
        do {
            snapshot = try ConfigSnapshot.load(from: bundle)
        } catch {
            // The build phase validates AppConfig.json, so this is a packaging bug, never a runtime state.
            fatalError("Invalid bundled configuration: \(error)")
        }
        config = AppConfigStore(snapshot: snapshot, provider: Self.makeConfigProvider())
        httpClient = AlamofireHTTPClient(baseURL: snapshot.apiBaseURL)
        features = [
            // BEGIN GENERATED FEATURES
            RegisteredFeature(entry: ExampleFeature(repository: InMemoryNoteRepository.withSamples()), flag: .example),
            RegisteredFeature(entry: AuthFeature(service: DummyAuthService(), loginHint: DummyAuthService.loginHint), flag: .auth),
            // END GENERATED FEATURES
        ]
    }

    /// The registered Auth feature when its flag is on; `RootView` then requires sign-in.
    var activeAuth: AuthFeature? {
        visibleFeatures.lazy.compactMap { $0.entry as? AuthFeature }.first
    }

    /// Features compiled in, registered and enabled by the current configuration.
    var visibleFeatures: [RegisteredFeature] {
        features.filter { feature in feature.flag.map(config.isEnabled) ?? true }
    }

    private static func makeConfigProvider() -> any RemoteConfigProviding {
        #if DEBUG
        LaunchEnvironmentConfigProvider()
        #else
        LocalConfigProvider()
        #endif
    }
}
