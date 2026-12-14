import Foundation

/// Source of flag overrides applied on top of the bundled config. Remote values only ever change flags.
public protocol RemoteConfigProviding: Sendable {
    func fetchFlagOverrides() async throws -> [FeatureFlag: Bool]
}

/// Default provider: no remote source, bundled defaults only.
public struct LocalConfigProvider: RemoteConfigProviding {
    public init() {}
    public func fetchFlagOverrides() async throws -> [FeatureFlag: Bool] { [:] }
}

/// Reads overrides from the `FEATURE_FLAGS_OVERRIDE` process environment variable (e.g. `example=false`).
/// Used by UI tests in Debug builds only; never an authorization mechanism.
public struct LaunchEnvironmentConfigProvider: RemoteConfigProviding {
    public static let variableName = "FEATURE_FLAGS_OVERRIDE"
    private let value: String?

    public init(environment: [String: String] = ProcessInfo.processInfo.environment) {
        value = environment[Self.variableName]
    }

    public func fetchFlagOverrides() async throws -> [FeatureFlag: Bool] {
        value.map(FeatureFlag.parseOverrides) ?? [:]
    }
}
