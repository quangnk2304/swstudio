import Foundation
import ProjectGeneratorCore

let usage = """
usage: create-project --name <name> --org <reverse.dns> --output <dir> [--bundle-id-base <id>] [--skip-checks]
  Copies this template to <dir>, renames StarterApp to the normalized name (ASCII, no spaces, no diacritics),
  then runs git init, make validate, make build ENV=dev and make test ENV=dev in the new project.
"""

func fail(_ message: String) -> Never {
    FileHandle.standardError.write(Data("error: \(message)\n".utf8))
    exit(1)
}

var options: [String: String] = [:]
var skipChecks = false
var arguments = CommandLine.arguments.dropFirst()
while let argument = arguments.popFirst() {
    switch argument {
    case "--skip-checks": skipChecks = true
    case "--help", "-h": print(usage); exit(0)
    case "--name", "--org", "--output", "--bundle-id-base", "--template":
        guard let value = arguments.popFirst() else { fail("\(argument) needs a value\n\(usage)") }
        options[argument] = value
    default: fail("unknown argument \(argument)\n\(usage)")
    }
}
guard let name = options["--name"], let org = options["--org"], let outputPath = options["--output"] else {
    fail("--name, --org and --output are required\n\(usage)")
}

let cwd = URL(filePath: FileManager.default.currentDirectoryPath)
let template = URL(filePath: options["--template"] ?? cwd.path, relativeTo: cwd)
let output = URL(filePath: outputPath, relativeTo: cwd)

do {
    let names = try ProjectNames(name: name, organization: org, bundleIDBase: options["--bundle-id-base"])
    print("Module/project/target name: \(names.moduleName)")
    print("Display name:               \(names.displayName)")
    print("Bundle ID base:             \(names.bundleIDBase)")
    try ProjectGenerator(template: template, output: output, names: names).run()
    print("Created \(output.standardizedFileURL.path)")
} catch {
    fail("\(error)")
}

func run(_ command: String) -> Bool {
    print("$ \(command)")
    let process = Process()
    process.executableURL = URL(filePath: "/bin/bash")
    process.arguments = ["-c", command]
    process.currentDirectoryURL = output
    do { try process.run() } catch { return false }
    process.waitUntilExit()
    return process.terminationStatus == 0
}

var failed: [String] = []
for command in ["git init -q && git add -A && git commit -q -m 'Initial commit from iOS starter template'"]
    + (skipChecks ? [] : ["make validate", "make build ENV=dev", "make test ENV=dev"]) where !run(command) {
    failed.append(command)
}
if failed.isEmpty {
    print(skipChecks ? "Done (checks skipped)." : "Done: validate, build and tests passed.")
} else {
    fail("project created, but these steps failed: \(failed.joined(separator: "; "))")
}
