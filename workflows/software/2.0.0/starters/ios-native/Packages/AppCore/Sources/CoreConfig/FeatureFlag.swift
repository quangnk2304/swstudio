/// Typed feature flags. The case name is the key under `flags` in `AppConfig-<Env>.json`.
/// A flag missing from the config is disabled. A key that is not a case here is a config error.
/// Raw values are derived from case names (not `: String`) so the enum stays valid with zero features.
public enum FeatureFlag: Sendable, CaseIterable, Hashable {
    // BEGIN GENERATED FEATURES
    case example
    case auth
    // END GENERATED FEATURES
}

extension FeatureFlag: RawRepresentable {
    public init?(rawValue: String) {
        guard let flag = Self.named(rawValue, in: Self.allCases) else { return nil }
        self = flag
    }

    public var rawValue: String { String(describing: self) }

    // Generic so the compiler does not flag the closure as unreachable when there are zero cases.
    private static func named<Flag>(_ name: String, in flags: [Flag]) -> Flag? {
        flags.first { String(describing: $0) == name }
    }
}

extension FeatureFlag {
    /// Parses `"example=false,other=true"` into overrides. Unknown keys and non-boolean values are ignored.
    public static func parseOverrides(_ text: String) -> [FeatureFlag: Bool] {
        var result: [FeatureFlag: Bool] = [:]
        for pair in text.split(separator: ",") {
            let parts = pair.split(separator: "=", maxSplits: 1).map { $0.trimmingCharacters(in: .whitespaces) }
            guard parts.count == 2, let flag = FeatureFlag(rawValue: parts[0]), let value = Bool(parts[1]) else { continue }
            result[flag] = value
        }
        return result
    }
}
