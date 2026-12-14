#!/bin/bash
# Adds a flag-gated feature module: Scripts/create-feature.sh <Name>
# Creates Packages/AppFeatures/Sources/Feature<Name> + Tests, registers it in Package.swift, AppContainer.swift,
# FeatureFlag, AppConfig-*.json (on in Dev/Staging, off in Production) and the unit test plan.
set -euo pipefail
source "$(dirname "$0")/feature-common.sh"

name=$(normalize_feature_name "${1:-}") || exit 1
flag=$(lower_camel "$name")
target="Feature$name"
sources="$FEATURES_PKG/Sources/$target"
tests="$FEATURES_PKG/Tests/${target}Tests"

# Refuse before touching anything.
listed_features | grep -qx "$name" && die "$target is already listed in Packages/AppFeatures/Package.swift"
[ ! -e "$sources" ] || die "$sources already exists"
[ ! -e "$tests" ] || die "$tests already exists"
[ ! -e "$UI_TESTS/${name}UITests.swift" ] || die "$UI_TESTS/${name}UITests.swift already exists"
grep -qE "^[[:space:]]*case $flag\$" "$FLAGS" && die "feature flag '$flag' already exists"
grep -q "\"${target}Tests\"" "$TEST_PLAN" && die "${target}Tests is already in the test plan"

mkdir -p "$sources/UI" "$sources/Resources" "$tests"
cat > "$sources/UI/${name}Feature.swift" <<SWIFT
import CoreUI
import SwiftUI

public struct ${name}Feature: FeatureEntryPoint {
    public let id = "$flag"
    public let systemImage = "square.grid.2x2"
    public var title: String { String(localized: "$name", bundle: .module) }

    public init() {}

    public func makeRootView() -> AnyView {
        AnyView(${name}View())
    }
}
SWIFT
cat > "$sources/UI/${name}View.swift" <<SWIFT
import SwiftUI

struct ${name}View: View {
    var body: some View {
        ContentUnavailableView {
            Label { Text("$name", bundle: .module) } icon: { Image(systemName: "square.grid.2x2") }
        } description: {
            Text("This feature is ready to build.", bundle: .module)
        }
        .navigationTitle(Text("$name", bundle: .module))
    }
}
SWIFT
cat > "$sources/Resources/Localizable.xcstrings" <<JSON
{
  "sourceLanguage" : "en",
  "strings" : {
    "$name" : {},
    "This feature is ready to build." : {
      "localizations" : { "vi" : { "stringUnit" : { "state" : "translated", "value" : "Tính năng này đã sẵn sàng để phát triển." } } }
    }
  },
  "version" : "1.0"
}
JSON
cat > "$tests/${name}FeatureTests.swift" <<SWIFT
import Testing
@testable import $target

@MainActor
@Suite struct ${name}FeatureTests {
    @Test func entryPointUsesFeatureFlagKey() {
        #expect(${name}Feature().id == "$flag")
    }
}
SWIFT

mkdir -p "$UI_TESTS"
cat > "$UI_TESTS/${name}UITests.swift" <<SWIFT
import XCTest

/// Owned by $target; removed by \`Scripts/remove-feature.sh $name\`.
final class ${name}UITests: XCTestCase {
    override func setUpWithError() throws {
        continueAfterFailure = false
    }

    @MainActor
    func test${name}IsGatedByFlag() {
        assertFeatureGated(id: "$flag", flag: "$flag")
    }
}
SWIFT

insert_before_marker "$FEATURES_PKG/Package.swift" "    \"$name\"," "// END GENERATED FEATURES"
insert_before_marker "$FLAGS" "    case $flag" "// END GENERATED FEATURES"
insert_before_marker "$CONTAINER" "import $target" "// END GENERATED FEATURE IMPORTS"
insert_before_marker "$CONTAINER" "            RegisteredFeature(entry: ${name}Feature(), flag: .$flag)," "// END GENERATED FEATURES"
for config in "${CONFIGS[@]}"; do
  enabled=YES; [[ "$config" == *-Production.json ]] && enabled=NO
  plutil -insert "flags.$flag" -bool "$enabled" "$config" && pretty_json "$config"
done
count=$(plutil -extract testTargets raw "$TEST_PLAN")
plutil -insert "testTargets.$count" -json "{\"target\":{\"containerPath\":\"container:Packages/AppFeatures\",\"identifier\":\"${target}Tests\",\"name\":\"${target}Tests\"}}" "$TEST_PLAN"
pretty_json "$TEST_PLAN"

"$ROOT/Scripts/validate.sh" modules
echo "Created $target (flag '$flag': on in Dev/Staging, off in Production). Next: make build ENV=dev && make test ENV=dev"
