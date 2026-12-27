#!/usr/bin/env python3
"""List the open issues with the suggested model and effort and whether work has started. Read-only.

  work_issue_status.py [--repo-root PATH]

Sorted the way `/work-issue` picks with no number: bugs first, then tweaks, then features, lowest number first.
`next` marks the one it would take (it does not look at file overlap with open pull requests, nor at a `blocked` earlier issue of the same epic).
"""

import argparse
import json
import re
import subprocess
import sys
from pathlib import Path

SUGGESTED = re.compile(r"Model:\s*(\w+)\s*·\s*Effort:\s*(\w+)\s*·\s*Size:\s*(\w+)")
CLOSES = re.compile(r"(?:close[sd]?|fix(?:e[sd])?|resolve[sd]?)\s+#(\d+)", re.I)


def api(root: Path, path: str) -> list | None:
    done = subprocess.run(["gh", "api", "-X", "GET", path], cwd=root, capture_output=True, text=True)
    return json.loads(done.stdout) if done.returncode == 0 else None


def pages(root: Path, path: str) -> list | None:
    found: list = []
    for page in range(1, 6):
        items = api(root, f"{path}{'&' if '?' in path else '?'}per_page=100&page={page}")
        if items is None:
            return None
        found += items
        if len(items) < 100:
            break
    return found


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--repo-root", default=".")
    root = Path(parser.parse_args().repo_root).resolve()

    issues = pages(root, "repos/{owner}/{repo}/issues?state=open")
    if issues is None:
        sys.exit("GitHub was not reachable (needs `gh` signed in): nothing to list.")
    issues = [i for i in issues if "pull_request" not in i]
    prs = {}
    for pr in pages(root, "repos/{owner}/{repo}/pulls?state=open") or []:
        for number in CLOSES.findall(pr.get("body") or ""):
            prs[int(number)] = pr["number"]
    heads = subprocess.run(["git", "ls-remote", "--heads", "origin", "auto/issue-*"],
                           cwd=root, capture_output=True, text=True).stdout
    branches = {int(n) for n in re.findall(r"refs/heads/auto/issue-(\d+)", heads)}  # epic branches are `auto/epic-NN`: their issues show as built or started by label and pull request

    def key(issue: dict) -> tuple:
        names = {l["name"] for l in issue["labels"]}
        return ("bug" not in names, "tweak" not in names, issue["number"])

    rows, picked = [], False
    for issue in sorted(issues, key=key):
        n, names = issue["number"], {l["name"] for l in issue["labels"]}
        suggested = SUGGESTED.search(issue.get("body") or "")
        model, effort, size = suggested.groups() if suggested else ("-", "-", "-")
        if "built" in names:
            state = f"built (PR #{prs[n]})" if n in prs else "built"
        elif "in-progress" in names:
            state = "started"
        elif n in prs:
            state = f"started (PR #{prs[n]})"
        elif n in branches:
            state = "started (branch)"
        else:
            state = "not started"
        if "blocked" in names:
            state = "blocked"
        kind = next((k for k in ("bug", "tweak", "feature") if k in names), "-")
        eligible = ("ready" in names and state == "not started" and kind != "-" and size != "big")
        note = ""
        if eligible and not picked:
            picked, note = True, "next"
        elif "ready" not in names:
            note = "not ready"
        elif size == "big":
            note = "big: split"
        rows.append((f"#{n}", kind, model, effort, size, state, note, issue["title"][:60]))

    if not rows:
        print("No open issues.")
        return
    header = ("issue", "kind", "model", "effort", "size", "state", "", "title")
    widths = [max(len(str(r[i])) for r in rows + [header]) for i in range(7)]
    for row in [header] + rows:
        print("  ".join(f"{str(c):<{w}}" for c, w in zip(row[:7], widths)) + "  " + row[7])


if __name__ == "__main__":
    main()
