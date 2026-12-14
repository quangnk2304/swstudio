import Observation

/// Active configuration. Starts from the bundled snapshot; `refresh` applies provider overrides
/// and keeps the current snapshot when the provider fails.
@MainActor
@Observable
public final class AppConfigStore {
    public private(set) var snapshot: ConfigSnapshot
    private let base: ConfigSnapshot
    private let provider: any RemoteConfigProviding

    public init(snapshot: ConfigSnapshot, provider: any RemoteConfigProviding = LocalConfigProvider()) {
        self.base = snapshot
        self.snapshot = snapshot
        self.provider = provider
    }

    public func isEnabled(_ flag: FeatureFlag) -> Bool { snapshot.isEnabled(flag) }

    /// Returns `false` and keeps the last good snapshot if fetching fails.
    @discardableResult
    public func refresh() async -> Bool {
        do {
            snapshot = base.applying(try await provider.fetchFlagOverrides())
            return true
        } catch {
            return false
        }
    }
}
