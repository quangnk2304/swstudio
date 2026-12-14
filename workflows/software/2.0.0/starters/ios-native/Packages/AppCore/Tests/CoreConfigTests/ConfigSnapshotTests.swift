import Foundation
import Testing
@testable import CoreConfig

// Flag tests run once per registered flag, so they keep working after features are added or removed.
@Suite struct ConfigSnapshotTests {
    private func json(
        environment: String = "Dev",
        url: String = "https://api-dev.example.com",
        flags: String = "{}",
        schema: Int = 1
    ) -> Data {
        Data(#"{"schemaVersion": \#(schema), "environment": "\#(environment)", "apiBaseURL": "\#(url)", "flags": \#(flags)}"#.utf8)
    }

    @Test func decodesValidConfig() throws {
        let snapshot = try ConfigSnapshot.decode(json(), expectedEnvironment: .dev)
        #expect(snapshot.environment == .dev)
        #expect(snapshot.apiBaseURL == URL(string: "https://api-dev.example.com"))
        #expect(snapshot.flags.isEmpty)
    }

    @Test(arguments: FeatureFlag.allCases)
    func flagCanBeTurnedOn(flag: FeatureFlag) throws {
        let snapshot = try ConfigSnapshot.decode(json(flags: #"{"\#(flag.rawValue)": true}"#), expectedEnvironment: .dev)
        #expect(snapshot.isEnabled(flag))
    }

    @Test(arguments: FeatureFlag.allCases)
    func missingFlagIsDisabled(flag: FeatureFlag) throws {
        let snapshot = try ConfigSnapshot.decode(json(flags: "{}"), expectedEnvironment: .dev)
        #expect(!snapshot.isEnabled(flag))
    }

    @Test(arguments: FeatureFlag.allCases)
    func flagCanBeTurnedOff(flag: FeatureFlag) throws {
        let snapshot = try ConfigSnapshot.decode(json(flags: #"{"\#(flag.rawValue)": false}"#), expectedEnvironment: .dev)
        #expect(!snapshot.isEnabled(flag))
    }

    @Test func rejectsUnregisteredFlag() {
        #expect(throws: ConfigError.unknownFlag("payments")) {
            try ConfigSnapshot.decode(json(flags: #"{"payments": true}"#), expectedEnvironment: .dev)
        }
    }

    @Test func rejectsEnvironmentMismatch() {
        #expect(throws: ConfigError.environmentMismatch(expected: .dev, actual: .production)) {
            try ConfigSnapshot.decode(json(environment: "Production"), expectedEnvironment: .dev)
        }
    }

    @Test(arguments: ["http://api.example.com", "not a url", "https://"])
    func rejectsInsecureOrInvalidURL(url: String) {
        #expect(throws: ConfigError.insecureAPIBaseURL(url)) {
            try ConfigSnapshot.decode(json(url: url), expectedEnvironment: .dev)
        }
    }

    @Test func rejectsUnsupportedSchema() {
        #expect(throws: ConfigError.unsupportedSchemaVersion(2)) {
            try ConfigSnapshot.decode(json(schema: 2), expectedEnvironment: .dev)
        }
    }

    @Test(arguments: [
        #"{"schemaVersion": 1, "environment": "Qa", "apiBaseURL": "https://a.example.com", "flags": {}}"#,
        #"{"environment": "Dev", "apiBaseURL": "https://a.example.com", "flags": {}}"#,
        "{bad",
    ])
    func rejectsInvalidJSON(text: String) {
        #expect {
            try ConfigSnapshot.decode(Data(text.utf8), expectedEnvironment: .dev)
        } throws: { error in
            if case .invalidJSON = error as? ConfigError { true } else { false }
        }
    }

    @Test(arguments: FeatureFlag.allCases)
    func overridesChangeFlagsButNeverEnvironment(flag: FeatureFlag) throws {
        let snapshot = try ConfigSnapshot.decode(json(flags: #"{"\#(flag.rawValue)": true}"#), expectedEnvironment: .dev)
        let overridden = snapshot.applying([flag: false])
        #expect(!overridden.isEnabled(flag))
        #expect(overridden.environment == snapshot.environment)
        #expect(overridden.apiBaseURL == snapshot.apiBaseURL)
    }

    @Test(arguments: FeatureFlag.allCases)
    func parsesOverrides(flag: FeatureFlag) {
        let key = flag.rawValue
        #expect(FeatureFlag.parseOverrides("\(key)=false") == [flag: false])
        #expect(FeatureFlag.parseOverrides(" \(key) = true , not_a_flag=false, \(key)2=maybe") == [flag: true])
    }

    @Test func parsesEmptyOrUnknownOverrides() {
        #expect(FeatureFlag.parseOverrides("") == [:])
        #expect(FeatureFlag.parseOverrides("not_a_flag=true,=,x") == [:])
    }
}
