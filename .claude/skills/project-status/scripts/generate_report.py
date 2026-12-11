#!/usr/bin/env python3
"""
generate_report.py — walk the product overview doc, docs/codenames.md, docs/epic-*/
(epic docs, decisions logs, specs), query GitHub for bug issues/PRs, and produce a
single self-contained static HTML report grouped by milestone.

Reads:
    docs/canopy_overview.md (or docs/product_overview.md) — one-paragraph blurb only
    docs/codenames.md — milestone name/codename/version-tag lookup, if present
    docs/epic-XX/epic-XX.md — including its **Milestone:** field, used to group epics
    docs/epic-XX/decisions.md
    docs/epic-XX/spec-XX-YY-shortname.md

Epics are grouped into milestone tabs by their epic-XX.md `**Milestone:** N` field;
each milestone tab then lists its epics, each with its own Specs/Decisions tab pair.

Usage:
    python3 generate_report.py [--repo-root .] [--output project-status.html] [--no-github]

Design goals:
    - Stdlib only (no pip deps).
    - Degrades gracefully if `gh` isn't installed/authenticated.
    - Deterministic output for the same repo state.
"""
import argparse
import html
import json
import re
import subprocess
import sys
from datetime import datetime, timezone
from pathlib import Path

# The closed list of statuses (first word(s) of a **Status:** line; anything after is a
# date or a note). Order is the lifecycle; the last two are exits.
STATUS_LINE_MAX = 120

STATUSES = ("Planned", "Specified", "In progress", "Built", "Complete", "Superseded", "Dropped")
FINISHED = {"Complete", "Superseded", "Dropped"}
STATUS_ORDER = {name: i for i, name in enumerate(STATUSES)}
STATUS_CLASS = {
    "Planned": "status-not-started", "Specified": "status-specified",
    "In progress": "status-in-progress", "Built": "status-built",
    "Complete": "status-done", "Superseded": "status-exit", "Dropped": "status-exit",
}


def mini_markdown_to_html(text: str) -> str:
    """Small, dependency-free markdown->HTML converter covering what our docs actually
    use: headers, bold, checkboxes, bullet lists, blockquotes, paragraphs, code spans."""
    lines = text.split("\n")
    out = []
    in_list = False

    def close_list():
        nonlocal in_list
        if in_list:
            out.append("</ul>")
            in_list = False

    for line in lines:
        stripped = line.strip()

        header_match = re.match(r"^(#{1,4})\s+(.*)", stripped)
        if header_match:
            close_list()
            level = len(header_match.group(1))
            out.append(f"<h{level}>{_inline(header_match.group(2))}</h{level}>")
            continue

        blockquote_match = re.match(r"^>\s*(.*)", stripped)
        if blockquote_match:
            close_list()
            out.append(f"<blockquote>{_inline(blockquote_match.group(1))}</blockquote>")
            continue

        checkbox_match = re.match(r"^- \[([ xX])\]\s+(.*)", stripped)
        if checkbox_match:
            if not in_list:
                out.append("<ul class='checklist'>")
                in_list = True
            checked = checkbox_match.group(1).lower() == "x"
            cls = "checked" if checked else "unchecked"
            mark = "&#10003;" if checked else "&#9744;"
            out.append(f"<li class='{cls}'><span class='mark'>{mark}</span> {_inline(checkbox_match.group(2))}</li>")
            continue

        bullet_match = re.match(r"^-\s+(.*)", stripped)
        if bullet_match:
            if not in_list:
                out.append("<ul>")
                in_list = True
            out.append(f"<li>{_inline(bullet_match.group(1))}</li>")
            continue

        if not stripped:
            close_list()
            continue

        close_list()
        out.append(f"<p>{_inline(stripped)}</p>")

    close_list()
    return "\n".join(out)


def _inline(text: str) -> str:
    text = html.escape(text)
    text = re.sub(r"\*\*(.+?)\*\*", r"<strong>\1</strong>", text)
    text = re.sub(r"`([^`]+?)`", r"<code>\1</code>", text)
    return text


CONTRACT_VALUES = ("None", "Not yet determined", "Not yet validated", "Validated")

EPIC_KINDS = ("Feature", "Operations", "Review", "Verification", "Hardening")

