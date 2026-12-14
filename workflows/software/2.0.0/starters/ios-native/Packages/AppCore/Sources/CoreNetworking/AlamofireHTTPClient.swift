import Alamofire
import Foundation
import os

/// `HTTPClient` backed by Alamofire. Retries idempotent requests on timeout, transport errors and 502/503/504,
/// waiting `retryDelay × attempt` between attempts.
public final class AlamofireHTTPClient: HTTPClient {
    private static let logger = Logger(subsystem: Bundle.main.bundleIdentifier ?? "CoreNetworking", category: "network")

    private let baseURL: URL
    private let session: Session
    private let maxRetries: Int
    private let defaultTimeout: TimeInterval
    private let retryDelay: Duration

    public init(
        baseURL: URL,
        configuration: URLSessionConfiguration = .default,
        maxRetries: Int = 1,
        defaultTimeout: TimeInterval = 30,
        retryDelay: Duration = .milliseconds(500)
    ) {
        self.baseURL = baseURL
        self.session = Session(configuration: configuration)
        self.maxRetries = maxRetries
        self.defaultTimeout = defaultTimeout
        self.retryDelay = retryDelay
    }

    public func data(for request: HTTPRequest) async throws(HTTPError) -> (Data, HTTPURLResponse) {
        let urlRequest = try makeURLRequest(request)
        var attempt = 0
        while true {
            do {
                return try await perform(urlRequest)
            } catch {
                guard request.method.isIdempotent, error.isRetryable, attempt < maxRetries, !Task.isCancelled else {
                    throw error
                }
                attempt += 1
                do {
                    try await Task.sleep(for: retryDelay * attempt)
                } catch {
                    throw .cancelled
                }
            }
        }
    }

    private func makeURLRequest(_ request: HTTPRequest) throws(HTTPError) -> URLRequest {
        var components = URLComponents(url: baseURL.appending(path: request.path), resolvingAgainstBaseURL: false)
        if !request.query.isEmpty { components?.queryItems = request.query }
        guard let url = components?.url else { throw .invalidURL(request.path) }
        var urlRequest = URLRequest(url: url, timeoutInterval: request.timeout ?? defaultTimeout)
        urlRequest.httpMethod = request.method.rawValue
        urlRequest.setValue("application/json", forHTTPHeaderField: "Accept")
        for (name, value) in request.headers { urlRequest.setValue(value, forHTTPHeaderField: name) }
        urlRequest.httpBody = request.body
        return urlRequest
    }

    private func perform(_ urlRequest: URLRequest) async throws(HTTPError) -> (Data, HTTPURLResponse) {
        let response = await session.request(urlRequest)
            .serializingData(automaticallyCancelling: true, emptyResponseCodes: Set(100..<600), emptyRequestMethods: [.head, .get, .delete])
            .response
        let method = urlRequest.httpMethod ?? "?"
        // Redacted log: method, path and status only. No query, headers or body.
        let path = urlRequest.url?.path() ?? ""
        if let error = response.error {
            let mapped = Self.map(error)
            Self.logger.debug("\(method, privacy: .public) \(path, privacy: .public) failed: \(String(describing: mapped), privacy: .public)")
            throw mapped
        }
        guard let http = response.response else { throw .transport("No HTTP response") }
        Self.logger.debug("\(method, privacy: .public) \(path, privacy: .public) -> \(http.statusCode)")
        let data = response.data ?? Data()
        guard (200..<300).contains(http.statusCode) else { throw .status(code: http.statusCode, body: data) }
        return (data, http)
    }

    static func map(_ error: AFError) -> HTTPError {
        if error.isExplicitlyCancelledError { return .cancelled }
        if let urlError = error.underlyingError as? URLError {
            switch urlError.code {
            case .timedOut: return .timeout
            case .cancelled: return .cancelled
            default: return .transport(urlError.localizedDescription)
            }
        }
        return .transport(error.localizedDescription)
    }
}
