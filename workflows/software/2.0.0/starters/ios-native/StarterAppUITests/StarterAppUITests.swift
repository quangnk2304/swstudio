import XCTest

/// App-level smoke tests. Feature-specific UI tests live in Features/<Name>UITests.swift
/// and are created/removed together with the feature. Run: `make test-ui ENV=dev`.
final class StarterAppUITests: XCTestCase {
    override func setUpWithError() throws {
        continueAfterFailure = false
    }

    @MainActor
    func testLaunchShowsHomeAndSettings() {
        let app = launchApp()
        XCTAssertTrue(sidebarItem("sidebar.home", in: app).waitForExistence(timeout: 5))
        let settings = sidebarItem("sidebar.settings", in: app)
        XCTAssertTrue(settings.exists)
        settings.tap()
        XCTAssertTrue(app.descendants(matching: .any)["settings.environment"].firstMatch.waitForExistence(timeout: 5))
    }
}