def normalize_status(raw: str) -> str | None:
    """Return the status a **Status:** line starts with, if it is one of STATUSES."""
    for name in sorted(STATUSES, key=len, reverse=True):
        if re.match(rf"{re.escape(name)}\b", raw, re.IGNORECASE):
            return name
    return None


def parse_status_block(text: str, label: str = "") -> tuple[str, bool]:
    """Read the **Status:** line. A missing or unknown value prints a warning and is
    inferred from the Acceptance Criteria checkboxes. Returns (status, was_inferred)."""
    status_match = re.search(r"^\*\*Status:\*\*\s*(.+)$", text, re.MULTILINE)
    ac_matches = re.findall(r"^- \[([ xX])\]", text, re.MULTILINE)
    total_ac = len(ac_matches)
    done_ac = sum(1 for m in ac_matches if m.lower() == "x")

    raw_status = status_match.group(1).strip() if status_match else None
    if raw_status and len(raw_status) > STATUS_LINE_MAX:
        print(f"warning: {label or 'a file'}: the Status line is {len(raw_status)} characters (limit {STATUS_LINE_MAX}); keep the state, the date and one short note, and move the rest under '## Status notes'", file=sys.stderr)
    status = normalize_status(raw_status) if raw_status else None
    if status is None:
        what = f"'{raw_status[:40]}' is not one of {', '.join(STATUSES)}" if raw_status else "has no **Status:** line"
        print(f"warning: {label or 'a file'}: status {what}; inferred from its checkboxes", file=sys.stderr)
        if total_ac == 0 or done_ac == 0:
            status = "Planned"
        elif done_ac == total_ac:
            status = "Complete"
        else:
            status = "In progress"
        return status, True
    return status, False


def extract_summary(text: str) -> str:
    """First paragraph of the spec's Outcome (or older Goal) section, as plain escaped text for a table cell."""
    goal_match = re.search(r"^##\s+(?:Outcome|Goal)\s*\n(.+?)(?=\n##|\Z)", text, re.MULTILINE | re.DOTALL)
    if not goal_match:
        return ""
    first_para = goal_match.group(1).strip().split("\n\n", 1)[0]
    first_para = first_para.split("```", 1)[0].strip()
    first_para = re.sub(r"\s+", " ", first_para)
    first_para = first_para.replace("`", "").replace("**", "")
    return html.escape(first_para)


def parse_spec(path: Path) -> dict:
    text = path.read_text()
    title_match = re.search(r"^#\s+Spec\s+[\w-]+:\s*(.+)$", text, re.MULTILINE)
    status, inferred = parse_status_block(text, path.name)
    if status == "Complete" and re.search(r"^\s*- \[ \]", text, re.MULTILINE):
        print(f"warning: {path.name}: Complete but has an unchecked '- [ ]' criterion (check it, or strike it through with a reason)", file=sys.stderr)
    ac_matches = re.findall(r"^- \[([ xX])\]", text, re.MULTILINE)
    return {
        "path": path,
        "title": title_match.group(1).strip() if title_match else path.stem,
        "summary_html": extract_summary(text),
        "status": status,
        "inferred": inferred,
        "ac_done": sum(1 for m in ac_matches if m.lower() == "x"),
        "ac_total": len(ac_matches),
    }


