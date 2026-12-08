#!/usr/bin/env python3
"""Deterministic URL, HTML, JSON-LD, robots.txt, llms.txt, and redirect auditor for Earn the Answer (Step 2.2 / 3.2).

Zero external dependencies (Python 3 stdlib only).

Examples:
    python3 audit_urls.py https://example.com https://example.com/guide
    python3 audit_urls.py --sitemap https://example.com/sitemap-index.xml --csv-out docs/earn-the-answer/audits/2026-12-02-urls.csv
    python3 audit_urls.py --sitemap https://example.com/sitemap.xml --csv-out audits/2026-12-09-urls.csv --compare audits/2026-12-02-urls.csv
    python3 audit_urls.py --llms https://example.com/llms.txt --robots https://example.com
    python3 audit_urls.py --redirects moved-paths.csv --base-url https://example.com
"""

from __future__ import annotations

import argparse
import csv
import json
import re
import sys
import urllib.error
import urllib.parse
import urllib.request
import urllib.robotparser
import xml.etree.ElementTree as ET
from html.parser import HTMLParser
from pathlib import Path
from typing import Any

DEFAULT_UA = "EarnTheAnswerAudit/1.0"
KEY_CRAWLERS = ["*", "Googlebot", "OAI-SearchBot", "GPTBot", "ClaudeBot", "PerplexityBot"]
CSV_FIELDS = [
    "url",
    "final_url",
    "status",
    "redirects",
    "canonical_status",
    "h1_count",
    "title_len",
    "raw_html_words",
    "jsonld_types",
    "robots",
    "errors",
    "warnings",
]


class RedirectTracker(urllib.request.HTTPRedirectHandler):
    def __init__(self) -> None:
        super().__init__()
        self.chain: list[tuple[int, str]] = []

    def redirect_request(self, req, fp, code, msg, headers, newurl):
        self.chain.append((code, newurl))
        return super().redirect_request(req, fp, code, msg, headers, newurl)


class PageInspector(HTMLParser):
    def __init__(self) -> None:
        super().__init__()
        self.in_title = False
        self.title_captured = False
        self.svg_depth = 0
        self.in_h1 = False
        self.in_jsonld = False
        self.in_skip = False
        self.title_parts: list[str] = []
        self.h1s: list[str] = []
        self._cur_h1: list[str] = []
        self.jsonld_blocks: list[str] = []
        self._cur_jsonld: list[str] = []
        self.text_parts: list[str] = []
        self.canonical: str | None = None
        self.meta_robots: list[str] = []
        self.meta_description: str | None = None

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        t = tag.lower()
        attr_map = {k.lower(): (v or "") for k, v in attrs}
        if t == "svg":
            self.svg_depth += 1
        elif t == "title":
            # Only capture the first document <title>, never inline <svg><title> diagram labels.
            if self.svg_depth == 0 and not self.title_captured:
                self.in_title = True
        elif t == "h1":
            self.in_h1 = True
            self._cur_h1 = []
        elif t == "script":
            if attr_map.get("type", "").lower().split(";")[0].strip() == "application/ld+json":
                self.in_jsonld = True
                self._cur_jsonld = []
            else:
                self.in_skip = True
        elif t in ("style", "noscript"):
            self.in_skip = True
        elif t == "link":
            rels = {r.strip().lower() for r in attr_map.get("rel", "").split()}
            if "canonical" in rels and attr_map.get("href"):
                self.canonical = attr_map["href"].strip()
        elif t == "meta":
            name = attr_map.get("name", "").lower().strip()
            content = attr_map.get("content", "").strip()
            if name == "robots" and content:
                self.meta_robots.append(content)
            elif name == "description" and content and self.meta_description is None:
                self.meta_description = content

    def handle_endtag(self, tag: str) -> None:
        t = tag.lower()
        if t == "svg":
            self.svg_depth = max(0, self.svg_depth - 1)
        elif t == "title":
            if self.in_title:
                self.in_title = False
                self.title_captured = True
        elif t == "h1" and self.in_h1:
            self.in_h1 = False
            text = re.sub(r"\s+", " ", "".join(self._cur_h1)).strip()
            if text:
                self.h1s.append(text)
        elif t == "script":
            if self.in_jsonld:
                self.in_jsonld = False
                self.jsonld_blocks.append("".join(self._cur_jsonld).strip())
            self.in_skip = False
        elif t in ("style", "noscript"):
            self.in_skip = False

    def handle_data(self, data: str) -> None:
        if self.in_title:
            self.title_parts.append(data)
        elif self.in_h1:
            self._cur_h1.append(data)
            stripped = data.strip()
            if stripped:
                self.text_parts.append(stripped)
        elif self.in_jsonld:
            self._cur_jsonld.append(data)
        elif not self.in_skip and self.svg_depth == 0:
            stripped = data.strip()
            if stripped:
                self.text_parts.append(stripped)


