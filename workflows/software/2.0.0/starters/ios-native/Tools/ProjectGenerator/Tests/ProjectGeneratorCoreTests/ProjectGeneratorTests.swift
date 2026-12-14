import Foundation
import Testing
@testable import ProjectGeneratorCore

@Suite struct NameNormalizerTests {
    @Test(arguments: [
        ("Ghi Chú Nhanh", "GhiChuNhanh"),
        ("Đồ Ăn", "DoAn"),
        ("quản lý chi tiêu", "QuanLyChiTieu"),
        ("GhiChuNhanh", "GhiChuNhanh"),
        ("Phở Bò Hà Nội", "PhoBoHaNoi"),
        ("my-notes_app 2", "MyNotesApp2"),
        ("iOS app", "IOSApp"),
    ])
    func normalizes(input: String, expected: String) throws {
        #expect(try NameNormalizer.normalize(input) == expected)
    }

    @Test func refusesLeadingDigit() {
        #expect(throws: NameNormalizer.Failure.startsWithDigit("2048Game")) { try NameNormalizer.normalize("2048 Game") }
    }

    @Test(arguments: ["", "   ", "!!!", "ừ"])
    func refusesEmpty(input: String) {
        #expect(throws: NameNormalizer.Failure.self) { try NameNormalizer.normalize(input) }
    }

    @Test(arguments: ["default", "Self", "protocol"])
    func refusesSwiftKeywords(input: String) {
        #expect(throws: NameNormalizer.Failure.swiftKeyword(NameNormalizer.normalizeWords(input))) { try NameNormalizer.normalize(input) }
    }

    @Test(arguments: ["AppCore", "Core Kit", "Feature Notes", "SwiftUI", "Alamofire", "Root View"])
    func refusesReservedNames(input: String) {
        #expect(throws: NameNormalizer.Failure.reserved(NameNormalizer.normalizeWords(input))) { try NameNormalizer.normalize(input) }
    }

    @Test func refusesTooLong() {
        #expect(throws: NameNormalizer.Failure.tooLong(String(repeating: "A", count: 51))) {
            try NameNormalizer.normalize(String(repeating: "A", count: 51))
        }
    }
}

extension NameNormalizer {
    /// Test helper: the joined words before validation.
    static func normalizeWords(_ input: String) -> String {
        input.split(separator: " ").map { $0.prefix(1).uppercased() + $0.dropFirst() }.joined()
    }
}

@Suite struct ProjectNamesTests {
    @Test func derivesAllNamesFromInput() throws {
        let names = try ProjectNames(name: "Ghi Chú Nhanh", organization: "com.mycompany")
        #expect(names.moduleName == "GhiChuNhanh")
        #expect(names.displayName == "GhiChuNhanh")
        #expect(names.bundleIDBase == "com.mycompany.ghichunhanh")
    }

    @Test(arguments: ["mycompany", "com..app", "com.my company", "com.1app"])
    func refusesInvalidBundleID(org: String) {
        #expect(throws: GeneratorError.self) { try ProjectNames(name: "Notes", organization: "x", bundleIDBase: org) }
    }
}

@Suite struct ProjectGeneratorTests {
    /// Builds a miniature template covering renames, replacements, exclusions and TEMPLATE-ONLY blocks.
    private func makeTemplate() throws -> URL {
        let root = FileManager.default.temporaryDirectory.appending(path: "template-\(UUID().uuidString)")
        let files: [String: String] = [
            "StarterApp.xcodeproj/project.pbxproj": "path = StarterApp; name = StarterApp;",
            "StarterApp.xcodeproj/xcshareddata/xcschemes/StarterApp-Dev.xcscheme": "container:StarterApp.xcodeproj",
            "StarterApp/AppEntry.swift": "// StarterApp entry",
            "StarterAppUITests/StarterAppUITests.swift": "@testable import StarterApp",
            "Config/Identity.xcconfig": "APP_BUNDLE_ID_BASE = com.example.starterapp\nAPP_DISPLAY_NAME = StarterApp\n",
            "Makefile": "APP_NAME := StarterApp\n# TEMPLATE-ONLY BEGIN\nsample:\n\tcreate StarterApp\n# TEMPLATE-ONLY END\nbuild:\n",
            "README.md": "# StarterApp\n<!-- TEMPLATE-ONLY BEGIN -->\nTemplate docs\n<!-- TEMPLATE-ONLY END -->\nApp docs\n",
            "IOS_AI_STARTER_TEMPLATE_PLAN.md": "plan",
            "Tools/ProjectGenerator/Package.swift": "tool",
            "Scripts/create-project.sh": "tool",
            "Scripts/sample-check.sh": "tool",
            ".claude/settings.json": #"{"permissions": {"allow": ["Bash(make build:*)"]}}"#,
            ".claude/settings.local.json": "personal",
            ".claude/skills/new-project/SKILL.md": "template only",
            ".claude/skills/verify/SKILL.md": "Verify StarterApp",
            "Scripts/a-before.sh": "kept",
            "Scripts/z-after.sh": "kept",
            "Scripts/copy-environment-resources.sh": "kept",
            "build/DerivedData/x": "build output",
            "StarterApp/xcuserdata/user.xcuserstate": "state",
        ]
        for (path, content) in files {
            let url = root.appending(path: path)
            try FileManager.default.createDirectory(at: url.deletingLastPathComponent(), withIntermediateDirectories: true)
            try content.write(to: url, atomically: true, encoding: .utf8)
        }
        try Data([0x89, 0x50, 0x4E, 0x47, 0x00, 0x01]).write(to: root.appending(path: "StarterApp/icon.png"))
        return root
    }