def parse_epic(epic_dir: Path) -> dict:
    epic_num = epic_dir.name.replace("epic-", "")
    epic_md = epic_dir / f"epic-{epic_num}.md"
    decisions_md = epic_dir / "decisions.md"

    title = f"Epic {epic_num}"
    status = "Planned"
    goal_html = ""
    milestone = None
    kind = None
    contract = None
    if epic_md.exists():
        text = epic_md.read_text()
        title_match = re.search(r"^#\s+Epic\s+[\w-]+\s*—\s*(.+)$", text, re.MULTILINE)
        if title_match:
            title = f"Epic {epic_num} — {title_match.group(1).strip()}"
        status, _ = parse_status_block(text, epic_md.name)
        milestone_match = re.search(r"^\*\*Milestone:\*\*\s*(\d+)", text, re.MULTILINE)
        if milestone_match:
            milestone = int(milestone_match.group(1))
        kind_match = re.search(r"^\*\*Kind:\*\*[ \t]*(.+?)[ \t]*(?:—.*)?$", text, re.MULTILINE)
        if kind_match:
            kind = kind_match.group(1).strip()
            if kind not in EPIC_KINDS:
                print(f"warning: epic {epic_num}: Kind '{kind}' is not one of {', '.join(EPIC_KINDS)}", file=sys.stderr)
        contract_match = re.search(r"^\*\*Cross-repo contract:\*\*[ \t]*(.+)$", text, re.MULTILINE)
        if contract_match:
            raw = contract_match.group(1).strip()
            contract = next((v for v in CONTRACT_VALUES if raw.startswith(v)), None)
            if contract is None:
                print(f"warning: epic {epic_num}: Cross-repo contract '{raw[:40]}' does not start with one of {', '.join(CONTRACT_VALUES)}", file=sys.stderr)
        goal_match = re.search(r"^##\s+Goal\s*\n(.+?)(?=\n##|\Z)", text, re.MULTILINE | re.DOTALL)
        if goal_match:
            goal_html = mini_markdown_to_html(goal_match.group(1).strip())

    decisions_html = ""
    decision_count = 0
    # decisions.md is the record once it exists; until then a small epic keeps its
    # decisions in a "## Decisions" section of its own epic-XX.md.
    dtext = None
    if decisions_md.exists():
        dtext = decisions_md.read_text()
    elif epic_md.exists():
        section = re.search(r"^##\s+Decisions\b[^\n]*\n(.+?)(?=^##\s|\Z)", epic_md.read_text(), re.MULTILINE | re.DOTALL)
        if section:
            dtext = section.group(1)
    if dtext is not None:
        decision_lines = re.findall(r"^-\s+(.*)$", dtext, re.MULTILINE)
        decision_count = len(decision_lines)
        if decision_lines:
            decisions_html = "<ul class='one-liners'>" + "".join(f"<li>{_inline(d)}</li>" for d in decision_lines) + "</ul>"

    specs = [parse_spec(p) for p in sorted(epic_dir.glob(f"spec-{epic_num}-*.md"))]

    return {
        "num": epic_num,
        "title": title,
        "status": status,
        "milestone": milestone,
        "kind": kind,
        "contract": contract,
        "goal_html": goal_html,
        "decisions_html": decisions_html,
        "decision_count": decision_count,
        "specs": specs,
    }


def collect_epics(repo_root: Path) -> list[dict]:
    docs_dir = repo_root / "docs"
    if not docs_dir.exists():
        return []
    epic_dirs = sorted(p for p in docs_dir.glob("epic-*") if p.is_dir())
    return [parse_epic(d) for d in epic_dirs]


def parse_codenames_table(repo_root: Path) -> dict[int, dict]:
    """Read the '## Assigned codenames' table in docs/codenames.md, if present.
    Returns {milestone_num: {"name": ..., "codename": ... | None, "version_tag": ..., "codenames_status": ...}}."""
    path = repo_root / "docs" / "codenames.md"
    if not path.exists():
        return {}
    text = path.read_text()
    section_match = re.search(r"^##\s+Assigned codenames\s*\n(.+?)(?=\n##\s|\Z)", text, re.MULTILINE | re.DOTALL)
    if not section_match:
        return {}
    table = {}
    row_re = re.compile(r"^\|\s*(\d+)\s*\|\s*(.+?)\s*\|\s*(.+?)\s*\|\s*(.+?)\s*\|\s*(.+?)\s*\|$")
    for line in section_match.group(1).splitlines():
        m = row_re.match(line.strip())
        if not m:
            continue
        num, name, codename, version_tag, codenames_status = m.groups()
        codename = codename.strip("`")
        table[int(num)] = {
            "name": name,
            "codename": None if codename == "—" else codename,
            "version_tag": version_tag,
            "codenames_status": codenames_status,
        }
    return table


def group_by_milestone(epics: list[dict], codenames: dict[int, dict]) -> list[dict]:
    """Group epics by their declared Milestone number, ordered ascending, enriched
    with the codenames.md row for that milestone where one exists."""
    by_num: dict[int, list[dict]] = {}
    for epic in epics:
        by_num.setdefault(epic["milestone"], []).append(epic)

    milestones = []
    for num in sorted(k for k in by_num if k is not None):
        milestone_epics = by_num[num]
        statuses = {e["status"] for e in milestone_epics}
        if statuses <= FINISHED:
            status = "Complete"
        elif statuses <= {"Planned", "Specified"}:
            status = "Planned"
        else:
            status = "In progress"
        info = codenames.get(num, {})
        milestones.append({
            "num": num,
            "name": info.get("name"),
            "codename": info.get("codename"),
            "version_tag": info.get("version_tag"),
            "status": status,
            "epics": milestone_epics,
        })

    unassigned = by_num.get(None, [])
    if unassigned:
        milestones.append({
            "num": None, "name": "Unassigned", "codename": None, "version_tag": None,
            "status": "In progress", "epics": unassigned,
        })
    return milestones


