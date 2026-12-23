#!/usr/bin/env python3
"""Fail when a file copied from the project template was edited or removed here.

Change such a file in the template, then `make update` from there. This cannot say whether the
copy is behind the template: `make status` in the template does.
"""

import hashlib
import json
import sys
from pathlib import Path


def problems(root: Path) -> list[str]:
    manifest = json.loads((root / ".claude" / "template-manifest.json").read_text())
    found = []
    for name, digest in sorted(manifest.items()):
        path = root / name
        if not path.is_file():
            found.append(f"missing: {name}")
        elif hashlib.sha256(path.read_bytes()).hexdigest() != digest:
            found.append(f"differs from the template: {name}")
    return found


if __name__ == "__main__":
    found = problems(Path(__file__).resolve().parent.parent)
    print("\n".join(found) or "template files match")
    sys.exit(1 if found else 0)
