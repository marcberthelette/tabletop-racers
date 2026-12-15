#!/usr/bin/env python3
"""Say whether a pull request is `guarded`: it waits for the owner (docs/shared/agent-rules.md).

  guard.py [BASE]    the local branch against BASE (default origin/main); exit 3 when guarded
  guard.py --pr N    in CI: label pull request N and comment why
  guard.py --self-test

It sees only what the changed files show; the agent labels the rest itself.
CI runs the base branch's copy and only reads the pull request through the API.
It flags; GitHub does not block. The merge rule is what holds it.
"""

import json
import os
import re
import subprocess
import sys

PATHS = [
    (r"^\.github/", "guardrails: checks and workflows"),
    (r"^(Makefile|scripts/|pyproject\.toml|\.golangci\.yml|\.pre-commit-config\.yaml|\.gitleaks)", "guardrails: check configuration"),
    (r"^(frontend/)?(package\.json|eslint\.config\.|\.prettier|tsconfig\.json|playwright\.config\.)", "guardrails: check configuration"),
    (r"(^|/)tests?/gates/", "guardrails: gate tests"),
    (r"(^\.claude/|(^|/)(CLAUDE|AGENTS)\.md$|^docs/shared/|^docs/design-review\.md$)", "guardrails: the agent's own limits"),
    (r"^docs/decisions/owner\.md$", "guardrails: owner decisions"),
    (r"^api/", "architecture: the API contract"),
    (r"^(server|src/game)/", "architecture: code the server runs (owner answer #14 of spec 09-01)"),
    (r"(^|/)requirements[^/]*\.txt$", "architecture: dependencies"),
    (r"(^infra/|(^|/)(Dockerfile|docker-compose[^/]*|compose\.ya?ml)$|\.tf$)", "architecture and money: infrastructure"),
    (r"(?i)(^|/)[^/]*(auth|security|session|permission|crypto|secret|\.env)[^/]*(/|$)", "security"),
    (r"(?i)(billing|payment|stripe|paypal|purchase|adsense|admob)", "money: payments"),
]
CODE = re.compile(r"\.(py|go|js|jsx|ts|tsx|mjs|cjs)$")
SENSITIVE = re.compile(
    r"api_?key|authorization|password|secret|\bjwt\b|set_?cookie|\"crypto/|\bhashlib\b|\bhmac\b", re.I
)
MODULE = re.compile(r"^(?:require\s+)?(\S+\.\S+)\s+v\d")


def changed(patch: str, sign: str) -> list[str]:
    return [line[1:].strip() for line in patch.split("\n") if line.startswith(sign)]


def reasons(files: list[dict]) -> list[str]:
    found = []
    for file in files:
        name, patch = file["filename"], file.get("patch")
        for path in filter(None, (name, file.get("previous_filename"))):
            found += [f"{why}: {path}" for pattern, why in PATHS if re.search(pattern, path)]
        base = name.rsplit("/", 1)[-1]
        is_code = bool(CODE.search(name))
        if patch is None:
            if base == "go.mod" or is_code:
                found.append(f"no readable diff: {name}")
            continue
        added, removed = changed(patch, "+"), changed(patch, "-")
        if is_code and any(SENSITIVE.search(line) for line in added + removed):
            found.append(f"security: authentication, secrets or encryption: {name}")
        if base == "go.mod":
            old = {m[1] for m in map(MODULE.match, removed) if m}
            new = {m[1] for m in map(MODULE.match, added) if m}
            found += [f"architecture: new dependency: {module}" for module in sorted(new - old)]
            if any("=>" in line for line in added):
                found.append(f"architecture: a replaced dependency: {name}")
    return list(dict.fromkeys(found))


def run(*command: str) -> str:
    return subprocess.run(command, check=True, capture_output=True, text=True).stdout


def local_files(base: str) -> list[dict]:
    span = f"{base}...HEAD"
    names = run("git", "diff", "--no-renames", "--name-only", "-z", span).split("\0")
    files = []
    for name in filter(None, names):
        diff = run("git", "diff", "--no-renames", "-U0", span, "--", name)
        start = diff.find("\n@@")
        files.append({"filename": name, "patch": diff[start + 1 :] if start >= 0 else None})
    return files


