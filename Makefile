# `make setup` once, then `make check` decides whether a change is mergeable.
include scripts/common.mk

# Locally `make check E2E_ARGS=--project=pixel` runs one phone; CI sets PW_INSTALL to add system libraries.
E2E_ARGS ?=
PW_INSTALL ?= npx playwright install
PW_BROWSERS ?= chromium webkit

setup:
	bash scripts/install-tools.sh gitleaks
	npm ci
	$(PW_INSTALL) $(PW_BROWSERS)

lint:
	npx eslint .

format:
	npx prettier --check .

types:
	npx tsc

unit:
	node --test --experimental-test-coverage --test-coverage-include='src/game/**' \
		--test-coverage-lines=90 --test-coverage-branches=80 'tests/**/*.test.js'

build:
	node scripts/build.mjs

budget: build
	node scripts/budget.mjs

e2e: build
	npx playwright test $(E2E_ARGS)

deps-scan:
	npm audit --audit-level=high

check: docs-check rules-check guard-check secrets-scan lint format types unit budget e2e deps-scan

# `make start WIFI=1` also serves the Wi-Fi network, so a phone on it can open the game.
start:
	$(if $(WIFI),node scripts/build.mjs && node scripts/serve.mjs dist 8080 0.0.0.0,npm start)

# The owner's command: build and commit the site to gh-pages for GitHub Pages.
publish:
	bash scripts/publish.sh

# The owner's command: rulesets, merge style, Actions and security settings on GitHub.
github-protect:
	bash scripts/github-protect.sh

.PHONY: setup lint format types unit build budget e2e deps-scan check start publish github-protect
