#!/usr/bin/env python3
"""Fail on a broken or ambiguous [[wikilink]], and on a `status` property that differs from its Status line.

Part of the project template. Usage: docs_check.py [DOCS_DIR] | --self-test
"""

import re
import sys
import tempfile
from pathlib import Path

FENCE = re.compile(r"^[ \t]*(`{3,}|~{3,}).*?(^[ \t]*\1|\Z)", re.M | re.S)
CODE_SPAN = re.compile(r"(`+).+?\1")
LINK = re.compile(r"\[\[([^\[\]]+)\]\]")


def check(docs: Path) -> list[str]:
    files = [
        "/" + p.relative_to(docs).as_posix().lower()
        for p in docs.rglob("*")
        if p.is_file() and not any(part.startswith(".") for part in p.relative_to(docs).parts)
    ]
    errors = []
    for doc in sorted(docs.rglob("*.md")):
        text = doc.read_text(encoding="utf-8")
        front = re.match(r"\A---\n(.*?)\n---\n", text, re.S)
        body = CODE_SPAN.sub("", FENCE.sub("", text[front.end() if front else 0 :]))
        for link in LINK.findall(body):
            # [[name#heading|alias]]; inside a table the pipe is written \|
            name = link.split("|")[0].split("#")[0].rstrip("\\").strip().lower()
            if not name:
                continue
            found = [f for f in files if f.endswith((f"/{name}", f"/{name}.md"))]
            if len(found) != 1:
                errors.append(f"{doc}: [[{link}]] matches {len(found)} files")
        prop = front and re.search(r"^status:[ \t]*(.+?)[ \t]*$", front[1], re.M)
        if prop:
            line = re.search(r"^\*\*Status:\*\*[ \t]*(.*)$", body, re.M)
            if not line or not re.match(re.escape(prop[1]) + r"(?![A-Za-z])", line[1]):
                found_line = line[1] if line else "no Status line"
                errors.append(f"{doc}: status property '{prop[1]}', but: {found_line}")
    return errors


def self_test() -> None:
    with tempfile.TemporaryDirectory() as tmp:
        docs = Path(tmp)
        (docs / "a").mkdir()
        (docs / "b").mkdir()
        for name in ("one.md", "a/twin.md", "b/twin.md"):
            (docs / name).write_text("x\n")
        good = "---\nstatus: Built\n---\n**Status:** Built — x\n[[one]] [[One#h|alias]] [[a/twin]] [[#h]]\n`[[no]]`\n```\n[[no]]\n```\n"
        (docs / "page.md").write_text(good)
        assert check(docs) == [], check(docs)
        (docs / "page.md").write_text("---\nstatus: Built\n---\n**Status:** Complete\n[[missing]] [[twin]]\n")
        assert len(check(docs)) == 3, check(docs)


if __name__ == "__main__":
    if sys.argv[1:] == ["--self-test"]:
        self_test()
        sys.exit(0)
    problems = check(Path(sys.argv[1] if len(sys.argv) > 1 else "docs"))
    print("\n".join(problems), end="\n" if problems else "")
    sys.exit(1 if problems else 0)
