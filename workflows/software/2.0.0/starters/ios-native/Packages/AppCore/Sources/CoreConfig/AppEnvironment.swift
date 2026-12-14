/// Build environment, resolved at build time from `APP_ENVIRONMENT`. Never switched at runtime.
public enum AppEnvironment: String, Sendable, CaseIterable, Codable {
    case dev = "Dev"
    case staging = "Staging"
    case production = "Production"
}
