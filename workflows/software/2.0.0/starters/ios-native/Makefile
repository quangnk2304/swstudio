# Single entry point for build/test/archive. ENV accepts dev|staging|production (any case).
APP_NAME := StarterApp
PROJECT := $(APP_NAME).xcodeproj
ENV ?= dev
MODE ?= Debug
DERIVED_DATA ?= $(CURDIR)/build/DerivedData
XCODE_MAJOR := 27

env_lc := $(shell printf '%s' '$(ENV)' | tr '[:upper:]' '[:lower:]')
ENV_NAME := $(if $(filter dev,$(env_lc)),Dev,$(if $(filter staging,$(env_lc)),Staging,$(if $(filter production,$(env_lc)),Production)))
SCHEME := $(APP_NAME)-$(ENV_NAME)
CONFIG := $(MODE)-$(ENV_NAME)
SIM_APP := $(DERIVED_DATA)/Build/Products/$(CONFIG)-iphonesimulator/$(APP_NAME).app
XCODEBUILD := xcodebuild -project $(PROJECT) -derivedDataPath "$(DERIVED_DATA)"
# ONLY_TESTING=<TestTarget>[/<Suite>[/<test>]] runs a subset of the unit test plan.
# First available iPhone simulator; override with DESTINATION='platform=iOS Simulator,id=<UDID>'.
SIM_IPHONE ?= $(shell xcrun simctl list devices available | grep -m1 -E '^ +iPhone' | grep -oE '[0-9A-F-]{36}')
SIM_IPAD ?= $(shell xcrun simctl list devices available | grep -m1 -E '^ +iPad' | grep -oE '[0-9A-F-]{36}')
DESTINATION ?= platform=iOS Simulator,id=$(SIM_IPHONE)

.PHONY: setup build test test-ui validate archive check-env clean

check-env:
	@test -n "$(ENV_NAME)" || { echo "error: ENV must be dev, staging or production (got '$(ENV)')" >&2; exit 2; }
	@case "$(MODE)" in Debug|Release) ;; *) echo "error: MODE must be Debug or Release" >&2; exit 2;; esac

setup:
	@xcodebuild -version | head -1 | grep -Eq '^Xcode $(XCODE_MAJOR)\.' || { echo "error: Xcode $(XCODE_MAJOR).x required, found: $$(xcodebuild -version | head -1)" >&2; exit 1; }
	@xcodebuild -version | head -1
	@$(XCODEBUILD) -resolvePackageDependencies -scheme $(APP_NAME)-Dev -quiet

build: check-env
	$(XCODEBUILD) build -scheme $(SCHEME) -configuration $(CONFIG) -destination 'generic/platform=iOS Simulator' -quiet
	@Scripts/validate.sh bundle "$(SIM_APP)" $(ENV_NAME)

test: check-env
	@case "$(DESTINATION)" in *id=) echo "error: no available iPhone simulator. Install an iOS Simulator runtime (Xcode > Settings > Components) or pass DESTINATION='platform=iOS Simulator,id=<UDID>'" >&2; exit 1;; esac
	$(XCODEBUILD) test -scheme $(SCHEME) -testPlan $(APP_NAME) -destination '$(DESTINATION)' -quiet \
	  $(if $(ONLY_TESTING),-only-testing:$(ONLY_TESTING))
	@echo "Tests passed ($(SCHEME), $(DESTINATION))"

# UI smoke tests on one iPhone and one iPad simulator.
test-ui: check-env
	@test -n "$(SIM_IPHONE)" && test -n "$(SIM_IPAD)" || { echo "error: test-ui needs an available iPhone and iPad simulator (found iPhone '$(SIM_IPHONE)', iPad '$(SIM_IPAD)'). Install a runtime or pass SIM_IPHONE=<UDID> SIM_IPAD=<UDID>" >&2; exit 1; }
	$(XCODEBUILD) test -scheme $(SCHEME) -testPlan $(APP_NAME)UITests -destination 'platform=iOS Simulator,id=$(SIM_IPHONE)' -destination 'platform=iOS Simulator,id=$(SIM_IPAD)' -quiet
	@echo "UI tests passed ($(SCHEME), iPhone $(SIM_IPHONE), iPad $(SIM_IPAD))"

validate:
	@Scripts/validate.sh all

# Archive for distribution. Only Production unless ALLOW_NONPROD_ARCHIVE=1 (internal delivery).
# Unsigned unless DEVELOPMENT_TEAM is set; the archived app is validated like a simulator build.
ARCHIVE_PATH ?= $(CURDIR)/build/$(SCHEME).xcarchive
archive: check-env
	@if [ "$(ENV_NAME)" != Production ] && [ "$(ALLOW_NONPROD_ARCHIVE)" != 1 ]; then \
	  echo "error: archives are Production-only; set ALLOW_NONPROD_ARCHIVE=1 for an internal $(ENV_NAME) archive" >&2; exit 2; fi
	$(XCODEBUILD) archive -scheme $(SCHEME) -destination 'generic/platform=iOS' -archivePath "$(ARCHIVE_PATH)" -quiet \
	  $(if $(DEVELOPMENT_TEAM),DEVELOPMENT_TEAM=$(DEVELOPMENT_TEAM),CODE_SIGNING_ALLOWED=NO)
	@Scripts/validate.sh bundle "$(ARCHIVE_PATH)/Products/Applications/$(APP_NAME).app" $(ENV_NAME)

# TEMPLATE-ONLY BEGIN
SAMPLE_DIR ?= $(or $(RUNNER_TEMP),$(TMPDIR),/tmp)/SampleGeneratedApp

.PHONY: test-generator sample
# Unit tests for the project generator (macOS tool, so `swift test` is correct here).
test-generator:
	swift test --package-path Tools/ProjectGenerator

# Generates SampleGeneratedApp outside the repo and runs the full check list on it. Never committed.
sample:
	rm -rf "$(SAMPLE_DIR)"
	Scripts/create-project.sh --name "Sample Generated App" --org com.templatecheck --output "$(SAMPLE_DIR)" --skip-checks
	Scripts/sample-check.sh "$(SAMPLE_DIR)"
# TEMPLATE-ONLY END

clean:
	rm -rf "$(DERIVED_DATA)"
