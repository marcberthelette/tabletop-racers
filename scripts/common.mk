# Checks every project shares. Copied from the project template; change it there.
TOOLS := $(CURDIR)/.tools/bin

tools:
	bash scripts/install-tools.sh

docs-check:
	python3 docs/shared/docs_check.py docs

rules-check:
	python3 scripts/template_check.py

guard-check:
	python3 .github/guard.py --self-test

# Only the history of HEAD: a runner that keeps its checkout also has other branches.
secrets-scan:
	$(TOOLS)/gitleaks git --no-banner --redact --log-opts=HEAD .

openapi-check:
	bash scripts/openapi_check.sh

common-check: docs-check rules-check guard-check secrets-scan openapi-check

# What CI runs when only docs, skills or rules changed (scripts/docs_only.sh).
quick-check: docs-check rules-check guard-check secrets-scan

github-setup:
	bash scripts/github-setup.sh

.PHONY: tools docs-check rules-check guard-check secrets-scan openapi-check common-check quick-check github-setup