OVERVIEW_CANDIDATES = ("canopy_overview.md", "product_overview.md")


def extract_overview_blurb(text: str) -> str:
    """The doc's one-paragraph pitch: skip the H1 title and any leading blockquote
    metadata block, then take the first plain paragraph found."""
    lines = text.split("\n")
    i = 0

    def skip_blank(i: int) -> int:
        while i < len(lines) and not lines[i].strip():
            i += 1
        return i

    i = skip_blank(i)
    if i < len(lines) and lines[i].lstrip().startswith("#"):
        i += 1
    i = skip_blank(i)
    while i < len(lines) and lines[i].lstrip().startswith(">"):
        i += 1
    i = skip_blank(i)

    para_lines = []
    while i < len(lines) and lines[i].strip() and not lines[i].lstrip().startswith((">", "#")):
        para_lines.append(lines[i].strip())
        i += 1

    para = re.sub(r"\s+", " ", " ".join(para_lines)).strip()
    para = para.replace("**", "").replace("`", "")
    return html.escape(para)


def collect_product_overview(repo_root: Path) -> dict:
    docs_dir = repo_root / "docs"
    path = next((docs_dir / name for name in OVERVIEW_CANDIDATES if (docs_dir / name).exists()), None)
    if path is None:
        return {"exists": False, "empty": False, "blurb_html": "", "name": OVERVIEW_CANDIDATES[-1]}
    text = re.sub(r"\A---\n.*?\n---\n", "", path.read_text(), flags=re.DOTALL)
    if not text.strip():
        return {"exists": True, "empty": True, "blurb_html": "", "name": path.name}
    return {"exists": True, "empty": False, "blurb_html": extract_overview_blurb(text), "name": path.name}


def gh(*args: str) -> list[dict] | None:
    try:
        result = subprocess.run(
            ["gh", *args, "--json", "number,title,state,url,body,labels"],
            capture_output=True, text=True, timeout=30, check=True,
        )
        return json.loads(result.stdout)
    except (subprocess.CalledProcessError, FileNotFoundError, subprocess.TimeoutExpired, json.JSONDecodeError):
        return None


def collect_bugs(use_github: bool) -> dict:
    if not use_github:
        return {"available": False, "reason": "GitHub lookup disabled (--no-github)", "bugs": []}
    issues = gh("issue", "list", "--label", "bug", "--state", "all", "--limit", "200")
    if issues is None:
        return {"available": False, "reason": "`gh` not installed, not authenticated, or not run inside a repo", "bugs": []}
    prs = gh("pr", "list", "--label", "bug-fix", "--state", "all", "--limit", "200") or []
    bugs = []
    for issue in issues:
        num = issue["number"]
        linked_pr = None
        for pr in prs:
            body = pr.get("body") or ""
            if re.search(rf"\b(fixes|closes|resolves)\s+#{num}\b", body, re.IGNORECASE):
                linked_pr = pr
                break
        if issue["state"].upper() == "CLOSED":
            status = "Fixed"
        elif linked_pr is not None and linked_pr["state"].upper() == "OPEN":
            status = "In Review"
        elif linked_pr is not None:
            status = "PR Closed (unmerged)"
        else:
            status = "Open"
        bugs.append({
            "number": num, "title": issue["title"], "url": issue["url"],
            "status": status, "pr_url": linked_pr["url"] if linked_pr else None,
        })
    return {"available": True, "reason": None, "bugs": bugs}


