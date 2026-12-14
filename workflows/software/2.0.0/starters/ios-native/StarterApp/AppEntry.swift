import SwiftUI

@main
struct AppEntry: App {
    @State private var container = AppContainer()

    init() {
        #if DEBUG
        // UI tests pass this so XCTest does not wait on animations (iPad simulators can stall ~60 s per step).
        if ProcessInfo.processInfo.arguments.contains("-UITestDisableAnimations") {
            UIView.setAnimationsEnabled(false)
        }
        #endif
    }

    var body: some Scene {
        WindowGroup {
            RootView(container: container)
        }
    }
}
