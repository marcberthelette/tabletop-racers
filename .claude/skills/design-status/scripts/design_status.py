#!/usr/bin/env python3
"""List the designs that were started and are not finished. Read-only.

  design_status.py [--repo-root PATH] [--no-github]

Unfinished is what `/design-spec` and `/design-review` would pick up: an epic still `Planned`, a spec
named in an epic's build order that has no file, a spec drafted (`Planned` or `Specified`) with no issue
yet, and a `design/` branch, which is a review left halfway. Epic 00 is a fixed bucket and is skipped.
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


def issue_text(root: Path) -> str | None:
    """Titles and bodies of every issue, open or closed, as one string; None if GitHub is unreachable."""
    text = ""
    for page in range(1, 6):
        out = run(root, "gh", "api", "-X", "GET", f"repos/{{owner}}/{{repo}}/issues?state=all&per_page=100&page={page}")
        if out is None:
            return None
        items = json.loads(out)
        text += "\n".join(f"{i['title']}\n{i.get('body') or ''}" for i in items if "pull_request" not in i) + "\n"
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
    specs = {p.stem: p for p in docs.glob("epic-*/spec-*.md")}
    issues = None if args.no_github else issue_text(root)

    branches = set()
    for ref in (run(root, "git", "branch", "-a", "--format=%(refname:short)") or "").split():
        match = re.search(r"(?:^|/)design/(spec-.+)$", ref)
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

    for name, path in sorted(specs.items()):
        status = status_of(path)
        if name in branches or status not in ("Planned", "Specified"):
            continue
        if issues is None:
            rows.append((name, f"{status}; whether it has an issue was not checked"))
        elif name not in issues:
            rows.append((name, f"{status}, drafted, not reviewed (no issue)"))

    if not rows:
        print("Nothing left to design or review.")
    else:
        width = max(len(n) for n, _ in rows)
        print(f"Design started, not finished ({len(rows)}):")
        for name, why in rows:
            print(f"  {name:<{width}}  {why}")
    if issues is None and not args.no_github:
        print("(GitHub was not reachable: issues not checked.)")


if __name__ == "__main__":
    main()