def render_epic_html(epic: dict) -> str:
    badge_cls = STATUS_CLASS.get(epic["status"], "status-not-started")
    done_specs = sum(1 for s in epic["specs"] if s["status"] in FINISHED)
    out = f"<div class='epic'><h3>{html.escape(epic['title'])} <span class='badge {badge_cls}'>{html.escape(epic['status'])}</span>"
    if epic.get("kind"):
        out += f" <span class='kind'>{html.escape(epic['kind'])}</span>"
    if epic.get("contract") == "Not yet validated":
        out += " <span class='badge contract-warn' title='A shared surface exists and the spike is owed (CLAUDE.md, the cross-repo contract gate)'>contract: not yet validated</span>"
    elif epic.get("contract") == "Not yet determined":
        out += " <span class='badge contract-warn' title='The cross-repo contract has not been determined for this epic'>contract: not determined</span>"
    out += "</h3>"
    if epic["goal_html"]:
        out += f"<p class='epic-summary'>{epic['goal_html']}</p>"

    out += f"<div class='tabs' data-epic='{html.escape(epic['num'])}'>"
    out += "<div class='tab-buttons' role='tablist'>"
    out += f"<button type='button' class='tab-btn active' data-tab='specs'>Specs <span class='muted'>({done_specs}/{len(epic['specs'])} done)</span></button>"
    out += f"<button type='button' class='tab-btn' data-tab='decisions'>Decisions <span class='muted'>({epic['decision_count']})</span></button>"
    out += "</div>"

    out += "<div class='tab-panel' data-tab='specs'>"
    if epic["specs"]:
        out += "<table class='spec-table'><tr><th>Spec</th><th>Summary</th><th>Status</th></tr>"
        for s in sorted(epic["specs"], key=lambda s: STATUS_ORDER[s["status"]]):
            s_badge = STATUS_CLASS[s["status"]]
            inferred_note = " <span class='muted inferred'>(inferred)</span>" if s["inferred"] else ""
            out += (
                f"<tr><td>{html.escape(s['title'])}<br><span class='muted file-path'>{html.escape(str(s['path']))}</span></td>"
                f"<td>{s['summary_html']}</td>"
                f"<td><span class='badge {s_badge}'>{html.escape(s['status'])}</span>{inferred_note}</td></tr>"
            )
        out += "</table>"
    else:
        out += "<p class='muted'>No specs yet.</p>"
    out += "</div>"

    out += "<div class='tab-panel' data-tab='decisions' hidden>"
    out += epic["decisions_html"] if epic["decisions_html"] else "<p class='muted'>No decisions logged yet.</p>"
    out += "</div>"

    out += "</div></div>"
    return out


def render_milestones_html(milestones: list[dict]) -> str:
    if not milestones:
        return "<p class='muted'>No epics found under docs/epic-*/.</p>"

    out = "<div class='milestone-tabs'>"
    out += "<div class='milestone-tab-buttons' role='tablist'>"
    for i, m in enumerate(milestones):
        active = " active" if i == 0 else ""
        label = f"Milestone {m['num']}" if m["num"] is not None else m["name"]
        if m["name"] and m["num"] is not None:
            label += f" — {m['name']}"
        out += f"<button type='button' class='milestone-tab-btn{active}' data-milestone-tab='{i}'>{html.escape(label)}</button>"
    out += "</div>"

    for i, m in enumerate(milestones):
        hidden = "" if i == 0 else " hidden"
        badge_cls = STATUS_CLASS.get(m["status"], "status-not-started")
        out += f"<div class='milestone-tab-panel'{hidden} data-milestone-tab='{i}'>"
        header = f"Milestone {m['num']} — {m['name']}" if m["num"] is not None else m["name"]
        out += f"<h3>{html.escape(header)} <span class='badge {badge_cls}'>{html.escape(m['status'])}</span></h3>"
        if m["num"] is not None:
            codename_text = m["codename"] if m["codename"] else "not yet assigned"
            out += f"<p class='muted'>Codename: {html.escape(codename_text)} · Version tag: {html.escape(m['version_tag'] or '—')}</p>"
        for epic in m["epics"]:
            out += render_epic_html(epic)
        out += "</div>"

    out += "</div>"
    return out


