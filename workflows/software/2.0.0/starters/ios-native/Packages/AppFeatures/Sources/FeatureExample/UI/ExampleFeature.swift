import CoreUI
import SwiftUI

/// Removable example feature: Notes CRUD. Remove with `Scripts/remove-feature.sh Example`.
public struct ExampleFeature: FeatureEntryPoint {
    public let id = "example"
    public let systemImage = "note.text"
    public var title: String { String(localized: "Notes", bundle: .module) }

    private let repository: any NoteRepository

    public init(repository: any NoteRepository) {
        self.repository = repository
    }

    public func makeRootView() -> AnyView {
        AnyView(NotesView(repository: repository))
    }
}
