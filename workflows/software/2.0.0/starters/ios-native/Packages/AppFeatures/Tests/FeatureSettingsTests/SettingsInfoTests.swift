import Testing
@testable import FeatureSettings

@Suite struct SettingsInfoTests {
    @Test func flagsAreSortedByName() {
        let info = SettingsInfo(
            environment: "Dev",
            apiBaseURL: "https://api-dev.example.com",
            version: "1.0.0 (1)",
            flags: [.init(name: "zeta", isEnabled: true), .init(name: "alpha", isEnabled: false)]
        )
        #expect(info.flags.map(\.name) == ["alpha", "zeta"])
    }
}