    @Test func generatesRenamedStandaloneProject() throws {
        let template = try makeTemplate()
        let output = template.deletingLastPathComponent().appending(path: "out-\(UUID().uuidString)")
        defer { try? FileManager.default.removeItem(at: template); try? FileManager.default.removeItem(at: output) }
        let names = try ProjectNames(name: "Ghi Chú Nhanh", organization: "com.mycompany")
        try ProjectGenerator(template: template, output: output, names: names).run()

        let exists = { (path: String) in FileManager.default.fileExists(atPath: output.appending(path: path).path) }
        let read = { (path: String) in try String(contentsOf: output.appending(path: path), encoding: .utf8) }
        #expect(exists("GhiChuNhanh.xcodeproj/project.pbxproj"))
        #expect(exists("GhiChuNhanh.xcodeproj/xcshareddata/xcschemes/GhiChuNhanh-Dev.xcscheme"))
        #expect(exists("GhiChuNhanh/AppEntry.swift"))
        #expect(exists("GhiChuNhanhUITests/GhiChuNhanhUITests.swift"))
        #expect(exists("GhiChuNhanh/icon.png"))
        for kept in ["Scripts/a-before.sh", "Scripts/z-after.sh", "Scripts/copy-environment-resources.sh"] {
            #expect(exists(kept), "\(kept) next to an excluded file must still be copied")
        }
        #expect(try read("GhiChuNhanh.xcodeproj/project.pbxproj") == "path = GhiChuNhanh; name = GhiChuNhanh;")
        #expect(try read("GhiChuNhanhUITests/GhiChuNhanhUITests.swift") == "@testable import GhiChuNhanh")
        #expect(try read("Config/Identity.xcconfig") == "APP_BUNDLE_ID_BASE = com.mycompany.ghichunhanh\nAPP_DISPLAY_NAME = GhiChuNhanh\n")
        #expect(try read("Makefile") == "APP_NAME := GhiChuNhanh\nbuild:\n")
        #expect(try read("README.md") == "# GhiChuNhanh\nApp docs\n")
        #expect(try read(".claude/settings.json") == #"{"permissions": {"allow": ["Bash(make build:*)"]}}"#)
        #expect(try read(".claude/skills/verify/SKILL.md") == "Verify GhiChuNhanh")
        for excluded in ["IOS_AI_STARTER_TEMPLATE_PLAN.md", "Tools", "Scripts/create-project.sh", "Scripts/sample-check.sh", "build", "GhiChuNhanh/xcuserdata",
                         ".claude/skills/new-project", ".claude/settings.local.json"] {
            #expect(!exists(excluded), "\(excluded) should not be copied")
        }
        #expect(try ProjectGenerator(template: template, output: output, names: names).filesContainingToken().isEmpty)
    }

    @Test func refusesExistingOutput() throws {
        let template = try makeTemplate()
        defer { try? FileManager.default.removeItem(at: template) }
        let names = try ProjectNames(name: "Notes App", organization: "com.mycompany")
        #expect(throws: GeneratorError.outputExists(template.standardizedFileURL.path)) {
            try ProjectGenerator(template: template, output: template, names: names).run()
        }
    }

    @Test func refusesNonTemplateDirectory() throws {
        let empty = FileManager.default.temporaryDirectory.appending(path: "empty-\(UUID().uuidString)")
        try FileManager.default.createDirectory(at: empty, withIntermediateDirectories: true)
        defer { try? FileManager.default.removeItem(at: empty) }
        let names = try ProjectNames(name: "Notes App", organization: "com.mycompany")
        #expect(throws: GeneratorError.notATemplate(empty.standardizedFileURL.path)) {
            try ProjectGenerator(template: empty, output: empty.appending(path: "out"), names: names).run()
        }
    }
}
