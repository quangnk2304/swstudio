import XCTest

/// Owned by FeatureExample; removed by `Scripts/remove-feature.sh Example`.
final class ExampleUITests: XCTestCase {
    override func setUpWithError() throws {
        continueAfterFailure = false
    }

    @MainActor
    func testExampleIsGatedByFlag() {
        assertFeatureGated(id: "example", flag: "example")
    }

    /// Taps Save and waits for the editor sheet to close.
    @MainActor
    private func tapSave(in app: XCUIApplication) {
        let save = app.buttons["editor.save"].firstMatch
        save.tap()
        // On iPad the first tap after typing is sometimes consumed by the software keyboard.
        if !save.waitForNonExistence(timeout: 3) { save.tap() }
        XCTAssertTrue(save.waitForNonExistence(timeout: 10), "editor sheet did not close after Save")
    }

    @MainActor
    func testNotesCreateEditDelete() {
        let app = launchApp(flags: "example=true")
        let notes = sidebarItem("sidebar.feature.example", in: app)
        XCTAssertTrue(notes.waitForExistence(timeout: 10))
        notes.tap()

        let add = app.buttons["notes.add"].firstMatch
        XCTAssertTrue(add.waitForExistence(timeout: 10))
        add.tap()
        let title = app.textFields["editor.title"].firstMatch
        XCTAssertTrue(title.waitForExistence(timeout: 10))
        title.tap()
        title.typeText("Smoke Note")
        tapSave(in: app)

        let row = app.buttons["notes.row.Smoke Note"].firstMatch
        XCTAssertTrue(row.waitForExistence(timeout: 10))
        row.tap()
        let editTitle = app.textFields["editor.title"].firstMatch
        XCTAssertTrue(editTitle.waitForExistence(timeout: 10))
        editTitle.tap()
        editTitle.typeText(" Edited")
        XCTAssertEqual(editTitle.value as? String, "Smoke Note Edited")
        tapSave(in: app)

        let edited = app.buttons["notes.row.Smoke Note Edited"].firstMatch
        XCTAssertTrue(edited.waitForExistence(timeout: 10))
        edited.swipeLeft()
        app.buttons["Delete"].firstMatch.tap()
        XCTAssertTrue(edited.waitForNonExistence(timeout: 10))
    }
}