def render_html(repo_name: str, overview: dict, milestones: list[dict], bugs: dict) -> str:
    generated_at = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC")

    if not overview["exists"]:
        overview_html = f"<p class='muted'>No docs/{html.escape(overview['name'])} found.</p>"
    elif overview["empty"]:
        overview_html = "<p class='muted'>(empty — no content yet)</p>"
    else:
        overview_html = (
            f"<p>{overview['blurb_html']}</p>"
            f"<p class='muted'>See <code>docs/{html.escape(overview['name'])}</code> for the full product overview.</p>"
        )

    milestones_html = render_milestones_html(milestones)

    if not bugs["available"]:
        bugs_html = f"<p class='muted'>Bug data unavailable: {html.escape(bugs['reason'])}</p>"
    elif not bugs["bugs"]:
        bugs_html = "<p class='muted'>No issues labeled \"bug\" found.</p>"
    else:
        bug_status_class = {
            "Open": "status-not-started", "In Review": "status-in-progress",
            "Fixed": "status-done", "PR Closed (unmerged)": "status-not-started",
        }
        bugs_html = "<table class='spec-table'><tr><th>#</th><th>Title</th><th>Status</th><th>Links</th></tr>"
        for b in sorted(bugs["bugs"], key=lambda b: b["number"]):
            cls = bug_status_class.get(b["status"], "status-not-started")
            links = f"<a href='{html.escape(b['url'])}'>issue</a>"
            if b["pr_url"]:
                links += f" · <a href='{html.escape(b['pr_url'])}'>PR</a>"
            bugs_html += (
                f"<tr><td>#{b['number']}</td><td>{html.escape(b['title'])}</td>"
                f"<td><span class='badge {cls}'>{html.escape(b['status'])}</span></td><td>{links}</td></tr>"
            )
        bugs_html += "</table>"

    return f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<title>Project Status — {html.escape(repo_name)}</title>
