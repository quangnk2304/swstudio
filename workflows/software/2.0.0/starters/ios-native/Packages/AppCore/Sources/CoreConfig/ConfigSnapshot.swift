import Foundation

public enum ConfigError: Error, Equatable, Sendable {
    case missingResource(String)
    case invalidJSON(String)
    case unsupportedSchemaVersion(Int)
    case environmentMismatch(expected: AppEnvironment, actual: AppEnvironment)
    case insecureAPIBaseURL(String)
    case unknownFlag(String)
}

/// Validated contents of the bundled `AppConfig.json`.
public struct ConfigSnapshot: Sendable, Equatable {
    public static let supportedSchemaVersion = 1

    public let environment: AppEnvironment
    public let apiBaseURL: URL
    public let flags: [FeatureFlag: Bool]

    public init(environment: AppEnvironment, apiBaseURL: URL, flags: [FeatureFlag: Bool]) {
        self.environment = environment
        self.apiBaseURL = apiBaseURL
        self.flags = flags
    }

    /// Strictly decodes and validates `AppConfig.json`. `expectedEnvironment` comes from Info.plist `APP_ENVIRONMENT`.
    public static func decode(_ data: Data, expectedEnvironment: AppEnvironment?) throws(ConfigError) -> ConfigSnapshot {
        struct Payload: Decodable {
            let schemaVersion: Int
            let environment: AppEnvironment
            let apiBaseURL: String
            let flags: [String: Bool]
        }
        let payload: Payload
        do {
            payload = try JSONDecoder().decode(Payload.self, from: data)
        } catch {
            throw .invalidJSON(String(describing: error))
        }
        guard payload.schemaVersion == supportedSchemaVersion else { throw .unsupportedSchemaVersion(payload.schemaVersion) }
        if let expectedEnvironment, expectedEnvironment != payload.environment {
            throw .environmentMismatch(expected: expectedEnvironment, actual: payload.environment)
        }
        guard let url = URL(string: payload.apiBaseURL), url.scheme == "https", url.host() != nil else {
            throw .insecureAPIBaseURL(payload.apiBaseURL)
        }
        var flags: [FeatureFlag: Bool] = [:]
        for (key, value) in payload.flags {
            guard let flag = FeatureFlag(rawValue: key) else { throw .unknownFlag(key) }
            flags[flag] = value
        }
        return ConfigSnapshot(environment: payload.environment, apiBaseURL: url, flags: flags)
    }

    public func isEnabled(_ flag: FeatureFlag) -> Bool { flags[flag] ?? false }

    /// Applies flag overrides only. Environment and API URL can never be changed after build time.
    public func applying(_ overrides: [FeatureFlag: Bool]) -> ConfigSnapshot {
        ConfigSnapshot(environment: environment, apiBaseURL: apiBaseURL, flags: flags.merging(overrides) { _, new in new })
    }
}

extension ConfigSnapshot {
    /// Loads `AppConfig.json` and `APP_ENVIRONMENT` from the given bundle.
    public static func load(from bundle: Bundle) throws(ConfigError) -> ConfigSnapshot {
        guard let rawEnvironment = bundle.object(forInfoDictionaryKey: "APP_ENVIRONMENT") as? String,
              let environment = AppEnvironment(rawValue: rawEnvironment) else {
            throw .missingResource("Info.plist APP_ENVIRONMENT")
        }
        guard let url = bundle.url(forResource: "AppConfig", withExtension: "json"),
              let data = try? Data(contentsOf: url) else {
            throw .missingResource("AppConfig.json")
        }
        return try decode(data, expectedEnvironment: environment)
    }
}
