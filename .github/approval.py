#!/usr/bin/env python3
"""Say whether a pull request's box run waits for the owner's approval (spec 11-04).

  git diff --name-only BASE...HEAD | approval.py    prints true (waits) or false (runs at once)

The list is guard.py's path patterns plus package-lock.json, so one list decides both `guarded`
and approval. guard.py's content checks do not gate approval. CI runs the base branch's copy of
this file and of guard.py, so a pull request cannot edit the list it is judged by.
"""

import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from guard import DEFAULT_PATHS, GUARDRAILS, load_project  # noqa: E402

_project = load_project()
PATHS = GUARDRAILS + (_project.PATHS if _project else DEFAULT_PATHS)

EXTRA = [r"(^|/)package-lock\.json$"]


def waits(files: list[str]) -> bool:
    patterns = [pattern for pattern, _ in PATHS] + EXTRA
    return any(re.search(pattern, name) for name in files for pattern in patterns)


if __name__ == "__main__":
    names = [line.strip() for line in sys.stdin if line.strip()]
    print("true" if waits(names) else "false")
