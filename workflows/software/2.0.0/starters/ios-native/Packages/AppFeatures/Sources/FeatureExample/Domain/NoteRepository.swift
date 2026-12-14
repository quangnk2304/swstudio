import Foundation

/// Storage contract for notes. The app chooses the concrete implementation.
public protocol NoteRepository: Sendable {
    func fetchAll() async throws -> [Note]
    /// Inserts or replaces the note with the same `id`.
    func save(_ note: Note) async throws
    func delete(ids: [UUID]) async throws
}
