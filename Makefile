# `make setup` once, then `make check` decides whether a change is mergeable.
include scripts/common.mk

# Locally `make check E2E_ARGS=--project=pixel` runs one phone; CI sets PW_INSTALL to add system
# libraries. CI runs the box (`quality`, then `android`) and a hosted `iphone` job at the same time;
# `make check` is all of them, one after another.
E2E_ARGS ?=
PW_INSTALL ?= npx playwright install
PW_BROWSERS ?= chromium webkit

setup-tools:
	bash scripts/install-tools.sh gitleaks
	npm ci

setup: setup-tools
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

# The browser tests on one phone: Android is Chromium (`pixel`), iPhone is WebKit (`iphone`).
e2e-android:
	$(MAKE) e2e E2E_ARGS=--project=pixel

e2e-iphone:
	$(MAKE) e2e E2E_ARGS=--project=iphone

# Everything except the browser tests.
quality: docs-check rules-check guard-check secrets-scan lint format types unit budget deps-scan

check: quality e2e

# `make start WIFI=1` also serves the Wi-Fi network, so a phone on it can open the game.
start:
	$(if $(WIFI),node scripts/build.mjs && node scripts/serve.mjs dist 8080 0.0.0.0,npm start)

# The owner's command: build and commit the site to gh-pages for GitHub Pages.
publish:
	bash scripts/publish.sh

# The owner's command: the game's server, on the owner's machine behind the Cloudflare Tunnel
# (docs/current/server.md). Never run by CI or an agent; `make check` only runs its unit tests.
server:
	node scripts/node-version.mjs 24
	node server/main.js

.PHONY: setup-tools setup lint format types unit build budget e2e e2e-android e2e-iphone deps-scan quality check start server publish
