import Foundation

/// Turns a free-form name (e.g. "Ghi Chú Nhanh") into an ASCII UpperCamelCase identifier ("GhiChuNhanh").
/// Single implementation shared by Tools/ProjectGenerator (symlink) and Scripts/create-feature.sh.
public enum NameNormalizer {
    public enum Failure: Error, Equatable, CustomStringConvertible {
        case empty
        case startsWithDigit(String)
        case tooLong(String)
        case swiftKeyword(String)
        case reserved(String)

        public var description: String {
            switch self {
            case .empty: "name has no letters or digits after normalization"
            case .startsWithDigit(let name): "'\(name)' must start with a letter"
            case .tooLong(let name): "'\(name)' must be 2 to 50 characters"
            case .swiftKeyword(let name): "'\(name)' is a Swift keyword"
            case .reserved(let name): "'\(name)' is reserved by the template"
            }
        }
    }

    static let reserved: Set<String> = [
        "AppCore", "AppFeatures", "AppEntry", "AppContainer", "AppRouter", "AppRoute", "RootView", "RegisteredFeature",
        "Alamofire", "SwiftUI", "Foundation", "UIKit", "Observation", "Testing", "XCTest", "Swift", "Combine",
    ]
    static let reservedPrefixes = ["Core", "Feature"]
    static let keywords: Set<String> = [
        "Any", "Self", "Type", "Protocol", "actor", "any", "as", "associatedtype", "async", "await", "break", "case",
        "catch", "class", "continue", "default", "defer", "deinit", "do", "else", "enum", "extension", "fallthrough",
        "false", "fileprivate", "for", "func", "guard", "if", "import", "in", "init", "inout", "internal", "is", "let",
        "nil", "open", "operator", "precedencegroup", "private", "protocol", "public", "repeat", "rethrows", "return",
        "self", "some", "static", "struct", "subscript", "super", "switch", "throw", "throws", "true", "try",
        "typealias", "var", "where", "while",
    ]

    public static func normalize(_ input: String) throws(Failure) -> String {
        let ascii = input.applyingTransform(StringTransform("Any-Latin; Latin-ASCII"), reverse: false) ?? input
        let words = ascii.split { !($0.isASCII && ($0.isLetter || $0.isNumber)) }
        let name = words.map { $0.prefix(1).uppercased() + $0.dropFirst() }.joined()
        guard !name.isEmpty else { throw .empty }
        guard name.first?.isLetter == true else { throw .startsWithDigit(name) }
        guard (2...50).contains(name.count) else { throw .tooLong(name) }
        guard !keywords.contains(name), !keywords.contains(lowerCamel(name)) else { throw .swiftKeyword(name) }
        guard !reserved.contains(name), !reservedPrefixes.contains(where: name.hasPrefix) else { throw .reserved(name) }
        return name
    }

    /// "GhiChuNhanh" -> "ghiChuNhanh" (used for feature flag cases).
    public static func lowerCamel(_ name: String) -> String {
        name.prefix(1).lowercased() + name.dropFirst()
    }
}
