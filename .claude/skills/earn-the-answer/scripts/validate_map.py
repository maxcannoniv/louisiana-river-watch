#!/usr/bin/env python3
"""Validate an Earn the Answer state directory (docs/earn-the-answer/).

Checks:
- Required files present (STATUS.md, config.md, opportunity-map.md)
- Stable Decision IDs (D1, D2, ...) are unique per table and backed by '### D#' cards
- Every Evidence ID (E1, E2, ...) referenced in opportunity-map.md exists in evidence.md
- Completeness, Gap route, Readiness, and Decision labels use valid vocabulary
- Dated snapshots in audits/ and data/ follow YYYY-MM-DD-* naming
- Referenced release/audit/data files exist on disk (in opportunity-map.md and STATUS.md)
- Table-vs-card consistency in opportunity-map.md, evidence.md, and releases/*-backlog.md
- Cross-file readiness consistency between evidence.md and opportunity-map.md (and live-without-ready checks)
- Canonical Mode B verdict vocabulary in release logs and review runbooks

Zero external dependencies (Python 3 stdlib only).
"""

from __future__ import annotations

import argparse
import re
import sys
from pathlib import Path

VALID_COMPLETENESS = {"complete", "partial", "missing", "unknown", "prelaunch"}
VALID_ROUTES = {"evidence", "discovery", "usability", "authority", "none"}
VALID_READINESS = {"ready", "needs verification", "needs collection"}
VALID_DECISIONS = {"keep", "revise", "expand", "retire", "pending"}
DATE_PREFIX_RE = re.compile(r"^\d{4}-\d{2}-\d{2}-")
REL_FILE_RE = re.compile(
    r"(?<![A-Za-z0-9_/.:-])(?:docs/earn-the-answer/)?((?:audits|data|releases)/[A-Za-z0-9._-]+\.(?:md|csv|json))"
)
NON_CANONICAL_VERDICT_RE = re.compile(
    r"\bkeep\s*[/|]\s*(?:iterate|tune|tweak|consolidate)\b|\b(?:iterate|consolidate|tune)\s*[/|]\s*retire\b",
    flags=re.IGNORECASE,
)


def strip_table_headers(text: str) -> str:
    """Remove Markdown table header and separator rows so column labels don't trip prose checks."""
    lines = text.splitlines()
    kept: list[str] = []
    i = 0
    while i < len(lines):
        if (
            lines[i].strip().startswith("|")
            and i + 1 < len(lines)
            and re.match(r"^\|[\s:\-|]+\|$", lines[i + 1].strip())
        ):
            i += 2
            continue
        kept.append(lines[i])
        i += 1
    return "\n".join(kept)


def parse_markdown_tables(text: str) -> list[tuple[str, list[str], list[dict[str, str]]]]:
    """Return list of (section_heading, headers, rows_as_dicts)."""
    tables: list[tuple[str, list[str], list[dict[str, str]]]] = []
    heading = "(top)"
    lines = text.splitlines()
    i = 0
    while i < len(lines):
        line = lines[i].strip()
        if line.startswith("#"):
            heading = line.lstrip("#").strip()
            i += 1
            continue
        if line.startswith("|") and i + 1 < len(lines) and re.match(r"^\|[\s:\-|]+\|$", lines[i + 1].strip()):
            headers = [c.strip() for c in line.strip("|").split("|")]
            i += 2
            rows: list[dict[str, str]] = []
            while i < len(lines) and lines[i].strip().startswith("|"):
                cells = [c.strip() for c in lines[i].strip().strip("|").split("|")]
                row = {headers[idx]: (cells[idx] if idx < len(cells) else "") for idx in range(len(headers))}
                rows.append(row)
                i += 1
            tables.append((heading, headers, rows))
            continue
        i += 1
    return tables


def parse_cards(text: str, prefix: str) -> dict[str, str]:
    """Extract '### <prefix><N>' sections (with optional backticks) into {id: section_body}."""
    cards: dict[str, str] = {}
    matches = list(re.finditer(rf"^###\s+`?({prefix}\d+)`?\b.*$", text, flags=re.MULTILINE))
    for idx, m in enumerate(matches):
        start = m.start()
        end = matches[idx + 1].start() if idx + 1 < len(matches) else len(text)
        cards[m.group(1)] = text[start:end]
    return cards


def clean_cell(val: str) -> str:
    return val.strip().strip("`").strip("*").strip()


