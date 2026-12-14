import CoreNetworking
import Foundation
import os
import Testing
@testable import FeatureExample

/// Records requests and answers from a closure; no network.
private final class StubHTTPClient: HTTPClient {
    let requests = OSAllocatedUnfairLock<[HTTPRequest]>(initialState: [])
    private let respond: @Sendable (HTTPRequest) throws(HTTPError) -> Data

    init(_ respond: @escaping @Sendable (HTTPRequest) throws(HTTPError) -> Data) {
        self.respond = respond
    }

    func data(for request: HTTPRequest) async throws(HTTPError) -> (Data, HTTPURLResponse) {
        requests.withLock { $0.append(request) }
        let data = try respond(request)
        return (data, HTTPURLResponse(url: URL(string: "https://test.example.com")!, statusCode: 200, httpVersion: nil, headerFields: nil)!)
    }
}

@Suite struct RemoteNoteRepositoryTests {
    private let id = UUID(uuidString: "00000000-0000-0000-0000-000000000001")!

    @Test func fetchesAndMapsNotes() async throws {
        let json = #"[{"id": "00000000-0000-0000-0000-000000000001", "title": "A", "body": "B", "updatedAt": "2026-10-19T10:00:00Z"}]"#
        let client = StubHTTPClient { _ in Data(json.utf8) }
        let notes = try await RemoteNoteRepository(client: client).fetchAll()
        #expect(notes == [Note(id: id, title: "A", body: "B", updatedAt: Date(timeIntervalSince1970: 1_792_404_000))])
        #expect(client.requests.withLock { $0.map(\.path) } == ["notes"])
    }

    @Test func savesWithPUTAndJSONBody() async throws {
        let client = StubHTTPClient { _ in Data() }
        let note = Note(id: id, title: "T", body: "", updatedAt: Date(timeIntervalSince1970: 0))
        try await RemoteNoteRepository(client: client).save(note)
        let request = try #require(client.requests.withLock { $0.first })
        #expect(request.method == .put)
        #expect(request.path == "notes/\(id.uuidString)")
        let sent = try RemoteNoteRepository.decoder.decode(RemoteNoteRepository.NoteDTO.self, from: try #require(request.body))
        #expect(sent == .init(id: id, title: "T", body: "", updatedAt: Date(timeIntervalSince1970: 0)))
    }

    @Test func deletesEachNote() async throws {
        let client = StubHTTPClient { _ in Data() }
        let other = UUID()
        try await RemoteNoteRepository(client: client).delete(ids: [id, other])
        #expect(client.requests.withLock { $0.map { "\($0.method.rawValue) \($0.path)" } } ==
            ["DELETE notes/\(id.uuidString)", "DELETE notes/\(other.uuidString)"])
    }

    @Test func propagatesHTTPErrorsAndBadPayloads() async {
        let failing = StubHTTPClient { _ throws(HTTPError) in throw .status(code: 500, body: Data()) }
        await #expect(throws: HTTPError.status(code: 500, body: Data())) { try await RemoteNoteRepository(client: failing).fetchAll() }
        let garbage = StubHTTPClient { _ in Data("{}".utf8) }
        await #expect(throws: HTTPError.self) { try await RemoteNoteRepository(client: garbage).fetchAll() }
    }
}
