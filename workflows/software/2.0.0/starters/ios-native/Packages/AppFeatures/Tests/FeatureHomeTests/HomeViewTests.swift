import Testing
@testable import FeatureHome

@Suite struct HomeViewTests {
    @Test func productionHasNoEnvironmentBadge() {
        #expect(HomeView.environmentBadge(for: "Production") == nil)
    }

    @Test(arguments: ["Dev", "Staging"])
    func nonProductionShowsBadge(environment: String) {
        #expect(HomeView.environmentBadge(for: environment) == environment)
    }
}
