import Foundation

public struct ProjectNames: Equatable, Sendable {
    public static let token = "StarterApp"

    public let moduleName: String
    public let displayName: String
    public let bundleIDBase: String

    /// Derives every generated name from one input name, following the template naming rule.
    public init(name: String, organization: String, bundleIDBase: String? = nil) throws {
        moduleName = try NameNormalizer.normalize(name)
        displayName = moduleName
        let base = bundleIDBase ?? "\(organization).\(moduleName.lowercased())"
        let components = base.split(separator: ".", omittingEmptySubsequences: false)
        guard components.count >= 2,
              components.allSatisfy({ $0.wholeMatch(of: /[A-Za-z][A-Za-z0-9-]*/) != nil }) else {
            throw GeneratorError.invalidBundleID(base)
        }
        self.bundleIDBase = base
    }
}

public enum GeneratorError: Error, Equatable, CustomStringConvertible {
    case invalidBundleID(String)
    case outputExists(String)
    case notATemplate(String)
    case leftoverToken([String])

    public var description: String {
        switch self {
        case .invalidBundleID(let id): "invalid bundle ID base '\(id)': use reverse DNS like com.company.app"
        case .outputExists(let path): "output already exists: \(path)"
        case .notATemplate(let path): "\(path) is not the template root (StarterApp.xcodeproj not found)"
        case .leftoverToken(let files): "template token still present in: \(files.joined(separator: ", "))"
        }
    }
}

/// Copies the template and renames it. Plain string replacement only; never edits project structure.
public struct ProjectGenerator {
    /// Paths (relative to the template root) never copied into a generated project.
    public static let excludedPaths: Set<String> = [
        ".git", "build", "DerivedData", ".build", ".swiftpm",
        "IOS_AI_STARTER_TEMPLATE_PLAN.md", "IMPLEMENTATION_REPORT.md",
        "Tools", "Scripts/create-project.sh", "Scripts/sample-check.sh", ".claude/skills/new-project", ".claude/settings.local.json",
    ]
    static let excludedNames: Set<String> = [".DS_Store", "xcuserdata"]

    let template: URL
    let output: URL
    let names: ProjectNames
    let fileManager = FileManager.default

    public init(template: URL, output: URL, names: ProjectNames) {
        self.template = template.standardizedFileURL
        self.output = output.standardizedFileURL
        self.names = names
    }

    public func run() throws {
        guard fileManager.fileExists(atPath: template.appending(path: "\(ProjectNames.token).xcodeproj").path) else {
            throw GeneratorError.notATemplate(template.path)
        }
        guard !fileManager.fileExists(atPath: output.path) else { throw GeneratorError.outputExists(output.path) }
        try copyTemplate()
        try rewriteTextFiles()
        try renamePaths()
        try writeIdentity()
        let leftovers = try filesContainingToken()
        guard leftovers.isEmpty else { throw GeneratorError.leftoverToken(leftovers) }
    }

    private func copyTemplate() throws {
        try fileManager.createDirectory(at: output, withIntermediateDirectories: true)
        guard let items = fileManager.enumerator(atPath: template.path) else { return }
        while let relative = items.nextObject() as? String {
            let name = (relative as NSString).lastPathComponent
            if Self.excludedPaths.contains(relative) || Self.excludedNames.contains(name) {
                // skipDescendants() on a file would skip the rest of its parent folder.
                if items.fileAttributes?[.type] as? FileAttributeType == .typeDirectory { items.skipDescendants() }
                continue
            }
            let source = template.appending(path: relative)
            let destination = output.appending(path: relative)
            let values = try source.resourceValues(forKeys: [.isDirectoryKey, .isSymbolicLinkKey])
            if values.isDirectory == true && values.isSymbolicLink != true {
                try fileManager.createDirectory(at: destination, withIntermediateDirectories: true)
            } else {
                try fileManager.copyItem(at: source, to: destination)
            }
        }
    }

    /// Text files: drop TEMPLATE-ONLY blocks, then replace the token (both casings).
    private func rewriteTextFiles() throws {
        for url in try allFiles() {
            guard let text = try Self.readText(url) else { continue }
            let rewritten = Self.removeTemplateOnlyBlocks(text)
                .replacingOccurrences(of: ProjectNames.token, with: names.moduleName)
                .replacingOccurrences(of: ProjectNames.token.lowercased(), with: names.moduleName.lowercased())
            if rewritten != text { try rewritten.write(to: url, atomically: true, encoding: .utf8) }
        }
    }

    /// Renames files and folders containing the token, deepest first so parents move last.
    private func renamePaths() throws {
        let paths = (fileManager.enumerator(atPath: output.path)?.allObjects as? [String] ?? [])
            .filter { ($0 as NSString).lastPathComponent.contains(ProjectNames.token) }
            .sorted { $0.split(separator: "/").count > $1.split(separator: "/").count }
        for relative in paths {
            let url = output.appending(path: relative)
            let renamed = url.deletingLastPathComponent()
                .appending(path: url.lastPathComponent.replacingOccurrences(of: ProjectNames.token, with: names.moduleName))
            try fileManager.moveItem(at: url, to: renamed)
        }
    }

    private func writeIdentity() throws {
        let identity = output.appending(path: "Config/Identity.xcconfig")
        guard let text = try Self.readText(identity) else { return }
        var lines = text.components(separatedBy: "\n")
        for (index, line) in lines.enumerated() {
            if line.hasPrefix("APP_BUNDLE_ID_BASE =") { lines[index] = "APP_BUNDLE_ID_BASE = \(names.bundleIDBase)" }
            if line.hasPrefix("APP_DISPLAY_NAME =") { lines[index] = "APP_DISPLAY_NAME = \(names.displayName)" }
        }
        try lines.joined(separator: "\n").write(to: identity, atomically: true, encoding: .utf8)
    }

    /// Case-insensitive search for the token and the template's sample organization.
    public func filesContainingToken() throws -> [String] {
        try relativeFiles().filter { relative in
            guard let text = try Self.readText(output.appending(path: relative)) else { return false }
            let lowered = text.lowercased()
            return lowered.contains(ProjectNames.token.lowercased()) || lowered.contains("com.example")
        }
    }

    private func allFiles() throws -> [URL] {
        try relativeFiles().map { output.appending(path: $0) }
    }

    /// Regular files (not symlinks) under `output`, as paths relative to it.
    private func relativeFiles() throws -> [String] {
        let all = fileManager.enumerator(atPath: output.path)?.allObjects as? [String] ?? []
        return try all.filter { relative in
            let values = try output.appending(path: relative).resourceValues(forKeys: [.isRegularFileKey, .isSymbolicLinkKey])
            return values.isRegularFile == true && values.isSymbolicLink != true
        }
    }

    /// Returns nil for binary files (NUL byte or invalid UTF-8).
    static func readText(_ url: URL) throws -> String? {
        let data = try Data(contentsOf: url)
        guard !data.contains(0) else { return nil }
        return String(data: data, encoding: .utf8)
    }

    /// Removes every line from one containing "TEMPLATE-ONLY BEGIN" through one containing "TEMPLATE-ONLY END".
    static func removeTemplateOnlyBlocks(_ text: String) -> String {
        var inside = false
        var kept: [Substring] = []
        for line in text.split(separator: "\n", omittingEmptySubsequences: false) {
            if line.contains("TEMPLATE-ONLY BEGIN") { inside = true; continue }
            if line.contains("TEMPLATE-ONLY END") { inside = false; continue }
            if !inside { kept.append(line) }
        }
        return kept.joined(separator: "\n")
    }
}
