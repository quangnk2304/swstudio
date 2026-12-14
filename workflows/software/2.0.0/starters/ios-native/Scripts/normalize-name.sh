#!/bin/bash
# Prints the normalized UpperCamelCase name for $1, or an error on stderr (exit 1).
set -euo pipefail
dir="$(cd "$(dirname "$0")" && pwd)"
{ cat "$dir/NameNormalizer.swift"; cat <<'SWIFT'
do {
    print(try NameNormalizer.normalize(CommandLine.arguments[1]))
} catch {
    FileHandle.standardError.write(Data("error: \(error)\n".utf8))
    exit(1)
}
SWIFT
} | swift - "$1"