def extract_readiness_tokens(val: str) -> list[str]:
    low = val.lower()
    found: list[str] = []
    for token in ("needs verification", "needs collection", "ready"):
        if re.search(rf"\b{re.escape(token)}\b", low):
            found.append(token)
    return found


def validate_dir(state_dir: Path) -> tuple[list[str], list[str]]:
    errors: list[str] = []
    warnings: list[str] = []

    if not state_dir.exists() or not state_dir.is_dir():
        return [f"State directory not found: {state_dir}"], []

    opp_path = state_dir / "opportunity-map.md"
    cfg_path = state_dir / "config.md"
    status_path = state_dir / "STATUS.md"
    ev_path = state_dir / "evidence.md"

    if not status_path.exists():
        warnings.append("Missing STATUS.md (copy from resources/status-template.md)")
    if not cfg_path.exists():
        warnings.append("Missing config.md (copy from resources/config-template.md)")
    if not opp_path.exists():
        errors.append("Missing opportunity-map.md")
        return errors, warnings

    opp_text = opp_path.read_text(encoding="utf-8")
    tables = parse_markdown_tables(opp_text)
    if not tables:
        errors.append("opportunity-map.md contains no Markdown tables")
        return errors, warnings

    # Check dated naming in audits/ and data/
    for subdir in ("audits", "data"):
        p = state_dir / subdir
        if p.exists() and p.is_dir():
            for f in sorted(p.iterdir()):
                if f.is_file() and not f.name.startswith(".") and not DATE_PREFIX_RE.match(f.name):
                    warnings.append(f"{subdir}/{f.name}: expected YYYY-MM-DD- dated filename for longitudinal tracking")

    # Check STATUS.md referenced files exist on disk and release docs stay in sync
    if status_path.exists():
        status_text = status_path.read_text(encoding="utf-8")
        for ref in sorted(set(REL_FILE_RE.findall(status_text))):
            if "YYYY-MM-DD" in ref or "<" in ref:
                continue
            if not (state_dir / ref).exists():
                errors.append(f"STATUS.md: referenced file missing: {ref}")
        status_body = strip_table_headers(status_text)
        if re.search(r"\b(?:live on|build complete|track\s+\d+\s+live|shipped)\b", status_body, flags=re.IGNORECASE):
            rel_dir = state_dir / "releases"
            rel_files = sorted(rel_dir.iterdir()) if rel_dir.exists() and rel_dir.is_dir() else []
            release_logs = [
                f for f in rel_files
                if f.is_file() and f.suffix == ".md" and DATE_PREFIX_RE.match(f.name) and not f.name.endswith("-backlog.md")
            ]
            if not release_logs:
                warnings.append(
                    "STATUS.md reports shipped/live work, but releases/ has no dated release log "
                    "(expected releases/YYYY-MM-DD-<slug>.md)"
                )
            for f in rel_files:
                if f.is_file() and f.name.endswith("-backlog.md"):
                    if re.search(r"\bplan only\b", f.read_text(encoding="utf-8"), flags=re.IGNORECASE):
                        warnings.append(
                            f"releases/{f.name}: still says 'PLAN ONLY' while STATUS.md reports shipped/live work"
                        )

    # Check releases/*-backlog.md table-vs-card consistency and Mode B verdict vocabulary in release logs / runbooks
    rel_dir = state_dir / "releases"
    if rel_dir.exists() and rel_dir.is_dir():
        for f in sorted(rel_dir.iterdir()):
            if not f.is_file() or f.suffix != ".md":
                continue
            r_text = f.read_text(encoding="utf-8")
            if f.name.endswith("-backlog.md"):
                w_cards = parse_cards(r_text, "W")
                for _, headers, rows in parse_markdown_tables(r_text):
                    id_col = next((h for h in headers if "work id" in h.lower() or h.lower() == "id"), None)
                    st_col = next((h for h in headers if "status" in h.lower()), None)
                    if not id_col or not st_col:
                        continue
                    for row in rows:
                        w_id = clean_cell(row.get(id_col, ""))
                        if not re.match(r"^W\d+$", w_id):
                            continue
                        row_st = clean_cell(row.get(st_col, "")).lower()
                        card = w_cards.get(w_id, "")
                        if card and re.search(r"\b(live|shipped|done)\b", row_st):
                            st_line = next((ln for ln in card.splitlines() if "status:" in ln.lower()), "")
                            if st_line and re.search(r"\*\*status:\*\*\s*`?(blocked|planned|ready)`?", st_line, flags=re.IGNORECASE):
                                m_st = re.search(r"\*\*status:\*\*\s*`?(blocked|planned|ready)`?", st_line, flags=re.IGNORECASE)
                                warnings.append(
                                    f"releases/{f.name}: {w_id} index says '{row_st.replace('`', '')}' but '### {w_id}' card still says '{m_st.group(1).lower()}'"
                                )
            elif NON_CANONICAL_VERDICT_RE.search(r_text):
                warnings.append(
                    f"releases/{f.name}: uses non-canonical Mode B verdict terms "
                    "(use exact vocabulary: keep | revise | expand | retire | pending)"
                )

    for f in sorted(state_dir.iterdir()):
        if f.is_file() and f.suffix == ".md" and re.search(r"(?:runbook|review)", f.name, flags=re.IGNORECASE):
            if NON_CANONICAL_VERDICT_RE.search(f.read_text(encoding="utf-8")):
                warnings.append(
                    f"{f.name}: uses non-canonical Mode B verdict terms "
                    "(use exact vocabulary: keep | revise | expand | retire | pending)"
                )

    # Collect defined Evidence IDs (E#), Unique Wedge IDs (U#), and per-decision readiness from evidence.md
    defined_evidence: set[str] = set()
    defined_wedges: set[str] = set()
    evidence_readiness_by_decision: dict[str, str] = {}
    if ev_path.exists():
        ev_text = ev_path.read_text(encoding="utf-8")
        defined_evidence.update(re.findall(r"^###\s+`?(E\d+)`?\b", ev_text, flags=re.MULTILINE))
        defined_wedges.update(re.findall(r"^###\s+`?(U\d+)`?\b", ev_text, flags=re.MULTILINE))
        for heading, headers, rows in parse_markdown_tables(ev_text):
            id_col = next((h for h in headers if h.lower() == "id" or h.lower().startswith("decision / id")), None)
            for row in rows:
                d_id = clean_cell(row.get(id_col, "")) if id_col else ""
                for k, v in row.items():
                    if "readiness" in k.lower():
                        val = clean_cell(v).lower()
                        if val and val not in VALID_READINESS and not val.startswith("<"):
                            errors.append(f"evidence.md [{heading}]: invalid readiness '{v}'")
                        elif val in VALID_READINESS and re.match(r"^D\d+$", d_id):
                            evidence_readiness_by_decision[d_id] = val
                    if "source" in k.lower():
                        for eid in re.findall(r"\bE\d+\b", v):
                            if defined_evidence and eid not in defined_evidence:
                                warnings.append(f"evidence.md [{heading}]: '{eid}' in table has no '### {eid}' section")
                        for uid in re.findall(r"\bU\d+\b", v):
                            if defined_wedges and uid not in defined_wedges:
                                warnings.append(f"evidence.md [{heading}]: '{uid}' in table has no '### {uid}' section")

        # Check evidence.md Evidence Index vs its own ### D# Decision Claim cards
        ev_cards = parse_cards(ev_text, "D")
        for d_id, ev_readiness in sorted(evidence_readiness_by_decision.items()):
            card = ev_cards.get(d_id, "")
            if not card:
                continue
            sr_line = next((ln for ln in card.splitlines() if "readiness" in ln.lower()), "")
            if sr_line:
                tokens = extract_readiness_tokens(sr_line)
                if len(tokens) == 1 and tokens[0] != ev_readiness:
                    warnings.append(
                        f"evidence.md: {d_id} readiness mismatch — Evidence Index says '{ev_readiness}' "
                        f"but '### {d_id}' card says '{tokens[0]}'"
                    )

    # Collect Decision Cards in opportunity-map.md
    cards = parse_cards(opp_text, "D")
    card_ids = set(cards.keys())
    referenced_evidence = set(re.findall(r"\bE\d+\b", opp_text))
    referenced_wedges = set(re.findall(r"\bU\d+\b", opp_text))
    index_ids: set[str] = set()
    index_status_by_id: dict[str, str] = {}
    index_readiness_by_id: dict[str, str] = {}
    missing_coverage_count = 0

    for heading, headers, rows in tables:
        if len(headers) > 6:
            warnings.append(
                f"opportunity-map.md [{heading}]: table has {len(headers)} columns "
                "(max 6 per Layer 2 readability contract; move detail into ### D# cards)"
            )
        seen_in_table: set[str] = set()
        id_col = next((h for h in headers if h.lower() == "id" or h.lower().startswith("decision / id")), None)
        for row in rows:
            raw_id = ""
            if id_col:
                raw_id = clean_cell(row.get(id_col, ""))
                if not re.match(r"^D\d+$", raw_id):
                    errors.append(f"opportunity-map.md [{heading}]: invalid Decision ID '{raw_id}' (expected D1, D2, ...)")
                else:
                    if raw_id in seen_in_table:
                        errors.append(f"opportunity-map.md [{heading}]: duplicate Decision ID '{raw_id}'")
                    seen_in_table.add(raw_id)
                    index_ids.add(raw_id)

            for k, v in row.items():
                kl = k.lower()
                val = clean_cell(v)
                vall = val.lower()
                if not val or val.startswith("<"):
                    continue
                if "coverage / route" in kl:
                    parts = [p.strip().strip("`") for p in vall.split("/") if p.strip()]
                    if len(parts) >= 1:
                        if parts[0] not in VALID_COMPLETENESS:
                            errors.append(f"opportunity-map.md [{heading}]: invalid completeness '{parts[0]}'")
                        elif parts[0] == "missing":
                            missing_coverage_count += 1
                    if len(parts) >= 2:
                        for r in [x.strip() for x in re.split(r"[,+]", parts[1]) if x.strip()]:
                            if r not in VALID_ROUTES:
                                errors.append(f"opportunity-map.md [{heading}]: invalid gap route '{r}'")
                elif "completeness" in kl:
                    if vall not in VALID_COMPLETENESS:
                        errors.append(f"opportunity-map.md [{heading}]: invalid completeness '{val}'")
                    elif vall == "missing":
                        missing_coverage_count += 1
                elif "gap route" in kl:
                    for r in [x.strip().strip("`") for x in re.split(r"[,+/]", vall) if x.strip()]:
                        if r not in VALID_ROUTES:
                            errors.append(f"opportunity-map.md [{heading}]: invalid gap route '{r}'")
                elif kl == "decision" and vall not in VALID_DECISIONS:
                    errors.append(f"opportunity-map.md [{heading}]: invalid Stage 3 decision '{val}'")
                elif "evidence" in kl:
                    parts = [p.strip().strip("`").lower() for p in re.split(r"[·|]", val)]
                    for p in parts[1:]:
                        if p and p not in VALID_READINESS:
                            warnings.append(f"opportunity-map.md [{heading}]: unrecognized readiness token '{p}'")
                        elif p in VALID_READINESS and raw_id:
                            index_readiness_by_id[raw_id] = p
                elif "destination" in kl and "status" in kl and raw_id:
                    index_status_by_id[raw_id] = vall

    if card_ids:
        missing_cards = sorted(index_ids - card_ids)
        if missing_cards:
            warnings.append(f"Decision IDs in index without a '### D#' detail card: {', '.join(missing_cards)}")

    # Check Decision Index vs Decision Card & evidence.md consistency
    for d_id in sorted(index_ids):
        ev_readiness = evidence_readiness_by_decision.get(d_id)
        idx_readiness = index_readiness_by_id.get(d_id)
        if ev_readiness and idx_readiness and ev_readiness != idx_readiness:
            warnings.append(
                f"{d_id}: readiness mismatch — opportunity-map.md index says '{idx_readiness}' "
                f"but evidence.md says '{ev_readiness}'"
            )

        card = cards.get(d_id, "")
        if not card:
            continue

        # Check stale card readiness when evidence.md says 'ready'
        if ev_readiness == "ready":
            gap_line = next((ln for ln in card.splitlines() if "gap route & evidence" in ln.lower()), "")
            if gap_line and re.search(r"\(`?(needs verification|needs collection)`?\b", gap_line, flags=re.IGNORECASE):
                warnings.append(
                    f"{d_id}: card still lists '(Needs verification/collection)' in Gap route & evidence "
                    f"while evidence.md marks {d_id} 'Ready'"
                )

        # Check stale card status/audit/release link when Decision Index marks decision live/shipped
        idx_status = index_status_by_id.get(d_id, "")
        if re.search(r"\b(live|shipped)\b", idx_status):
            live_readiness = idx_readiness or ev_readiness
            if live_readiness and live_readiness != "ready":
                warnings.append(
                    f"{d_id}: Decision Index marks {d_id} live/shipped, but readiness is still '{live_readiness}' "
                    "(verify primary evidence before shipping or update evidence.md)"
                )
            rel_line = next((ln for ln in card.splitlines() if "release & outcome" in ln.lower()), "")
            if rel_line:
                if re.search(r"`?planned`?", rel_line, flags=re.IGNORECASE):
                    warnings.append(
                        f"{d_id}: Decision Index says live/shipped, but card 'Release & outcome' still says 'planned'"
                    )
                if not REL_FILE_RE.search(rel_line):
                    warnings.append(
                        f"{d_id}: Decision Index says live/shipped, but card 'Release & outcome' does not link a releases/YYYY-MM-DD-*.md file"
                    )
                # Also validate Stage 3 decision vocabulary on card line if present
                dm = re.search(r"decision\s+`?([a-z]+)`?", rel_line, flags=re.IGNORECASE)
                if dm and dm.group(1).lower() not in VALID_DECISIONS:
                    errors.append(
                        f"{d_id}: invalid Stage 3 decision '{dm.group(1)}' in card (expected one of {sorted(VALID_DECISIONS)})"
                    )
            audit_line = next((ln for ln in card.splitlines() if "audits (2.2 / 2.3)" in ln.lower()), "")
            if audit_line and re.search(r"crawler\s+`?fail`?", audit_line, flags=re.IGNORECASE):
                warnings.append(
                    f"{d_id}: Decision Index says live/shipped, but card 'Audits (2.2 / 2.3)' still reports 'Crawler fail' (update after post-deploy verification)"
                )

    # Check release file links when marked live/shipped
    for m in re.finditer(r"\((releases/[^\s)]+?\.md)\)[^\n]*Status\s+`?(\w+)`?", opp_text):
        rel_path, status_val = m.group(1), m.group(2).lower()
        if status_val not in ("planned", "draft"):
            if not (state_dir / rel_path).exists():
                errors.append(f"opportunity-map.md: referenced release file missing: {rel_path}")

    for ref in sorted(set(REL_FILE_RE.findall(opp_text))):
        if "YYYY-MM-DD" in ref or "<" in ref:
            continue
        if ref.startswith(("audits/", "data/")) and not (state_dir / ref).exists():
            errors.append(f"opportunity-map.md: referenced file missing: {ref}")

    if referenced_evidence:
        if not ev_path.exists():
            errors.append(f"opportunity-map.md references {sorted(referenced_evidence)}, but evidence.md is missing")
        else:
            missing_ev = sorted(referenced_evidence - defined_evidence)
            if missing_ev:
                errors.append(f"Evidence IDs referenced in opportunity-map.md but undefined in evidence.md: {', '.join(missing_ev)}")

    if referenced_wedges:
        if not ev_path.exists():
            errors.append(f"opportunity-map.md references unique wedges {sorted(referenced_wedges)}, but evidence.md is missing")
        else:
            missing_u = sorted(referenced_wedges - defined_wedges)
            if missing_u:
                errors.append(f"Unique Wedge IDs referenced in opportunity-map.md but undefined in evidence.md: {', '.join(missing_u)}")

    # Warn if a full site map appears purely inside-out (0 missing/whitespace decisions or 0 unique source wedges)
    has_whitespace_tag = bool(re.search(r"origin:\s*`?whitespace`?", opp_text, flags=re.IGNORECASE))
    if len(index_ids) >= 5 and missing_coverage_count == 0 and not has_whitespace_tag:
        warnings.append(
            f"opportunity-map.md: 0 'missing' or 'whitespace' decisions across {len(index_ids)} rows — "
            "verify outside-in expansion (Step 1.1 / 1.2) was run beyond the existing sitemap"
        )
    if ev_path.exists() and len(evidence_readiness_by_decision) >= 5 and not defined_wedges:
        warnings.append(
            "evidence.md: 0 unique source wedges ('### U#') proposed — "
            "scout original datasets, registries, or tools in Step 1.3"
        )

    return errors, warnings


def main() -> int:
    ap = argparse.ArgumentParser(description="Validate an Earn the Answer state directory.")
    ap.add_argument("state_dir", help="Path to docs/earn-the-answer/ directory")
    args = ap.parse_args()

    errors, warnings = validate_dir(Path(args.state_dir))
    for w in warnings:
        print(f"WARN:  {w}")
    for e in errors:
        print(f"ERROR: {e}")

    if not errors and not warnings:
        print(f"OK: {args.state_dir} passed validation with 0 errors and 0 warnings.")
    elif not errors:
        print(f"OK: {args.state_dir} passed validation with 0 errors ({len(warnings)} warning(s)).")
    return 1 if errors else 0


if __name__ == "__main__":
    sys.exit(main())