def fetch_url(url: str, user_agent: str, timeout: int) -> dict[str, Any]:
    tracker = RedirectTracker()
    opener = urllib.request.build_opener(tracker)
    req = urllib.request.Request(
        url,
        headers={
            "User-Agent": user_agent,
            "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        },
    )
    try:
        with opener.open(req, timeout=timeout) as resp:
            raw = resp.read()
            headers = {k.lower(): v for k, v in resp.headers.items()}
            return {
                "ok": True,
                "status": resp.status,
                "final_url": resp.geturl(),
                "redirects": tracker.chain,
                "headers": headers,
                "body": raw.decode("utf-8", errors="replace"),
                "bytes": len(raw),
                "error": None,
            }
    except urllib.error.HTTPError as e:
        raw = e.read() if e.fp else b""
        headers = {k.lower(): v for k, v in e.headers.items()} if e.headers else {}
        return {
            "ok": False,
            "status": e.code,
            "final_url": e.geturl(),
            "redirects": tracker.chain,
            "headers": headers,
            "body": raw.decode("utf-8", errors="replace"),
            "bytes": len(raw),
            "error": f"HTTP {e.code}",
        }
    except Exception as e:
        return {
            "ok": False,
            "status": None,
            "final_url": url,
            "redirects": tracker.chain,
            "headers": {},
            "body": "",
            "bytes": 0,
            "error": str(e),
        }


def inspect_jsonld(blocks: list[str]) -> tuple[list[str], list[str]]:
    types: list[str] = []
    issues: list[str] = []

    def walk(node: Any) -> None:
        if isinstance(node, list):
            for item in node:
                walk(item)
            return
        if not isinstance(node, dict):
            return
        t = node.get("@type")
        if isinstance(t, str):
            types.append(t)
        elif isinstance(t, list):
            types.extend(str(x) for x in t)
        for rel in ("superEvent", "subEvent"):
            val = node.get(rel)
            items = val if isinstance(val, list) else ([val] if isinstance(val, dict) else [])
            for item in items:
                if isinstance(item, dict) and set(item.keys()) == {"@id"}:
                    issues.append(f"bare {rel} @id reference ({item['@id']})")
        for v in node.values():
            if isinstance(v, (dict, list)):
                walk(v)

    for idx, raw in enumerate(blocks, 1):
        try:
            data = json.loads(raw)
            walk(data)
        except json.JSONDecodeError as e:
            issues.append(f"invalid JSON-LD block #{idx}: {e.msg}")

    return sorted(set(types)), issues


def has_noindex(meta_robots: list[str], x_robots_tag: str) -> bool:
    combined = " ".join(meta_robots + ([x_robots_tag] if x_robots_tag else [])).lower()
    return "noindex" in combined


def audit_page(
    url: str,
    user_agent: str,
    timeout: int,
    *,
    max_title: int = 65,
    min_words: int = 40,
    sources: set[str] | None = None,
) -> dict[str, Any]:
    res = fetch_url(url, user_agent, timeout)
    warnings: list[str] = []
    errors: list[str] = []
    sources = sources or set()

    if res["error"]:
        errors.append(res["error"])
    if len(res["redirects"]) > 1:
        warnings.append(f"redirect chain ({len(res['redirects'])} hops)")

    content_type = res["headers"].get("content-type", "")
    is_html = "html" in content_type.lower() or res["body"].lstrip().lower().startswith(("<!doctype html", "<html"))

    title = ""
    h1s: list[str] = []
    canonical = None
    canonical_match = None
    meta_robots: list[str] = []
    jsonld_types: list[str] = []
    text_words = 0

    if res["ok"] and is_html:
        parser = PageInspector()
        parser.feed(res["body"])
        title = re.sub(r"\s+", " ", "".join(parser.title_parts)).strip()
        h1s = parser.h1s
        canonical = parser.canonical
        meta_robots = parser.meta_robots
        text_words = len(" ".join(parser.text_parts).split())

        if not title:
            warnings.append("missing <title>")
        elif len(title) > max_title:
            warnings.append(f"long title ({len(title)} chars)")

        if len(h1s) == 0:
            warnings.append("missing <h1>")
        elif len(h1s) > 1:
            warnings.append(f"multiple <h1> ({len(h1s)})")

        if canonical:
            final_no_frag = urllib.parse.urldefrag(res["final_url"])[0]
            resolved_canon = urllib.parse.urldefrag(urllib.parse.urljoin(final_no_frag, canonical))[0]
            canonical_match = resolved_canon.rstrip("/") == final_no_frag.rstrip("/")
            if not canonical_match:
                warnings.append(f"canonical points elsewhere ({resolved_canon})")
        else:
            warnings.append("missing canonical")

        if text_words < min_words:
            warnings.append(f"thin raw HTML text ({text_words} words before JS)")

        jsonld_types, jsonld_issues = inspect_jsonld(parser.jsonld_blocks)
        for issue in jsonld_issues:
            if issue.startswith("invalid JSON-LD"):
                errors.append(issue)
            else:
                warnings.append(issue)

    x_robots = res["headers"].get("x-robots-tag", "")
    noindex = has_noindex(meta_robots, x_robots)
    if "sitemap" in sources and noindex:
        warnings.append("noindex page listed in sitemap")
    if "sitemap" in sources and len(res["redirects"]) >= 1:
        warnings.append(f"sitemap URL redirects ({res['redirects'][0][0]} -> {res['final_url']})")
    if "llms" in sources and noindex and is_html:
        warnings.append("llms.txt links to noindex page")
    if "llms" in sources and len(res["redirects"]) >= 1:
        warnings.append(f"llms.txt links to redirected URL ({res['redirects'][0][0]} -> {res['final_url']})")

    canon_status = (
        "n/a"
        if not is_html
        else ("self" if canonical_match is True else ("other" if canonical else "missing"))
    )
    return {
        "url": url,
        "final_url": res["final_url"],
        "status": res["status"],
        "redirects": len(res["redirects"]),
        "redirect_chain": res["redirects"],
        "bytes": res["bytes"],
        "is_html": is_html,
        "title": title,
        "title_len": len(title) if is_html else 0,
        "h1_count": len(h1s),
        "h1": h1s[0] if h1s else "",
        "canonical": canonical,
        "canonical_self": canonical_match,
        "canonical_status": canon_status,
        "meta_robots": ", ".join(meta_robots),
        "x_robots_tag": x_robots,
        "jsonld_types": jsonld_types,
        "raw_html_words": text_words,
        "warnings": warnings,
        "errors": errors,
    }


def parse_redirects_file(path: Path, base_url: str | None = None) -> list[tuple[str, str | None]]:
    """Parse redirect expectations from CSV (source,target / from,to) or plain lines ('src -> dst' or 'src\\tdst')."""
    text = path.read_text(encoding="utf-8")
    lines = [ln.strip() for ln in text.splitlines() if ln.strip() and not ln.strip().startswith("#")]
    if not lines:
        return []

    def resolve(u: str | None) -> str | None:
        if not u:
            return None
        u = u.strip()
        if not u:
            return None
        if base_url and not re.match(r"^https?://", u, flags=re.IGNORECASE):
            return urllib.parse.urljoin(base_url.rstrip("/") + "/", u.lstrip("/"))
        return u

    pairs: list[tuple[str, str | None]] = []
    first_low = lines[0].lower()
    if "," in lines[0] and ("->" not in lines[0]) and any(
        tok in first_low for tok in ("source", "from", "old", "target", "to", "new")
    ):
        reader = csv.DictReader(lines)
        fieldnames = reader.fieldnames or []
        src_col = next((f for f in fieldnames if f.strip().lower() in ("source", "from", "old", "old_url", "src")), fieldnames[0])
        dst_col = next((f for f in fieldnames if f.strip().lower() in ("target", "to", "new", "new_url", "dst", "destination")), fieldnames[1] if len(fieldnames) > 1 else None)
        for row in reader:
            s = resolve(row.get(src_col))
            d = resolve(row.get(dst_col)) if dst_col else None
            if s:
                pairs.append((s, d))
        return pairs

    for ln in lines:
        if "->" in ln:
            parts = [p.strip() for p in ln.split("->", 1)]
        elif "\t" in ln:
            parts = [p.strip() for p in ln.split("\t", 1)]
        elif "," in ln:
            parts = [p.strip() for p in ln.split(",", 1)]
        else:
            parts = [ln.strip(), ""]
        s = resolve(parts[0])
        d = resolve(parts[1]) if len(parts) > 1 and parts[1] else None
        if s:
            pairs.append((s, d))
    return pairs


def audit_redirect(
    source_url: str,
    expected_target: str | None,
    user_agent: str,
    timeout: int,
) -> dict[str, Any]:
    res = fetch_url(source_url, user_agent, timeout)
    chain = res["redirects"]
    errors: list[str] = []
    warnings: list[str] = []

    if res["error"]:
        errors.append(res["error"])
    if not chain:
        errors.append(f"did not redirect (status {res['status']})")
    else:
        first_code = chain[0][0]
        if first_code not in (301, 308):
            warnings.append(f"non-permanent redirect ({first_code})")
        if len(chain) > 1:
            errors.append(f"redirect chain ({len(chain)} hops)")

    if res["status"] != 200:
        errors.append(f"final status {res['status'] or 'ERR'} (expected 200)")

    if expected_target:
        if res["final_url"].rstrip("/") != expected_target.rstrip("/"):
            errors.append(f"landed on {res['final_url']} (expected {expected_target})")

    return {
        "source": source_url,
        "expected": expected_target or "",
        "final_url": res["final_url"],
        "hops": len(chain),
        "first_code": chain[0][0] if chain else None,
        "final_status": res["status"],
        "errors": errors,
        "warnings": warnings,
    }


def to_csv_row(r: dict[str, Any]) -> dict[str, str]:
    robots_str = " / ".join(x for x in [r["meta_robots"], r["x_robots_tag"]] if x)
    return {
        "url": r["url"],
        "final_url": r["final_url"],
        "status": str(r["status"] or "ERR"),
        "redirects": str(r["redirects"]),
        "canonical_status": r["canonical_status"],
        "h1_count": str(r["h1_count"]) if r["is_html"] else "n/a",
        "title_len": str(r["title_len"]) if r["is_html"] else "n/a",
        "raw_html_words": str(r["raw_html_words"]) if r["is_html"] else "n/a",
        "jsonld_types": "; ".join(r["jsonld_types"]),
        "robots": robots_str,
        "errors": "; ".join(r["errors"]),
        "warnings": "; ".join(r["warnings"]),
    }


def write_csv(path: Path, results: list[dict[str, Any]]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("w", encoding="utf-8", newline="") as fh:
        writer = csv.DictWriter(fh, fieldnames=CSV_FIELDS)
        writer.writeheader()
        for r in results:
            writer.writerow(to_csv_row(r))


def compare_with_csv(prev_path: Path, results: list[dict[str, Any]]) -> dict[str, list[str]]:
    prev_rows: dict[str, dict[str, str]] = {}
    with prev_path.open("r", encoding="utf-8", newline="") as fh:
        for row in csv.DictReader(fh):
            prev_rows[row["url"]] = row

    cur_rows = {r["url"]: to_csv_row(r) for r in results}
    regressions: list[str] = []
    fixes: list[str] = []
    added = [u for u in cur_rows if u not in prev_rows]
    removed = [u for u in prev_rows if u not in cur_rows]

    for url, cur in cur_rows.items():
        if url not in prev_rows:
            continue
        prev = prev_rows[url]
        if prev["status"] != cur["status"]:
            entry = f"`{url}`: status {prev['status']} → {cur['status']}"
            if cur["status"] == "200" and prev["status"] != "200":
                fixes.append(entry)
            else:
                regressions.append(entry)
        prev_errs = {x.strip() for x in prev["errors"].split(";") if x.strip()}
        cur_errs = {x.strip() for x in cur["errors"].split(";") if x.strip()}
        for e in sorted(cur_errs - prev_errs):
            regressions.append(f"`{url}`: new error ({e})")
        for e in sorted(prev_errs - cur_errs):
            fixes.append(f"`{url}`: fixed error ({e})")

        prev_warns = {x.strip() for x in prev["warnings"].split(";") if x.strip()}
        cur_warns = {x.strip() for x in cur["warnings"].split(";") if x.strip()}
        for w in sorted(cur_warns - prev_warns):
            regressions.append(f"`{url}`: new warning ({w})")
        for w in sorted(prev_warns - cur_warns):
            fixes.append(f"`{url}`: fixed warning ({w})")

    return {"regressions": regressions, "fixes": fixes, "added": added, "removed": removed}


def parse_sitemap_xml(xml_text: str) -> tuple[bool, list[str]]:
    """Return (is_index, locs) from sitemap XML."""
    root = ET.fromstring(xml_text)
    is_index = root.tag.lower().endswith("sitemapindex")
    locs = [el.text.strip() for el in root.iter() if el.tag.lower().endswith("loc") and el.text and el.text.strip()]
    return is_index, locs


def extract_sitemap_urls(
    sitemap_url: str,
    user_agent: str,
    timeout: int,
    limit: int,
    _visited: set[str] | None = None,
) -> list[str]:
    visited = _visited if _visited is not None else set()
    if sitemap_url in visited:
        return []
    visited.add(sitemap_url)

    res = fetch_url(sitemap_url, user_agent, timeout)
    if not res["ok"]:
        raise RuntimeError(f"Failed to fetch sitemap {sitemap_url}: {res['error']}")

    is_index, locs = parse_sitemap_xml(res["body"])
    if not is_index:
        return locs[:limit] if limit > 0 else locs

    urls: list[str] = []
    for child in locs:
        remaining = (limit - len(urls)) if limit > 0 else 0
        if limit > 0 and remaining <= 0:
            break
        child_urls = extract_sitemap_urls(child, user_agent, timeout, remaining, _visited=visited)
        urls.extend(child_urls)
    return urls[:limit] if limit > 0 else urls


def _normalize_host(url: str) -> str:
    host = urllib.parse.urlparse(url).netloc.lower()
    return host[4:] if host.startswith("www.") else host


def extract_llms_urls(
    llms_url: str,
    user_agent: str,
    timeout: int,
    limit: int,
    *,
    same_host_only: bool = True,
) -> list[str]:
    res = fetch_url(llms_url, user_agent, timeout)
    if not res["ok"]:
        raise RuntimeError(f"Failed to fetch {llms_url}: {res['error']}")
    base_host = _normalize_host(llms_url)
    found = re.findall(r"https?://[^\s\)\]>\"']+", res["body"])
    seen: list[str] = []
    for u in found:
        u = u.rstrip(".,;:")
        if same_host_only and _normalize_host(u) != base_host:
            continue
        if u not in seen:
            seen.append(u)
    return seen[:limit] if limit > 0 else seen


def check_robots(base_url: str, target_path: str, user_agent: str, timeout: int) -> dict[str, Any]:
    parsed = urllib.parse.urlparse(base_url)
    robots_url = f"{parsed.scheme}://{parsed.netloc}/robots.txt"
    res = fetch_url(robots_url, user_agent, timeout)
    if not res["ok"]:
        return {"robots_url": robots_url, "status": res["status"], "error": res["error"], "agents": {}}
    rp = urllib.robotparser.RobotFileParser()
    rp.parse(res["body"].splitlines())
    test_url = urllib.parse.urljoin(f"{parsed.scheme}://{parsed.netloc}/", target_path)
    agents = {ua: rp.can_fetch(ua, test_url) for ua in KEY_CRAWLERS}
    return {"robots_url": robots_url, "status": res["status"], "tested_url": test_url, "agents": agents}


def print_markdown(
    results: list[dict[str, Any]],
    robots_info: dict[str, Any] | None,
    diff: dict[str, list[str]] | None = None,
    prev_label: str | None = None,
    redirect_results: list[dict[str, Any]] | None = None,
) -> None:
    if diff is not None:
        print(f"## Changes since `{prev_label}`\n")
        print(
            f"- **Regressions:** {len(diff['regressions'])} · **Fixes:** {len(diff['fixes'])} "
            f"· **Added URLs:** {len(diff['added'])} · **Removed URLs:** {len(diff['removed'])}"
        )
        for item in diff["regressions"]:
            print(f"  - Regression: {item}")
        for item in diff["fixes"]:
            print(f"  - Fixed: {item}")
        print()

    if robots_info:
        print(f"## robots.txt (`{robots_info['robots_url']}` — status {robots_info['status']})\n")
        if robots_info.get("error"):
            print(f"- Error: {robots_info['error']}\n")
        else:
            print(
                f"Tested path: `{robots_info['tested_url']}` "
                "(local policy check only; confirm real provider traffic in CDN/GSC logs)\n"
            )
            print("| Crawler | Allowed by robots.txt |")
            print("| --- | --- |")
            for ua, allowed in robots_info["agents"].items():
                print(f"| `{ua}` | {'yes' if allowed else '**NO**'} |")
            print()

    if results:
        ok_cnt = sum(1 for r in results if not r["errors"] and not r["warnings"])
        err_cnt = sum(1 for r in results if r["errors"])
        warn_cnt = sum(1 for r in results if not r["errors"] and r["warnings"])
        print(f"## URL Audit Summary ({len(results)} URLs: {ok_cnt} clean, {warn_cnt} warnings, {err_cnt} errors)\n")
        print("| URL | Fetch | Canonical / H1 | Raw words | JSON-LD | Issues |")
        print("| --- | --- | --- | --- | --- | --- |")
        for r in results:
            fetch_str = f"{r['status'] or 'ERR'}" + (f" ({r['redirects']}r)" if r["redirects"] else "")
            ch_str = "n/a" if not r["is_html"] else f"{r['canonical_status']} / {r['h1_count']}"
            ld_str = ", ".join(r["jsonld_types"][:3]) if r["jsonld_types"] else "none"
            issues = "; ".join([f"ERR: {e}" for e in r["errors"]] + r["warnings"]) or "ok"
            print(
                f"| `{r['url']}` | {fetch_str} | {ch_str} | "
                f"{r['raw_html_words'] if r['is_html'] else 'n/a'} | {ld_str} | {issues} |"
            )
        print()

    if redirect_results:
        ok_r = sum(1 for r in redirect_results if not r["errors"] and not r["warnings"])
        err_r = sum(1 for r in redirect_results if r["errors"])
        warn_r = sum(1 for r in redirect_results if not r["errors"] and r["warnings"])
        print(f"## Redirect Audit Summary ({len(redirect_results)} routes: {ok_r} clean, {warn_r} warnings, {err_r} errors)\n")
        print("| Source | Hops / Code | Final URL | Final Status | Issues |")
        print("| --- | --- | --- | --- | --- |")
        for r in redirect_results:
            hop_str = f"{r['hops']} ({r['first_code'] or 'none'})"
            issues = "; ".join([f"ERR: {e}" for e in r["errors"]] + r["warnings"]) or "ok"
            print(f"| `{r['source']}` | {hop_str} | `{r['final_url']}` | {r['final_status'] or 'ERR'} | {issues} |")


def main() -> int:
    ap = argparse.ArgumentParser(description="Audit URLs for Earn the Answer Step 2.2 / 3.2.")
    ap.add_argument("urls", nargs="*", help="Explicit URLs to audit")
    ap.add_argument("--sitemap", help="Sitemap XML or sitemap-index XML URL to audit (recurses into <sitemapindex>)")
    ap.add_argument("--llms", help="llms.txt URL whose same-host linked URLs should be verified")
    ap.add_argument("--include-external-llms", action="store_true", help="Also audit external-domain URLs linked from --llms")
    ap.add_argument("--robots", help="Base URL whose robots.txt should be checked for key search/AI crawlers")
    ap.add_argument("--robots-path", default="/", help="Path to test against robots.txt (default: /)")
    ap.add_argument("--redirects", help="Path to CSV or 'source -> target' file to verify single-hop 301/308 redirects")
    ap.add_argument("--base-url", help="Base URL for resolving relative paths in --redirects")
    ap.add_argument("--limit", type=int, default=25, help="Max URLs to audit from --sitemap or --llms (0 = unlimited, default 25)")
    ap.add_argument("--max-title", type=int, default=65, help="Warn when document <title> exceeds this length (default: 65)")
    ap.add_argument("--min-words", type=int, default=40, help="Warn when raw HTML text has fewer words than this (default: 40)")
    ap.add_argument("--csv-out", help="Write full per-URL results to a dated CSV file")
    ap.add_argument("--compare", help="Compare current run against a prior dated CSV from --csv-out")
    ap.add_argument("--user-agent", default=DEFAULT_UA, help="User-Agent header for HTTP requests")
    ap.add_argument("--timeout", type=int, default=15, help="Per-request timeout in seconds")
    ap.add_argument("--json", action="store_true", help="Output JSON instead of Markdown")
    args = ap.parse_args()

    url_sources: dict[str, set[str]] = {}
    ordered_urls: list[str] = []

    def add_urls(urls: list[str], source: str) -> None:
        for u in urls:
            if u not in url_sources:
                url_sources[u] = set()
                ordered_urls.append(u)
            url_sources[u].add(source)

    try:
        add_urls(list(args.urls), "explicit")
        if args.sitemap:
            add_urls(extract_sitemap_urls(args.sitemap, args.user_agent, args.timeout, args.limit), "sitemap")
        if args.llms:
            add_urls(
                extract_llms_urls(
                    args.llms,
                    args.user_agent,
                    args.timeout,
                    args.limit,
                    same_host_only=not args.include_external_llms,
                ),
                "llms",
            )
    except Exception as e:
        print(f"ERROR: {e}", file=sys.stderr)
        return 2

    redirect_pairs: list[tuple[str, str | None]] = []
    if args.redirects:
        rpath = Path(args.redirects)
        if not rpath.exists():
            print(f"ERROR: redirects file not found: {rpath}", file=sys.stderr)
            return 2
        redirect_pairs = parse_redirects_file(rpath, base_url=args.base_url)

    if not ordered_urls and not args.robots and not redirect_pairs:
        ap.print_help(sys.stderr)
        return 2

    robots_info = check_robots(args.robots, args.robots_path, args.user_agent, args.timeout) if args.robots else None
    results = [
        audit_page(
            u,
            args.user_agent,
            args.timeout,
            max_title=args.max_title,
            min_words=args.min_words,
            sources=url_sources[u],
        )
        for u in ordered_urls
    ]
    redirect_results = [
        audit_redirect(src, dst, args.user_agent, args.timeout) for src, dst in redirect_pairs
    ]

    if args.csv_out:
        write_csv(Path(args.csv_out), results)

    diff = None
    prev_label = None
    if args.compare:
        prev_path = Path(args.compare)
        if not prev_path.exists():
            print(f"ERROR: comparison CSV not found: {prev_path}", file=sys.stderr)
            return 2
        diff = compare_with_csv(prev_path, results)
        prev_label = prev_path.name

    if args.json:
        print(
            json.dumps(
                {"robots": robots_info, "diff": diff, "results": results, "redirects": redirect_results},
                indent=2,
            )
        )
    else:
        print_markdown(
            results,
            robots_info,
            diff=diff,
            prev_label=prev_label,
            redirect_results=redirect_results or None,
        )

    has_errors = (
        any(r["errors"] for r in results)
        or any(r["errors"] for r in redirect_results)
        or bool(robots_info and robots_info.get("error"))
    )
    return 1 if has_errors else 0


if __name__ == "__main__":
    sys.exit(main())
