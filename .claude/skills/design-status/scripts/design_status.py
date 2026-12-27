#!/usr/bin/env python3
"""List the designs that were started and are not finished. Read-only.

  design_status.py [--repo-root PATH] [--no-github]

Unfinished is what `/design-epic` and `/design-review` would pick up: an epic still `Planned`, a spec
named in an epic's build order that has no file, a spec drafted (`Planned` or `Specified`) that no issue or
pull request mentions yet, and a `design/` branch, which is a review left halfway: `design/spec-…` for one spec, `design/epic-NN` for a whole design.
Epic 00 is a fixed bucket and is skipped.

To stay quiet, a drafted spec is listed only if it was updated as recently as the newest finished spec
(`Built` or `Complete`); older ones are only counted, because their status is probably stale. Without
GitHub there is no way to tell a drafted spec from a reviewed one, so none is listed.
"""

import argparse
import json
import re
import subprocess
import sys
from pathlib import Path

SPEC_LINK = re.compile(r"\[\[(spec-\d+-\d+-[^\]|#]+)")


def run(root: Path, *cmd: str) -> str | None:
    done = subprocess.run(cmd, cwd=root, capture_output=True, text=True)
    return done.stdout if done.returncode == 0 else None


def status_of(path: Path) -> str:
    head = path.read_text().split("---")
    match = re.search(r"^status:\s*(.+?)\s*$", head[1], re.M) if len(head) > 2 else None
    return match.group(1) if match else "?"


def updated_of(path: Path) -> str:
    match = re.search(r"^updated:\s*(\d{4}-\d{2}-\d{2})", path.read_text(), re.M)
    return match.group(1) if match else ""


def mentioned(name: str, text: str) -> bool:
    """The spec's file name, or `spec NN-MM` (how pull request titles usually say it), is in the text."""
    ids = re.match(r"spec-(\d+)-(\d+)", name)
    return name in text or bool(ids and re.search(rf"spec[ -]{ids[1]}-{ids[2]}\b", text, re.I))


def issue_text(root: Path) -> str | None:
    """Titles and bodies of every issue and pull request, open or closed, as one string; None if GitHub fails."""
    text = ""
    for page in range(1, 11):
        out = run(root, "gh", "api", "-X", "GET", f"repos/{{owner}}/{{repo}}/issues?state=all&per_page=100&page={page}")
        if out is None:
            return None
        items = json.loads(out)
        text += "\n".join(f"{i['title']}\n{i.get('body') or ''}" for i in items) + "\n"
        if len(items) < 100:
            break
    return text


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--repo-root", default=".")
    parser.add_argument("--no-github", action="store_true")
    args = parser.parse_args()
    root = Path(args.repo_root).resolve()
    docs = root / "docs"
    if not docs.is_dir():
        sys.exit(f"no docs/ in {root}")

    rows: list[tuple[str, str]] = []
    older = 0
    specs = {p.stem: p for p in docs.glob("epic-*/spec-*.md")}
    issues = None if args.no_github else issue_text(root)

    branches = set()
    for ref in (run(root, "git", "branch", "-a", "--format=%(refname:short)") or "").split():
        match = re.search(r"(?:^|/)design/((?:spec|epic)-.+)$", ref)
        if match:
            branches.add(match.group(1))

    for epic in sorted(docs.glob("epic-*/epic-*.md")):
        number = epic.stem.removeprefix("epic-")
        if number == "00":
            continue
        if status_of(epic) == "Planned":
            rows.append((epic.stem, "epic is Planned: its specs are not designed yet"))
        text = epic.read_text()
        build = re.search(r"^## Specs.*?$(.*?)(?=^## |\Z)", text, re.M | re.S)
        for name in dict.fromkeys(SPEC_LINK.findall(build.group(1) if build else "")):
            if name not in specs and name not in branches:
                rows.append((name, f"named in {epic.stem}'s build order, no file yet"))

    for name in sorted(branches):
        rows.append((name, f"review left halfway: branch design/{name}"))

    unchecked = False
    if issues is None:
        unchecked = True
    else:
        done = [updated_of(p) for p in specs.values() if status_of(p) in ("Built", "Complete")]
        newest, older = max(done, default=""), 0
        for name, path in sorted(specs.items()):
            epic_branch = path.parent.name in branches
            if epic_branch or name in branches or status_of(path) not in ("Planned", "Specified") or mentioned(name, issues):
                continue
            if updated_of(path) < newest:
                older += 1
            else:
                rows.append((name, f"{status_of(path)}, drafted, not reviewed (no issue or pull request names it)"))

    if not rows:
        print("Nothing left to design or review.")
    else:
        width = max(len(n) for n, _ in rows)
        print(f"Design started, not finished ({len(rows)}):")
        for name, why in rows:
            print(f"  {name:<{width}}  {why}")
    if unchecked:
        print("Drafted specs not listed: issues and pull requests were not read "
              "(--no-github, or `gh` is not signed in), so a drafted spec cannot be told from a reviewed one.")
    elif older:
        print(f"({older} older spec(s) are still marked Planned or Specified and no issue names them: "
              "their status is probably stale, so they are not listed.)")


if __name__ == "__main__":
    main()
