import XCTest

/// Owned by FeatureAuth; removed by `Scripts/remove-feature.sh Auth`.
final class AuthUITests: XCTestCase {
    override func setUpWithError() throws {
        continueAfterFailure = false
    }

    @MainActor
    func testAppOpensWithoutLoginWhenAuthIsOff() {
        let app = launchApp(flags: "auth=false")
        XCTAssertTrue(sidebarItem("sidebar.home", in: app).waitForExistence(timeout: 10))
        XCTAssertFalse(app.textFields["login.email"].exists)
        XCTAssertFalse(app.descendants(matching: .any)["sidebar.feature.auth"].firstMatch.exists)
    }

    @MainActor
    func testSignInAndSignOut() {
        let app = launchApp(flags: "auth=true")
        let email = app.textFields["login.email"].firstMatch
        XCTAssertTrue(email.waitForExistence(timeout: 10))
        email.tap()
        email.typeText("demo@example.com")
        let password = app.secureTextFields["login.password"].firstMatch
        password.tap()
        password.typeText("wrong-pass")
        app.buttons["login.submit"].firstMatch.tap()
        XCTAssertTrue(app.descendants(matching: .any)["login.error"].firstMatch.waitForExistence(timeout: 10))

        password.tap()
        password.typeText(String(repeating: XCUIKeyboardKey.delete.rawValue, count: 12) + "password123")
        app.buttons["login.submit"].firstMatch.tap()
        let account = sidebarItem("sidebar.feature.auth", in: app)
        XCTAssertTrue(account.waitForExistence(timeout: 10))

        account.tap()
        let signOut = app.buttons["account.signOut"].firstMatch
        XCTAssertTrue(signOut.waitForExistence(timeout: 10))
        signOut.tap()
        XCTAssertTrue(app.textFields["login.email"].firstMatch.waitForExistence(timeout: 10))
    }
}
