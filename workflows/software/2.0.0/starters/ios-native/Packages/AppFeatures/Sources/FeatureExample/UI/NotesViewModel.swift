import CoreUI
import Foundation
import Observation

@MainActor
@Observable
public final class NotesViewModel {
    public private(set) var state: LoadState<[Note]> = .idle
    /// Error from the last create/edit/delete, shown as an alert.
    public var errorMessage: String?

    private let repository: any NoteRepository
    private let now: @Sendable () -> Date

    public init(repository: any NoteRepository, now: @escaping @Sendable () -> Date = { .now }) {
        self.repository = repository
        self.now = now
    }

    /// Loads notes, newest first. Cancellation leaves no error behind.
    public func load() async {
        if state.value == nil { state = .loading }
        do {
            let notes = try await repository.fetchAll()
            state = .loaded(notes.sorted { $0.updatedAt > $1.updatedAt })
        } catch is CancellationError {
            if state.value == nil { state = .idle }
        } catch {
            state = .failed(error.localizedDescription)
        }
    }

    /// Creates a note (`id == nil`) or updates an existing one. Returns `false` if validation or saving failed.
    @discardableResult
    public func save(id: UUID?, title: String, body: String) async -> Bool {
        let title = title.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !title.isEmpty else {
            errorMessage = String(localized: "A note needs a title.", bundle: .module)
            return false
        }
        do {
            try await repository.save(Note(id: id ?? UUID(), title: title, body: body, updatedAt: now()))
        } catch {
            errorMessage = error.localizedDescription
            return false
        }
        await load()
        return true
    }

    public func delete(ids: [UUID]) async {
        do {
            try await repository.delete(ids: ids)
        } catch {
            errorMessage = error.localizedDescription
        }
        await load()
    }
}
