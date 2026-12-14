import CoreUI
import Foundation
import Testing
@testable import FeatureExample

private struct RepositoryError: LocalizedError {
    var errorDescription: String? { "Storage unavailable" }
}

private struct FailingRepository: NoteRepository {
    func fetchAll() async throws -> [Note] { throw RepositoryError() }
    func save(_ note: Note) async throws { throw RepositoryError() }
    func delete(ids: [UUID]) async throws { throw RepositoryError() }
}

@MainActor
@Suite struct NotesViewModelTests {
    private func notes(_ state: LoadState<[Note]>) -> [Note]? { state.value }

    @Test func loadsNotesNewestFirst() async {
        let old = Note(title: "Old", updatedAt: Date(timeIntervalSince1970: 1))
        let new = Note(title: "New", updatedAt: Date(timeIntervalSince1970: 2))
        let viewModel = NotesViewModel(repository: InMemoryNoteRepository(notes: [old, new]))
        await viewModel.load()
        #expect(notes(viewModel.state)?.map(\.title) == ["New", "Old"])
    }

    @Test func loadsEmptyState() async {
        let viewModel = NotesViewModel(repository: InMemoryNoteRepository())
        await viewModel.load()
        #expect(notes(viewModel.state) == [])
    }

    @Test func loadFailureShowsError() async {
        let viewModel = NotesViewModel(repository: FailingRepository())
        await viewModel.load()
        guard case .failed(let message) = viewModel.state else {
            Issue.record("expected failed state, got \(viewModel.state)")
            return
        }
        #expect(message == "Storage unavailable")
    }

    @Test func cancelledLoadLeavesNoError() async {
        let viewModel = NotesViewModel(repository: InMemoryNoteRepository(latency: .seconds(5)))
        let task = Task { await viewModel.load() }
        await Task.yield()
        task.cancel()
        await task.value
        guard case .idle = viewModel.state else {
            Issue.record("expected idle after cancellation, got \(viewModel.state)")
            return
        }
    }

    @Test func createsNoteWithTrimmedTitle() async throws {
        let repository = InMemoryNoteRepository()
        let viewModel = NotesViewModel(repository: repository)
        #expect(await viewModel.save(id: nil, title: "  Groceries  ", body: "Milk"))
        #expect(notes(viewModel.state)?.map(\.title) == ["Groceries"])
        #expect(try await repository.fetchAll().first?.body == "Milk")
    }

    @Test func editsExistingNote() async {
        let note = Note(title: "Draft")
        let viewModel = NotesViewModel(repository: InMemoryNoteRepository(notes: [note]))
        #expect(await viewModel.save(id: note.id, title: "Final", body: "Done"))
        #expect(notes(viewModel.state)?.count == 1)
        #expect(notes(viewModel.state)?.first?.id == note.id)
        #expect(notes(viewModel.state)?.first?.title == "Final")
    }

    @Test(arguments: ["", "   ", "\n"])
    func rejectsEmptyTitle(title: String) async throws {
        let repository = InMemoryNoteRepository()
        let viewModel = NotesViewModel(repository: repository)
        #expect(await viewModel.save(id: nil, title: title, body: "x") == false)
        #expect(viewModel.errorMessage != nil)
        #expect(try await repository.fetchAll().isEmpty)
    }

    @Test func deletesNotes() async {
        let keep = Note(title: "Keep")
        let drop = Note(title: "Drop")
        let viewModel = NotesViewModel(repository: InMemoryNoteRepository(notes: [keep, drop]))
        await viewModel.delete(ids: [drop.id])
        #expect(notes(viewModel.state)?.map(\.title) == ["Keep"])
    }

    @Test func saveFailureShowsErrorMessage() async {
        let viewModel = NotesViewModel(repository: FailingRepository())
        #expect(await viewModel.save(id: nil, title: "Title", body: "") == false)
        #expect(viewModel.errorMessage == "Storage unavailable")
    }
}
