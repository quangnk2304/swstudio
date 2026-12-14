import CoreNetworking
import Foundation

/// `NoteRepository` backed by a REST API through `HTTPClient` (never Alamofire directly).
/// Endpoints: `GET notes`, `PUT notes/{id}`, `DELETE notes/{id}`; JSON dates in ISO 8601.
/// Use it from `AppContainer`: `ExampleFeature(repository: RemoteNoteRepository(client: httpClient))`.
public struct RemoteNoteRepository: NoteRepository {
    struct NoteDTO: Codable, Equatable {
        let id: UUID
        let title: String
        let body: String
        let updatedAt: Date
    }

    private let client: any HTTPClient

    public init(client: any HTTPClient) {
        self.client = client
    }

    public func fetchAll() async throws -> [Note] {
        let (data, _) = try await client.data(for: HTTPRequest("notes"))
        do {
            return try Self.decoder.decode([NoteDTO].self, from: data).map {
                Note(id: $0.id, title: $0.title, body: $0.body, updatedAt: $0.updatedAt)
            }
        } catch {
            throw HTTPError.decoding(String(describing: error))
        }
    }

    public func save(_ note: Note) async throws {
        let body = try Self.encoder.encode(NoteDTO(id: note.id, title: note.title, body: note.body, updatedAt: note.updatedAt))
        _ = try await client.data(for: HTTPRequest(
            "notes/\(note.id.uuidString)",
            method: .put,
            headers: ["Content-Type": "application/json"],
            body: body
        ))
    }

    public func delete(ids: [UUID]) async throws {
        for id in ids {
            _ = try await client.data(for: HTTPRequest("notes/\(id.uuidString)", method: .delete))
        }
    }

    static let decoder: JSONDecoder = {
        let decoder = JSONDecoder()
        decoder.dateDecodingStrategy = .iso8601
        return decoder
    }()

    static let encoder: JSONEncoder = {
        let encoder = JSONEncoder()
        encoder.dateEncodingStrategy = .iso8601
        return encoder
    }()
}
