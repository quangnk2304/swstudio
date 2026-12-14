import XCTest

extension XCTestCase {
    /// Launches the app. `flags` sets `FEATURE_FLAGS_OVERRIDE` (Debug builds only), e.g. "example=false".
    /// Sign-in is off by default so feature tests start in the app; Auth tests pass "auth=true".
    /// (An unknown flag is ignored, so this keeps working if the Auth feature is removed.)
    @MainActor
    func launchApp(flags: String? = nil) -> XCUIApplication {
        let app = XCUIApplication()
        app.launchArguments.append("-UITestDisableAnimations")
        app.launchEnvironment["FEATURE_FLAGS_OVERRIDE"] = ["auth=false", flags].compactMap { $0 }.joined(separator: ",")
        app.launch()
        return app
    }

    /// Sidebar row by accessibility identifier. On iPhone the sidebar is the first screen;
    /// on iPad it may need to be revealed.
    @MainActor
    func sidebarItem(_ identifier: String, in app: XCUIApplication) -> XCUIElement {
        let item = app.descendants(matching: .any)[identifier].firstMatch
        if !item.waitForExistence(timeout: 3) {
            let toggle = app.navigationBars.buttons["ToggleSidebar"].firstMatch
            if toggle.exists { toggle.tap() }
        }
        return item
    }

    /// Asserts a flag-gated feature is listed when its flag is on and hidden when it is off.
    @MainActor
    func assertFeatureGated(id: String, flag: String, file: StaticString = #filePath, line: UInt = #line) {
        let enabled = launchApp(flags: "\(flag)=true")
        XCTAssertTrue(sidebarItem("sidebar.feature.\(id)", in: enabled).waitForExistence(timeout: 5), file: file, line: line)
        enabled.terminate()

        let disabled = launchApp(flags: "\(flag)=false")
        XCTAssertTrue(sidebarItem("sidebar.home", in: disabled).waitForExistence(timeout: 5), file: file, line: line)
        XCTAssertFalse(disabled.descendants(matching: .any)["sidebar.feature.\(id)"].firstMatch.exists, file: file, line: line)
    }
}
