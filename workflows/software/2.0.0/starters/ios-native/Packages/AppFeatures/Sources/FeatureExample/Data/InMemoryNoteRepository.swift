import Foundation

/// Process-lifetime storage, used by the template and tests. Data is lost on relaunch.
public actor InMemoryNoteRepository: NoteRepository {
    private var notes: [UUID: Note]
    private let latency: Duration

    public init(notes: [Note] = [], latency: Duration = .zero) {
        self.notes = Dictionary(uniqueKeysWithValues: notes.map { ($0.id, $0) })
        self.latency = latency
    }

    public static func withSamples() -> InMemoryNoteRepository {
        InMemoryNoteRepository(notes: [
            Note(title: "Welcome", body: "Swipe a note to delete it, tap to edit.", updatedAt: .now),
        ])
    }

    public func fetchAll() async throws -> [Note] {
        try await simulateLatency()
        return Array(notes.values)
    }

    public func save(_ note: Note) async throws {
        try await simulateLatency()
        notes[note.id] = note
    }

    public func delete(ids: [UUID]) async throws {
        try await simulateLatency()
        for id in ids { notes[id] = nil }
    }

    private func simulateLatency() async throws {
        if latency > .zero { try await Task.sleep(for: latency) }
    }
}