def label(number: int) -> None:
    repo = os.environ["GITHUB_REPOSITORY"]
    pull = f"repos/{repo}/pulls/{number}"
    pages = json.loads(run("gh", "api", "--paginate", "--slurp", f"{pull}/files"))
    files = [file for page in pages for file in page]
    why = reasons(files)
    # GitHub lists at most 3000 files: anything unlisted is unread, so guarded.
    if len(files) < json.loads(run("gh", "api", pull))["changed_files"]:
        why.append("too many files to read")
    print("\n".join(why) or "not guarded")
    if not why:
        return
    subprocess.run(["gh", "api", f"repos/{repo}/labels", "-f", "name=guarded", "-f", "color=B60205"], capture_output=True)
    run("gh", "api", f"repos/{repo}/issues/{number}/labels", "-f", "labels[]=guarded")
    marker = "<!-- guard -->"
    body = f"{marker}\n**Guarded**: this waits for the owner.\n\n" + "\n".join(f"- `{line.replace('`', '')}`" for line in why)
    comments = json.loads(run("gh", "api", "--paginate", "--slurp", f"repos/{repo}/issues/{number}/comments"))
    mine = [c for page in comments for c in page if c["user"]["login"] == "github-actions[bot]" and marker in c["body"]]
    if mine:
        run("gh", "api", "-X", "PATCH", f"repos/{repo}/issues/comments/{mine[0]['id']}", "-f", f"body={body}")
    else:
        run("gh", "api", f"repos/{repo}/issues/{number}/comments", "-f", f"body={body}")


def self_test() -> None:
    def guarded(name: str, patch: str | None = "+x", **more: str) -> bool:
        return bool(reasons([{"filename": name, "patch": patch, **more}]))

    for path in (
        ".github/workflows/x.yml", "Makefile", "scripts/common.mk", "pyproject.toml", ".golangci.yml",
        "frontend/package.json", "backend/tests/gates/test_auth.py", "backend/test/gates/auth_test.go",
        ".claude/skills/a/SKILL.md", "CLAUDE.md", "docs/shared/agent-rules.md", "docs/decisions/owner.md",
        "api/openapi.json", "infra/main.tf", "backend/Dockerfile", "backend/internal/core/auth.go",
        "src/app/session_store.py", ".env.example", "src/app/billing/plan.py",
    ):  # fmt: skip
        assert guarded(path), path
    assert guarded("package.json") and guarded("playwright.config.js") and guarded("tsconfig.json")
    assert guarded("src/shop/purchase.js")
    assert guarded("src/game/game.js") and guarded("server/app.js")
    assert not guarded("src/ui/game.js") and not guarded("e2e/game.spec.js")
    assert guarded("moved.md", previous_filename="api/openapi.json")
    assert guarded("backend/internal/a/a.go", '+\t"crypto/sha256"')
    assert guarded("src/app/a.py", '+API_KEY = os.environ["X"]')
    assert guarded("backend/go.mod", "+\tgithub.com/new/dep v1.0.0")
    assert guarded("backend/go.mod", "+replace a.com/b => ../b")
    assert guarded("backend/go.mod", None)
    assert not guarded("backend/go.mod", "-\tgithub.com/a/dep v1.0.0\n+\tgithub.com/a/dep v1.1.0")
    assert not guarded("backend/internal/services/greet.go", "+x := 1")
    assert not guarded("fullstack/src/app/ui/views/home.py", "+x = 1")
    assert not guarded("docs/decisions/agent.md")
    assert not guarded("docs/epic-02/spec-02-01-login.md", "+password rules")


if __name__ == "__main__":
    args = sys.argv[1:]
    if args == ["--self-test"]:
        self_test()
    elif args[:1] == ["--pr"]:
        label(int(args[1]))
    else:
        why = reasons(local_files(args[0] if args else "origin/main"))
        print("\n".join(why) or "not guarded")
        sys.exit(3 if why else 0)
