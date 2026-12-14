import Foundation
import Testing
@testable import CoreConfig

private struct StubProvider: RemoteConfigProviding {
    let result: Result<[FeatureFlag: Bool], TestError>
    func fetchFlagOverrides() async throws -> [FeatureFlag: Bool] { try result.get() }
}

private struct TestError: Error {}

@MainActor
@Suite struct AppConfigStoreTests {
    private func base(_ flags: [FeatureFlag: Bool] = [:]) -> ConfigSnapshot {
        ConfigSnapshot(environment: .staging, apiBaseURL: URL(string: "https://api-staging.example.com")!, flags: flags)
    }

    @Test func usesLocalDefaultsOffline() async {
        let store = AppConfigStore(snapshot: base())
        #expect(await store.refresh())
        #expect(store.snapshot == base())
    }

    @Test(arguments: FeatureFlag.allCases)
    func localDefaultEnablesFlag(flag: FeatureFlag) async {
        let store = AppConfigStore(snapshot: base([flag: true]))
        await store.refresh()
        #expect(store.isEnabled(flag))
    }

    @Test(arguments: FeatureFlag.allCases)
    func appliesProviderOverrides(flag: FeatureFlag) async {
        let store = AppConfigStore(snapshot: base([flag: true]), provider: StubProvider(result: .success([flag: false])))
        #expect(await store.refresh())
        #expect(!store.isEnabled(flag))
        #expect(store.snapshot.environment == .staging)
    }

    @Test(arguments: FeatureFlag.allCases)
    func keepsLastGoodSnapshotWhenProviderFails(flag: FeatureFlag) async {
        let store = AppConfigStore(snapshot: base([flag: true]), provider: StubProvider(result: .success([flag: false])))
        await store.refresh()
        let lastGood = store.snapshot
        let failing = AppConfigStore(snapshot: lastGood, provider: StubProvider(result: .failure(TestError())))
        #expect(await failing.refresh() == false)
        #expect(failing.snapshot == lastGood)
    }

    @Test(arguments: FeatureFlag.allCases)
    func launchEnvironmentProviderReadsVariable(flag: FeatureFlag) async throws {
        let provider = LaunchEnvironmentConfigProvider(environment: ["FEATURE_FLAGS_OVERRIDE": "\(flag.rawValue)=false"])
        #expect(try await provider.fetchFlagOverrides() == [flag: false])
        #expect(try await LaunchEnvironmentConfigProvider(environment: [:]).fetchFlagOverrides() == [:])
    }
}
