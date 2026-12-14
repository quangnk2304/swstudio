import Foundation

public enum HTTPMethod: String, Sendable {
    case get = "GET", post = "POST", put = "PUT", patch = "PATCH", delete = "DELETE"

    /// Only idempotent requests are retried.
    public var isIdempotent: Bool { self != .post && self != .patch }
}

public struct HTTPRequest: Sendable {
    public var method: HTTPMethod
    public var path: String
    public var query: [URLQueryItem]
    public var headers: [String: String]
    public var body: Data?
    public var timeout: TimeInterval?

    public init(
        _ path: String,
        method: HTTPMethod = .get,
        query: [URLQueryItem] = [],
        headers: [String: String] = [:],
        body: Data? = nil,
        timeout: TimeInterval? = nil
    ) {
        self.method = method
        self.path = path
        self.query = query
        self.headers = headers
        self.body = body
        self.timeout = timeout
    }

    /// Request with a JSON-encoded body and `Content-Type: application/json`.
    public static func json(
        _ method: HTTPMethod,
        _ path: String,
        body: some Encodable,
        headers: [String: String] = [:]
    ) throws -> HTTPRequest {
        var headers = headers
        headers["Content-Type"] = "application/json"
        return HTTPRequest(path, method: method, headers: headers, body: try JSONEncoder().encode(body))
    }
}

public enum HTTPError: Error, Equatable, Sendable {
    case invalidURL(String)
    case status(code: Int, body: Data)
    case decoding(String)
    case timeout
    case cancelled
    case transport(String)

    var isRetryable: Bool {
        switch self {
        case .timeout, .transport: true
        case .status(let code, _): [502, 503, 504].contains(code)
        case .invalidURL, .decoding, .cancelled: false
        }
    }
}

/// Small HTTP abstraction. Features depend on this protocol, never on Alamofire.
public protocol HTTPClient: Sendable {
    func data(for request: HTTPRequest) async throws(HTTPError) -> (Data, HTTPURLResponse)
}

extension HTTPClient {
    public func send<Response: Decodable>(
        _ request: HTTPRequest,
        as type: Response.Type = Response.self
    ) async throws(HTTPError) -> Response {
        let (data, _) = try await data(for: request)
        do {
            return try JSONDecoder().decode(Response.self, from: data)
        } catch {
            throw .decoding(String(describing: error))
        }
    }
}
