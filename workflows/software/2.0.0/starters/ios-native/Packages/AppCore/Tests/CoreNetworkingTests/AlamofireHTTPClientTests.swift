import Foundation
import os
import Testing
@testable import CoreNetworking

private struct Item: Codable, Equatable { let id: Int; let name: String }

@Suite struct AlamofireHTTPClientTests {
    private let host = "\(UUID().uuidString.lowercased()).test"
    private let calls = OSAllocatedUnfairLock<[(URLRequest, Data?)]>(initialState: [])

    private func client(maxRetries: Int = 1, retryDelay: Duration = .zero, _ handler: @escaping @Sendable (Int) throws -> StubResponse) -> AlamofireHTTPClient {
        let calls = calls
        StubURLProtocol.register(host: host) { request, body in
            let index = calls.withLock { $0.append((request, body)); return $0.count - 1 }
            return try handler(index)
        }
        return AlamofireHTTPClient(
            baseURL: URL(string: "https://\(host)/v1")!,
            configuration: StubURLProtocol.configuration(),
            maxRetries: maxRetries,
            retryDelay: retryDelay
        )
    }

    private var callCount: Int { calls.withLock { $0.count } }

    @Test func decodesSuccessfulResponseAndSendsQueryAndHeaders() async throws {
        let client = client { _ in StubResponse(body: Data(#"{"id": 1, "name": "One"}"#.utf8)) }
        let item: Item = try await client.send(HTTPRequest("items/1", query: [URLQueryItem(name: "q", value: "a b")], headers: ["X-Trace": "abc"]))
        #expect(item == Item(id: 1, name: "One"))
        let request = try #require(calls.withLock { $0.first?.0 })
        #expect(request.url?.absoluteString == "https://\(host)/v1/items/1?q=a%20b")
        #expect(request.value(forHTTPHeaderField: "X-Trace") == "abc")
        #expect(request.value(forHTTPHeaderField: "Accept") == "application/json")
    }

    @Test func sendsJSONBody() async throws {
        let client = client { _ in StubResponse(status: 201, body: Data(#"{"id": 2, "name": "Two"}"#.utf8)) }
        let created: Item = try await client.send(try .json(.post, "items", body: Item(id: 2, name: "Two")))
        #expect(created.id == 2)
        let (request, body) = try #require(calls.withLock { $0.first })
        #expect(request.httpMethod == "POST")
        #expect(request.value(forHTTPHeaderField: "Content-Type") == "application/json")
        #expect(try JSONDecoder().decode(Item.self, from: try #require(body)) == Item(id: 2, name: "Two"))
    }

    @Test func emptySuccessBodyIsAllowed() async throws {
        let client = client { _ in StubResponse(status: 204) }
        let (data, response) = try await client.data(for: HTTPRequest("items/1", method: .delete))
        #expect(data.isEmpty)
        #expect(response.statusCode == 204)
    }

    @Test func mapsHTTPErrorStatus() async {
        let client = client { _ in StubResponse(status: 404, body: Data("missing".utf8)) }
        await #expect(throws: HTTPError.status(code: 404, body: Data("missing".utf8))) {
            try await client.data(for: HTTPRequest("items/9"))
        }
    }

    @Test func mapsDecodingError() async {
        let client = client { _ in StubResponse(body: Data(#"{"id": "x"}"#.utf8)) }
        await #expect {
            let _: Item = try await client.send(HTTPRequest("items/1"))
        } throws: { error in
            if case .decoding = error as? HTTPError { true } else { false }
        }
    }

    @Test func mapsTimeout() async {
        let client = client(maxRetries: 0) { _ in throw URLError(.timedOut) }
        await #expect(throws: HTTPError.timeout) { try await client.data(for: HTTPRequest("slow")) }
    }

    @Test func propagatesTaskCancellation() async {
        let client = client { _ in StubResponse(body: Data("{}".utf8), delay: 1) }
        let task = Task { try await client.data(for: HTTPRequest("slow")) }
        try? await Task.sleep(for: .milliseconds(100))
        task.cancel()
        await #expect(throws: HTTPError.cancelled) { try await task.value }
    }

    @Test func retriesIdempotentRequestOnServiceUnavailable() async throws {
        let client = client { index in index == 0 ? StubResponse(status: 503) : StubResponse(body: Data(#"{"id": 3, "name": "Three"}"#.utf8)) }
        let item: Item = try await client.send(HTTPRequest("items/3"))
        #expect(item.id == 3)
        #expect(callCount == 2)
    }

    @Test func waitsBetweenRetries() async throws {
        let client = client(retryDelay: .milliseconds(300)) { index in
            index == 0 ? StubResponse(status: 503) : StubResponse(body: Data(#"{"id": 5, "name": "Five"}"#.utf8))
        }
        let start = ContinuousClock.now
        let _: Item = try await client.send(HTTPRequest("items/5"))
        #expect(ContinuousClock.now - start >= .milliseconds(300))
    }

    @Test func cancellationDuringRetryDelayStopsRetrying() async {
        let client = client(retryDelay: .seconds(5)) { _ in StubResponse(status: 503) }
        let task = Task { try await client.data(for: HTTPRequest("items")) }
        // Cancel only once the first attempt has been answered, i.e. during the retry delay.
        while callCount == 0 { try? await Task.sleep(for: .milliseconds(20)) }
        try? await Task.sleep(for: .milliseconds(200))
        task.cancel()
        await #expect(throws: HTTPError.cancelled) { try await task.value }
        #expect(callCount == 1)
    }

    @Test func neverRetriesNonIdempotentRequest() async {
        let client = client { _ in StubResponse(status: 503) }
        await #expect(throws: HTTPError.status(code: 503, body: Data())) {
            try await client.data(for: try .json(.post, "items", body: Item(id: 4, name: "Four")))
        }
        #expect(callCount == 1)
    }

    @Test func doesNotRetryClientErrors() async {
        let client = client { _ in StubResponse(status: 400) }
        await #expect(throws: HTTPError.self) { try await client.data(for: HTTPRequest("items")) }
        #expect(callCount == 1)
    }
}