<style>

  :root {{
    --bg: #15171c;
    --fg: #e6e6e6;
    --muted: #8b929e;
    --border: #2c2f36;
    --border-strong: #3a3e47;
    --surface: #1b1e24;
    --link: #7aa2f7;
  }}
  body {{ font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; max-width: 900px; margin: 2rem auto; padding: 0 1.5rem; color: var(--fg); background: var(--bg); line-height: 1.5; }}
  a {{ color: var(--link); }}
  h1 {{ border-bottom: 2px solid var(--border); padding-bottom: 0.5rem; }}
  h2 {{ margin-top: 2.5rem; }}
  h3 {{ margin-bottom: 0.3rem; }}
  h4 {{ margin: 1.2rem 0 0.3rem; font-size: 0.95em; text-transform: uppercase; color: var(--muted); letter-spacing: 0.02em; }}
  .muted {{ color: var(--muted); font-size: 0.9em; }}
  .file-path {{ font-family: monospace; }}
  .inferred {{ font-style: italic; }}
  .generated {{ color: var(--muted); font-size: 0.85em; margin-bottom: 2rem; }}
  .epic {{ margin-bottom: 2.5rem; padding-bottom: 1.5rem; border-bottom: 1px solid var(--border); }}
  .epic-summary {{ color: var(--fg); }}
  blockquote {{ color: var(--muted); border-left: 3px solid var(--border-strong); padding-left: 0.8rem; margin: 0.5rem 0; font-size: 0.9em; }}
  ul.one-liners {{ margin: 0.3rem 0; padding-left: 1.3rem; }}
  ul.one-liners li {{ margin: 0.2rem 0; }}
  .spec-table {{ width: 100%; border-collapse: collapse; margin-top: 0.5rem; }}
  .spec-table th, .spec-table td {{ text-align: left; padding: 0.5rem 0.75rem; border-bottom: 1px solid var(--border); vertical-align: top; }}
  .spec-table th {{ background: var(--surface); font-size: 0.85em; text-transform: uppercase; color: var(--muted); }}
  .contract-warn {{ background: #fbbf2433; color: #b45309; border: 1px solid #fbbf2466; margin-left: 0.4em; }}
  .kind {{ font-size: 0.75em; font-weight: 600; opacity: 0.7; text-transform: uppercase; letter-spacing: 0.04em; margin-left: 0.4em; }}
  .badge {{ display: inline-block; padding: 0.15em 0.6em; border-radius: 1em; font-size: 0.85em; font-weight: 600; }}
  .status-not-started {{ background: #33363d; color: #c3c7ce; }}
  .status-in-progress {{ background: #4d3e14; color: #f5cc6b; }}
  .status-ongoing {{ background: #113b47; color: #7fd4ee; }}
  .status-specified {{ background: #26334d; color: #9db8f0; }}
  .status-built {{ background: #3b2a4d; color: #d2a8ff; }}
  .status-exit {{ background: #2a2c31; color: #8b9099; text-decoration: line-through; }}
  .status-done {{ background: #17422a; color: #7fdba0; }}
  ul.checklist {{ list-style: none; padding-left: 0.5rem; }}
  ul.checklist li.checked .mark {{ color: #7fdba0; }}
  ul.checklist li.unchecked .mark {{ color: var(--muted); }}
  .tabs {{ margin-top: 1rem; }}
  .tab-buttons {{ display: flex; gap: 0.25rem; border-bottom: 1px solid var(--border-strong); }}
  .tab-btn {{ font: inherit; cursor: pointer; background: none; border: none; border-bottom: 2px solid transparent; padding: 0.5rem 0.9rem; color: var(--muted); }}
  .tab-btn:hover {{ color: var(--fg); }}
  .tab-btn.active {{ color: var(--fg); border-bottom-color: var(--fg); font-weight: 600; }}
  .tab-panel {{ padding-top: 0.75rem; }}
  .milestone-tabs {{ margin-top: 1rem; }}
  .milestone-tab-buttons {{ display: flex; flex-wrap: wrap; gap: 0.4rem; border-bottom: 1px solid var(--border-strong); margin-bottom: 1.5rem; }}
  .milestone-tab-btn {{ font: inherit; font-size: 1.05em; cursor: pointer; background: var(--surface); border: 1px solid var(--border-strong); border-bottom: none; border-radius: 0.4rem 0.4rem 0 0; padding: 0.6rem 1.1rem; color: var(--muted); }}
  .milestone-tab-btn:hover {{ color: var(--fg); }}
  .milestone-tab-btn.active {{ color: var(--fg); background: var(--bg); font-weight: 600; box-shadow: inset 0 2px 0 var(--link); }}
  .milestone-tab-panel {{ padding-top: 0.5rem; }}

</style>
</head>
<body>
<h1>Project Status — {html.escape(repo_name)}</h1>
<p class="generated">Generated {generated_at}</p>

<h2>Product Overview</h2>
{overview_html}

<h2>Milestones</h2>
{milestones_html}

<h2>Bugs</h2>
{bugs_html}

<script>

document.querySelectorAll('.milestone-tabs').forEach(function (tabs) {{
  tabs.querySelectorAll('.milestone-tab-btn').forEach(function (btn) {{
    btn.addEventListener('click', function () {{
      var target = btn.getAttribute('data-milestone-tab');
      tabs.querySelectorAll('.milestone-tab-btn').forEach(function (b) {{ b.classList.toggle('active', b === btn); }});
      tabs.querySelectorAll('.milestone-tab-panel').forEach(function (p) {{ p.hidden = p.getAttribute('data-milestone-tab') !== target; }});
    }});
  }});
}});

document.querySelectorAll('.tabs').forEach(function (tabs) {{
  tabs.querySelectorAll('.tab-btn').forEach(function (btn) {{
    btn.addEventListener('click', function () {{
      var target = btn.getAttribute('data-tab');
      tabs.querySelectorAll('.tab-btn').forEach(function (b) {{ b.classList.toggle('active', b === btn); }});
      tabs.querySelectorAll('.tab-panel').forEach(function (p) {{ p.hidden = p.getAttribute('data-tab') !== target; }});
    }});
  }});
}});

</script>
</body>
</html>
"""


def main() -> None:
    parser = argparse.ArgumentParser(description="Generate a static HTML project status report.")
    parser.add_argument("--repo-root", type=Path, default=Path("."))
    parser.add_argument("--output", type=Path, default=Path("project-status.html"))
    parser.add_argument("--no-github", action="store_true")
    args = parser.parse_args()

    repo_root = args.repo_root.resolve()
    repo_name = repo_root.name

    overview = collect_product_overview(repo_root)
    epics = collect_epics(repo_root)
    codenames = parse_codenames_table(repo_root)
    milestones = group_by_milestone(epics, codenames)
    bugs = collect_bugs(use_github=not args.no_github)

    html_out = render_html(repo_name, overview, milestones, bugs)
    args.output.write_text(html_out)
    print(f"Report written to {args.output}")
    total_specs = sum(len(e["specs"]) for e in epics)
    print(f"  milestones: {len(milestones)}, epics: {len(epics)}, specs: {total_specs}, bugs: {len(bugs['bugs']) if bugs['available'] else 'unavailable'}")


if __name__ == "__main__":
    main()
