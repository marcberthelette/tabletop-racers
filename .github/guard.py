#!/usr/bin/env python3
"""Say whether a pull request is `guarded`: it waits for the owner (docs/shared/agent-rules.md).

  guard.py [BASE]    the local branch against BASE (default origin/main); exit 3 when guarded
  guard.py --pr N    in CI: label pull request N and comment why
  guard.py --self-test

It sees only what the changed files show; the agent labels the rest itself.
CI runs the base branch's copy and only reads the pull request through the API.
It flags; GitHub does not block. The merge rule is what holds it.

A project whose layout differs from the template's puts its own rules in `.github/guard_project.py`,
which `make update` never touches. They replace DEFAULT_PATHS; GUARDRAILS always apply. It may define:
  PATHS       list of (regex, why)
  CODE        regex of the files whose lines are searched (default: common code extensions)
  SENSITIVE   regex of the lines that make such a file guarded
  API         path of the OpenAPI file (default api/openapi.json)
  extra(files, read, body)  more reasons; read(path, "base" | "head") is the file's text or None,
                            body is the pull request's text, empty for a local run
  self_test(guarded)        its own assertions
"""

import importlib.util
import json
import os
import re
import subprocess
import sys
import tempfile
from collections.abc import Callable
from pathlib import Path
from types import ModuleType

GUARDRAILS = [
    (r"^\.github/", "guardrails: checks and workflows"),
    (r"^(Makefile|\.golangci\.yml|\.pre-commit-config\.yaml|\.gitleaks[^/]*)$", "guardrails: check configuration"),
    (r"^scripts/(common\.mk|(docs_only|install-tools|openapi_check|wait-checks|github-setup|cloud-setup)\.sh|template_check\.py)$", "guardrails: check configuration"),
    (r"(^|/)tests?/gates/", "guardrails: gate tests"),
    (r"(^\.claude/|(^|/)(CLAUDE|AGENTS)\.md$|^docs/shared/|^docs/(design|epic|code)-review\.md$)", "guardrails: the agent's own limits"),
    (r"^docs/decisions/owner\.md$", "guardrails: owner decisions"),
]
DEFAULT_PATHS = [
    (r"^(Makefile|scripts/|pyproject\.toml|\.golangci\.yml|\.pre-commit-config\.yaml|\.gitleaks)", "guardrails: check configuration"),
    (r"^(frontend/)?(package\.json|eslint\.config\.|\.prettier|tsconfig\.json|playwright\.config\.)", "guardrails: check configuration"),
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

Read = Callable[[str, str], str | None]  # (path, "base" | "head") -> text


def changed(patch: str, sign: str) -> list[str]:
    return [line[1:].strip() for line in patch.split("\n") if line.startswith(sign)]


def load_project() -> ModuleType | None:
    path = Path(__file__).with_name("guard_project.py")
    if not path.is_file():
        return None
    sys.dont_write_bytecode = True
    spec = importlib.util.spec_from_file_location("guard_project", path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def breaks_the_api(old: str, new: str) -> bool:
    root = Path(__file__).resolve().parent.parent
    run("bash", str(root / "scripts" / "install-tools.sh"), "oasdiff")
    with tempfile.TemporaryDirectory() as tmp:
        before, after = Path(tmp, "old.json"), Path(tmp, "new.json")
        before.write_text(old)
        after.write_text(new)
        command = [str(root / ".tools/bin/oasdiff"), "breaking", "--fail-on", "ERR", str(before), str(after)]
        # Any failure counts as a break: a contract that cannot be compared waits for the owner.
        return subprocess.run(command, capture_output=True).returncode != 0


def reasons(
    files: list[dict], read: Read, body: str, project: ModuleType | None, breaking: Callable[[str, str], bool] = breaks_the_api
) -> list[str]:
    paths = GUARDRAILS + (project.PATHS if project else DEFAULT_PATHS)
    code, sensitive = getattr(project, "CODE", CODE), getattr(project, "SENSITIVE", SENSITIVE)
    api = getattr(project, "API", "api/openapi.json")
    found = []
    for file in files:
        name, patch = file["filename"], file.get("patch")
        for path in filter(None, (name, file.get("previous_filename"))):
            found += [f"{why}: {path}" for pattern, why in paths if re.search(pattern, path)]
        base = name.rsplit("/", 1)[-1]
        if api in (name, file.get("previous_filename")):
            old, new = read(api, "base"), read(api, "head")
            if old is not None and (new is None or breaking(old, new)):
                found.append(f"architecture: a breaking API change: {api}")
        if base == "VERSION":
            old, new = read(name, "base"), read(name, "head")
            if old is not None and old.strip().split(".")[0] != (new or "").strip().split(".")[0]:
                found.append(f"architecture: a major version number: {name}")
        is_code = bool(code.search(name))
        if patch is None:
            if base == "go.mod" or is_code:
                found.append(f"no readable diff: {name}")
            continue
        added, removed = changed(patch, "+"), changed(patch, "-")
        if is_code and any(sensitive.search(line) for line in added + removed):
            found.append(f"security: authentication, secrets or encryption: {name}")
        if base == "go.mod":
            old_modules = {m[1] for m in map(MODULE.match, removed) if m}
            new_modules = {m[1] for m in map(MODULE.match, added) if m}
            found += [f"architecture: new dependency: {module}" for module in sorted(new_modules - old_modules)]
            if any("=>" in line for line in added):
                found.append(f"architecture: a replaced dependency: {name}")
    if hasattr(project, "extra"):
        found += project.extra(files, read, body)
    return list(dict.fromkeys(found))


def run(*command: str) -> str:
    return subprocess.run(command, check=True, capture_output=True, text=True).stdout


def local(base: str) -> list[str]:
    fork = run("git", "merge-base", base, "HEAD").strip()
    files = []
    for name in filter(None, run("git", "diff", "--no-renames", "--name-only", "-z", fork, "HEAD").split("\0")):
        diff = run("git", "diff", "--no-renames", "-U0", fork, "HEAD", "--", name)
        start = diff.find("\n@@")
        files.append({"filename": name, "patch": diff[start + 1 :] if start >= 0 else None})

    def read(path: str, side: str) -> str | None:
        done = subprocess.run(["git", "show", f"{fork if side == 'base' else 'HEAD'}:{path}"], capture_output=True, text=True)
        return done.stdout if done.returncode == 0 else None

    return reasons(files, read, "", load_project())


def label(number: int) -> None:
    repo = os.environ["GITHUB_REPOSITORY"]
    pull = f"repos/{repo}/pulls/{number}"
    info = json.loads(run("gh", "api", pull))
    pages = json.loads(run("gh", "api", "--paginate", "--slurp", f"{pull}/files"))
    files = [file for page in pages for file in page]

    def read(path: str, side: str) -> str | None:
        url = f"repos/{repo}/contents/{path}?ref={info[side]['sha']}"
        done = subprocess.run(["gh", "api", "-H", "Accept: application/vnd.github.raw+json", url], capture_output=True, text=True)
        if done.returncode == 0:
            return done.stdout
        if "HTTP 404" in done.stderr:
            return None
        raise RuntimeError(done.stderr)

    why = reasons(files, read, info["body"] or "", load_project())
    # GitHub lists at most 3000 files: anything unlisted is unread, so guarded.
    if len(files) < info["changed_files"]:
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
    def tester(project: ModuleType | None) -> Callable[..., bool]:
        def guarded(name: str, patch: str | None = "+x", old: str | None = None, new: str | None = None, body: str = "", **more: str) -> bool:
            files = [{"filename": name, "patch": patch, **more}]
            return bool(reasons(files, lambda _, side: old if side == "base" else new, body, project, lambda a, b: a != b))

        return guarded

    guarded = tester(None)

    for path in (
        ".github/workflows/x.yml", "Makefile", "scripts/common.mk", "pyproject.toml", ".golangci.yml",
        "frontend/package.json", "backend/tests/gates/test_auth.py", "backend/test/gates/auth_test.go",
        ".claude/skills/a/SKILL.md", "CLAUDE.md", "docs/shared/agent-rules.md", "docs/epic-review.md", "docs/code-review.md", "docs/decisions/owner.md",
        "infra/main.tf", "backend/Dockerfile", "backend/internal/core/auth.go",
        "src/app/session_store.py", ".env.example", "src/app/billing/plan.py",
    ):  # fmt: skip
        assert guarded(path), path
    assert guarded("package.json") and guarded("playwright.config.js") and guarded("tsconfig.json")
    assert guarded("src/shop/purchase.js")
    assert not guarded("src/game/game.js") and not guarded("e2e/game.spec.js")
    assert guarded("moved.md", previous_filename="scripts/common.mk")
    assert guarded("api/openapi.json", old="a", new="b") and guarded("api/openapi.json", old="a", new=None)
    assert not guarded("api/openapi.json", old="a", new="a") and not guarded("api/openapi.json", old=None, new="a")
    assert guarded("VERSION", old="0.9.1", new="1.0.0") and not guarded("VERSION", old="0.9.1", new="0.10.0")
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

    project = load_project()
    if project:
        guarded = tester(project)
        for path in (".github/guard_project.py", "Makefile", "scripts/common.mk", ".claude/skills/a/SKILL.md", "docs/decisions/owner.md"):
            assert guarded(path), path
        if hasattr(project, "self_test"):
            project.self_test(guarded)


if __name__ == "__main__":
    args = sys.argv[1:]
    if args == ["--self-test"]:
        self_test()
    elif args[:1] == ["--pr"]:
        label(int(args[1]))
    else:
        why = local(args[0] if args else "origin/main")
        print("\n".join(why) or "not guarded")
        sys.exit(3 if why else 0)
