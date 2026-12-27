#!/usr/bin/env python3
"""Route, Headers & Functions Config Checker (offline, stdlib only).

Lane C — Gus overnight build (Dec 27, 2026) for Dan & Deeds.
Complements Lane A's deploy_receipt_validator.py by checking the dynamic/config
artifacts that static byte readback cannot verify:
  - _redirects: malformed lines, self/multi-hop loops, long chains,
    county isolation violations, unexpected catch-alls overriding county routes
  - _headers: missing required security headers, malformed header lines,
    overly permissive CORS, cross-county header/path references
  - functions/ & _routes.json change manifests: unsafe paths, county isolation
    violations, catch-all function overrides (e.g. [[path]].js, _middleware.js),
    removed functions needing review, and wildcard _routes.json includes

Offline only. Zero network calls.
Exit codes: 0 = PASS, 1 = FAIL, 2 = NOT_VERIFIED (missing/unreadable input).
"""
from __future__ import annotations

import argparse
from dataclasses import dataclass, field
import json
from pathlib import Path, PurePosixPath
import re
import sys
from typing import Iterable, Mapping, Sequence
from urllib.parse import urlsplit

COUNTIES: frozenset[str] = frozenset({"broome", "tioga", "jefferson"})
CANONICAL_HOSTS: Mapping[str, str] = {
    "broome": "resourcehubs.org",
    "tioga": "tioga.resourcehubs.org",
    "jefferson": "jefferson.resourcehubs.org",
}
HOST_TO_COUNTY: Mapping[str, str] = {v: k for k, v in CANONICAL_HOSTS.items()}

VALID_REDIRECT_STATUSES: frozenset[int] = frozenset(
    {200, 301, 302, 303, 307, 308, 404, 410}
)
DEFAULT_REQUIRED_HEADERS: tuple[str, ...] = (
    "strict-transport-security",
    "x-content-type-options",
    "x-frame-options",
    "referrer-policy",
    "content-security-policy",
)
CATCHALL_FUNCTION_RE = re.compile(
    r"(?:^|/)(?:\[\[\.\.\.[^\]]+\]\]|\[\[[^\]]+\]\]|\[[^\]]+\]|_middleware)\.(?:js|ts|mjs|cjs)$",
    re.IGNORECASE,
)


@dataclass(frozen=True)
class RedirectRule:
    line_no: int
    source: str
    target: str
    status: int
    force: bool = False


@dataclass
class CheckIssue:
    code: str
    severity: str  # "ERROR" | "WARN"
    section: str   # "redirects" | "headers" | "functions" | "routes_json" | "manifest"
    message: str
    line_no: int | None = None
    path: str | None = None

    def to_dict(self) -> dict[str, object]:
        d: dict[str, object] = {
            "code": self.code,
            "severity": self.severity,
            "section": self.section,
            "message": self.message,
        }
        if self.line_no is not None:
            d["line_no"] = self.line_no
        if self.path is not None:
            d["path"] = self.path
        return d


@dataclass
class ConfigCheckReport:
    status: str  # "PASS" | "FAIL" | "NOT_VERIFIED"
    exit_code: int
    county: str
    issues: list[CheckIssue] = field(default_factory=list)
    redirects_checked: int = 0
    header_blocks_checked: int = 0
    function_paths_checked: int = 0

    @property
    def errors(self) -> list[CheckIssue]:
        return [i for i in self.issues if i.severity == "ERROR"]

    @property
    def warnings(self) -> list[CheckIssue]:
        return [i for i in self.issues if i.severity == "WARN"]

    def to_dict(self) -> dict[str, object]:
        return {
            "status": self.status,
            "exit_code": self.exit_code,
            "county": self.county,
            "error_count": len(self.errors),
            "warning_count": len(self.warnings),
            "redirects_checked": self.redirects_checked,
            "header_blocks_checked": self.header_blocks_checked,
            "function_paths_checked": self.function_paths_checked,
            "issues": [i.to_dict() for i in self.issues],
        }


def _safe_rel_path(path: str) -> PurePosixPath:
    if not isinstance(path, str) or not path or "\\" in path or "\x00" in path:
        raise ValueError(f"unsafe path: {path!r}")
    p = PurePosixPath(path)
    if p.is_absolute() or ".." in p.parts or not p.parts:
        raise ValueError(f"unsafe path: {path!r}")
    return p


def _is_catchall_pattern(pattern: str) -> bool:
    p = pattern.strip()
    if p in ("/*", "*"):
        return True
    if p.endswith("/*") and p.count("/") == 1:
        return True
    if ":splat" in p and p.startswith("/"):
        return True
    return False


def _other_counties(county: str) -> frozenset[str]:
    return frozenset(c for c in COUNTIES if c != county)


def _detect_cross_county_host(url_or_value: str, county: str) -> str | None:
    """Return the offending county name if a URL/value references another county host."""
    lower = url_or_value.lower()
    for host, owner_county in HOST_TO_COUNTY.items():
        if owner_county == county:
            continue
        # Match exact host token (avoid matching tioga.resourcehubs.org as resourcehubs.org)
        pattern = rf"(?<![a-z0-9.-]){re.escape(host)}(?![a-z0-9.-])"
        if re.search(pattern, lower):
            return owner_county
    return None


def _detect_cross_county_path(path_str: str, county: str) -> str | None:
    """Return the offending county name if a path targets another county prefix."""
    lower = path_str.strip().lower()
    for other in _other_counties(county):
        if (
            lower == f"/{other}"
            or lower.startswith(f"/{other}/")
            or lower.startswith(f"sites/{other}/")
            or lower.startswith(f"/sites/{other}/")
        ):
            return other
    return None


def check_redirects_text(
    text: str,
    county: str,
    *,
    allow_cross_county_hosts: Iterable[str] = (),
    max_chain_hops: int = 2,
    protected_prefixes: Iterable[str] = ("/api/", "/resources/", "/about", "/housing"),
) -> tuple[list[CheckIssue], int]:
    """Check Netlify / Cloudflare Pages _redirects contents."""
    issues: list[CheckIssue] = []
    if county not in COUNTIES:
        return [
            CheckIssue(
                code="INVALID_COUNTY",
                severity="ERROR",
                section="redirects",
                message=f"Unknown county: {county!r}",
            )
        ], 0

    allow_hosts = {h.lower().strip() for h in allow_cross_county_hosts if h.strip()}
    rules: list[RedirectRule] = []

    for idx, raw_line in enumerate(text.splitlines(), start=1):
        line = raw_line.strip()
        if not line or line.startswith("#"):
            continue
        parts = line.split()
        if len(parts) < 2 or len(parts) > 3:
            issues.append(
                CheckIssue(
                    code="MALFORMED_REDIRECT",
                    severity="ERROR",
                    section="redirects",
                    line_no=idx,
                    message=f"Expected 2 or 3 tokens, got {len(parts)}: {line!r}",
                )
            )
            continue

        source, target = parts[0], parts[1]
        status = 301
        force = False
        if len(parts) == 3:
            raw_status = parts[2]
            if raw_status.endswith("!"):
                force = True
                raw_status = raw_status[:-1]
            if not raw_status.isdigit() or int(raw_status) not in VALID_REDIRECT_STATUSES:
                issues.append(
                    CheckIssue(
                        code="INVALID_REDIRECT_STATUS",
                        severity="ERROR",
                        section="redirects",
                        line_no=idx,
                        message=f"Invalid redirect status {parts[2]!r} for {source!r} -> {target!r}",
                    )
                )
                continue
            status = int(raw_status)

        rules.append(RedirectRule(line_no=idx, source=source, target=target, status=status, force=force))

    # Build simple source -> target graph for exact/static paths
    redirect_map: dict[str, RedirectRule] = {}
    catchall_seen_at: RedirectRule | None = None

    for rule in rules:
        # 1. Self-redirect
        if rule.source == rule.target:
            issues.append(
                CheckIssue(
                    code="REDIRECT_SELF_LOOP",
                    severity="ERROR",
                    section="redirects",
                    line_no=rule.line_no,
                    message=f"Self-redirect loop detected: {rule.source!r} -> {rule.target!r}",
                )
            )

        # 2. County isolation — source or target path prefix
        cross_src = _detect_cross_county_path(rule.source, county)
        if cross_src:
            issues.append(
                CheckIssue(
                    code="COUNTY_ISOLATION_REDIRECT_SOURCE",
                    severity="ERROR",
                    section="redirects",
                    line_no=rule.line_no,
                    message=(
                        f"Redirect source {rule.source!r} belongs to county {cross_src!r}, "
                        f"not {county!r}"
                    ),
                )
            )

        parsed_target = urlsplit(rule.target)
        if parsed_target.scheme in ("http", "https") and parsed_target.netloc:
            target_host = parsed_target.netloc.lower()
            cross_host = _detect_cross_county_host(target_host, county)
            if cross_host and target_host not in allow_hosts:
                issues.append(
                    CheckIssue(
                        code="COUNTY_ISOLATION_REDIRECT_HOST",
                        severity="ERROR",
                        section="redirects",
                        line_no=rule.line_no,
                        message=(
                            f"Redirect target {rule.target!r} points to county {cross_host!r} host "
                            f"{target_host!r} from {county!r}"
                        ),
                    )
                )
        else:
            cross_tgt = _detect_cross_county_path(rule.target, county)
            if cross_tgt:
                issues.append(
                    CheckIssue(
                        code="COUNTY_ISOLATION_REDIRECT_TARGET",
                        severity="ERROR",
                        section="redirects",
                        line_no=rule.line_no,
                        message=(
                            f"Redirect target {rule.target!r} belongs to county {cross_tgt!r}, "
                            f"not {county!r}"
                        ),
                    )
                )

        # 3. Unexpected catch-all detection & shadowing check
        if _is_catchall_pattern(rule.source):
            if catchall_seen_at is None:
                catchall_seen_at = rule
            if rule.force or rule.status == 200:
                issues.append(
                    CheckIssue(
                        code="CATCHALL_OVERRIDES_ROUTES",
                        severity="ERROR",
                        section="redirects",
                        line_no=rule.line_no,
                        message=(
                            f"Forced/rewrite catch-all {rule.source!r} -> {rule.target!r} ({rule.status}"
                            f"{'!' if rule.force else ''}) can override county routes"
                        ),
                    )
                )
        elif catchall_seen_at is not None:
            # Specific rule placed AFTER a catch-all is shadowed in top-down evaluation
            is_protected = any(rule.source.startswith(p) for p in protected_prefixes)
            issues.append(
                CheckIssue(
                    code="SHADOWED_BY_CATCHALL",
                    severity="ERROR",
                    section="redirects",
                    line_no=rule.line_no,
                    message=(
                        f"Rule {rule.source!r} (line {rule.line_no}) is shadowed by earlier catch-all "
                        f"{catchall_seen_at.source!r} (line {catchall_seen_at.line_no})"
                        + (" [protected route]" if is_protected else "")
                    ),
                )
            )

        if "*" not in rule.source and ":" not in rule.source:
            if rule.source in redirect_map:
                issues.append(
                    CheckIssue(
                        code="DUPLICATE_REDIRECT_SOURCE",
                        severity="WARN",
                        section="redirects",
                        line_no=rule.line_no,
                        message=(
                            f"Duplicate redirect source {rule.source!r} (already defined on line "
                            f"{redirect_map[rule.source].line_no})"
                        ),
                    )
                )
            else:
                redirect_map[rule.source] = rule

    # 4. Multi-hop loop and chain-length detection
    reported_cycles: set[frozenset[str]] = set()
    for src, first_rule in redirect_map.items():
        if src == first_rule.target:
            continue  # Already reported as self-loop
        visited: dict[str, int] = {src: 0}
        chain: list[str] = [src]
        current = first_rule.target
        hops = 1
        while current in redirect_map:
            if current in visited:
                cycle_start = visited[current]
                cycle_nodes = chain[cycle_start:]
                cycle_key = frozenset(cycle_nodes)
                if cycle_key not in reported_cycles:
                    reported_cycles.add(cycle_key)
                    cycle_desc = " -> ".join(cycle_nodes + [current])
                    issues.append(
                        CheckIssue(
                            code="REDIRECT_LOOP",
                            severity="ERROR",
                            section="redirects",
                            line_no=first_rule.line_no,
                            message=f"Multi-hop redirect loop detected: {cycle_desc}",
                        )
                    )
                break
            visited[current] = len(chain)
            chain.append(current)
            next_rule = redirect_map[current]
            current = next_rule.target
            hops += 1
            if hops > max_chain_hops and current not in redirect_map:
                issues.append(
                    CheckIssue(
                        code="REDIRECT_CHAIN_TOO_LONG",
                        severity="WARN",
                        section="redirects",
                        line_no=first_rule.line_no,
                        message=f"Redirect chain has {hops} hops (max {max_chain_hops}): {' -> '.join(chain + [current])}",
                    )
                )
                break
            if hops > 10:
                break

    return issues, len(rules)


def check_headers_text(
    text: str,
    county: str,
    *,
    required_headers: Iterable[str] = DEFAULT_REQUIRED_HEADERS,
    allow_cross_county_hosts: Iterable[str] = (),
) -> tuple[list[CheckIssue], int]:
    """Check Netlify / Cloudflare Pages _headers contents."""
    issues: list[CheckIssue] = []
    if county not in COUNTIES:
        return [
            CheckIssue(
                code="INVALID_COUNTY",
                severity="ERROR",
                section="headers",
                message=f"Unknown county: {county!r}",
            )
        ], 0

    allow_hosts = {h.lower().strip() for h in allow_cross_county_hosts if h.strip()}
    blocks: dict[str, dict[str, tuple[str, int]]] = {}
    current_path: str | None = None

    for idx, raw_line in enumerate(text.splitlines(), start=1):
        stripped = raw_line.strip()
        if not stripped or stripped.startswith("#"):
            continue
        is_indented = raw_line[0].isspace()
        if not is_indented:
            current_path = stripped
            blocks.setdefault(current_path, {})
            cross_p = _detect_cross_county_path(current_path, county)
            if cross_p:
                issues.append(
                    CheckIssue(
                        code="COUNTY_ISOLATION_HEADER_PATH",
                        severity="ERROR",
                        section="headers",
                        line_no=idx,
                        path=current_path,
                        message=(
                            f"Header rule path {current_path!r} targets county {cross_p!r}, "
                            f"not {county!r}"
                        ),
                    )
                )
        else:
            if current_path is None:
                issues.append(
                    CheckIssue(
                        code="MALFORMED_HEADER_LINE",
                        severity="ERROR",
                        section="headers",
                        line_no=idx,
                        message=f"Indented header line without a route path: {stripped!r}",
                    )
                )
                continue
            if ":" not in stripped:
                issues.append(
                    CheckIssue(
                        code="MALFORMED_HEADER_LINE",
                        severity="ERROR",
                        section="headers",
                        line_no=idx,
                        path=current_path,
                        message=f"Header line missing ':': {stripped!r}",
                    )
                )
                continue
            name, value = stripped.split(":", 1)
            h_name = name.strip().lower()
            h_val = value.strip()
            blocks[current_path][h_name] = (h_val, idx)

            # Check overly permissive CORS
            if h_name == "access-control-allow-origin" and h_val == "*":
                issues.append(
                    CheckIssue(
                        code="PERMISSIVE_CORS_WILDCARD",
                        severity="WARN",
                        section="headers",
                        line_no=idx,
                        path=current_path,
                        message=f"Wildcard Access-Control-Allow-Origin: * on {current_path!r}",
                    )
                )

            # Check cross-county host leaks in Location / ACAO / CSP
            if h_name in ("location", "access-control-allow-origin", "content-security-policy"):
                cross_h = _detect_cross_county_host(h_val, county)
                if cross_h:
                    offending_host = CANONICAL_HOSTS[cross_h]
                    if offending_host not in allow_hosts:
                        issues.append(
                            CheckIssue(
                                code="COUNTY_ISOLATION_HEADER_VALUE",
                                severity="ERROR",
                                section="headers",
                                line_no=idx,
                                path=current_path,
                                message=(
                                    f"Header {h_name!r} references county {cross_h!r} host "
                                    f"{offending_host!r} inside {county!r} config"
                                ),
                            )
                        )

    if not blocks:
        issues.append(
            CheckIssue(
                code="EMPTY_HEADERS_FILE",
                severity="ERROR",
                section="headers",
                message="_headers contains no route header blocks",
            )
        )
        return issues, 0

    global_headers = blocks.get("/*")
    if global_headers is None:
        issues.append(
            CheckIssue(
                code="MISSING_GLOBAL_HEADER_BLOCK",
                severity="ERROR",
                section="headers",
                message="Missing global '/*' block in _headers to enforce baseline security headers",
            )
        )
    else:
        for req in required_headers:
            req_l = req.strip().lower()
            if req_l not in global_headers:
                issues.append(
                    CheckIssue(
                        code="MISSING_SECURITY_HEADER",
                        severity="ERROR",
                        section="headers",
                        path="/*",
                        message=f"Missing required security header {req_l!r} on '/*'",
                    )
                )
        # Specific value sanity checks on /*
        hsts = global_headers.get("strict-transport-security")
        if hsts and "max-age=" not in hsts[0].lower():
            issues.append(
                CheckIssue(
                    code="WEAK_SECURITY_HEADER",
                    severity="ERROR",
                    section="headers",
                    line_no=hsts[1],
                    path="/*",
                    message="Strict-Transport-Security must include max-age=",
                )
            )
        xcto = global_headers.get("x-content-type-options")
        if xcto and xcto[0].lower() != "nosniff":
            issues.append(
                CheckIssue(
                    code="WEAK_SECURITY_HEADER",
                    severity="ERROR",
                    section="headers",
                    line_no=xcto[1],
                    path="/*",
                    message=f"X-Content-Type-Options should be 'nosniff', got {xcto[0]!r}",
                )
            )
        xfo = global_headers.get("x-frame-options")
        if xfo and xfo[0].upper() not in ("DENY", "SAMEORIGIN"):
            issues.append(
                CheckIssue(
                    code="WEAK_SECURITY_HEADER",
                    severity="ERROR",
                    section="headers",
                    line_no=xfo[1],
                    path="/*",
                    message=f"X-Frame-Options should be DENY or SAMEORIGIN, got {xfo[0]!r}",
                )
            )

    return issues, len(blocks)


def check_functions_manifest(
    county: str,
    changed_paths: Sequence[str],
    removed_paths: Sequence[str] = (),
    *,
    allow_catchall_functions: Iterable[str] = (),
    routes_json: Mapping[str, object] | None = None,
) -> tuple[list[CheckIssue], int]:
    """Check functions/ change manifests and optional _routes.json."""
    issues: list[CheckIssue] = []
    if county not in COUNTIES:
        return [
            CheckIssue(
                code="INVALID_COUNTY",
                severity="ERROR",
                section="functions",
                message=f"Unknown county: {county!r}",
            )
        ], 0

    allow_catchall = {p.strip() for p in allow_catchall_functions if p.strip()}
    checked = 0

    for kind, paths in (("changed", changed_paths), ("removed", removed_paths)):
        for raw_path in paths:
            try:
                parsed = _safe_rel_path(raw_path)
            except ValueError as exc:
                issues.append(
                    CheckIssue(
                        code="UNSAFE_MANIFEST_PATH",
                        severity="ERROR",
                        section="manifest",
                        path=str(raw_path),
                        message=str(exc),
                    )
                )
                continue

            # Cross-county path check (e.g. sites/tioga/functions/... inside broome manifest)
            if len(parsed.parts) >= 2 and parsed.parts[0] == "sites" and parsed.parts[1] != county:
                issues.append(
                    CheckIssue(
                        code="COUNTY_ISOLATION_MANIFEST_PATH",
                        severity="ERROR",
                        section="functions",
                        path=raw_path,
                        message=(
                            f"{kind} path {raw_path!r} targets county {parsed.parts[1]!r}, "
                            f"not {county!r}"
                        ),
                    )
                )

            if parsed.parts[0] == "functions" or (
                len(parsed.parts) >= 3 and parsed.parts[0] == "sites" and parsed.parts[2] == "functions"
            ):
                checked += 1
                if kind == "removed":
                    issues.append(
                        CheckIssue(
                            code="FUNCTION_REMOVED_NEEDS_REVIEW",
                            severity="WARN",
                            section="functions",
                            path=raw_path,
                            message=f"Removed function file {raw_path!r} requires manual route review",
                        )
                    )
                if CATCHALL_FUNCTION_RE.search(raw_path) and raw_path not in allow_catchall:
                    issues.append(
                        CheckIssue(
                            code="CATCHALL_FUNCTION_OVERRIDE",
                            severity="ERROR",
                            section="functions",
                            path=raw_path,
                            message=(
                                f"Catch-all/middleware function {raw_path!r} can override "
                                f"county routes unless explicitly allowlisted"
                            ),
                        )
                    )
                # Detect cross-county directory inside functions/
                for other in _other_counties(county):
                    if other in [part.lower() for part in parsed.parts]:
                        issues.append(
                            CheckIssue(
                                code="COUNTY_ISOLATION_FUNCTION_PATH",
                                severity="ERROR",
                                section="functions",
                                path=raw_path,
                                message=(
                                    f"Function path {raw_path!r} references county {other!r} "
                                    f"inside {county!r} manifest"
                                ),
                            )
                        )

    if routes_json is not None:
        include = routes_json.get("include", [])
        exclude = routes_json.get("exclude", [])
        if not isinstance(include, list) or not isinstance(exclude, list):
            issues.append(
                CheckIssue(
                    code="INVALID_ROUTES_JSON",
                    severity="ERROR",
                    section="routes_json",
                    message="_routes.json 'include' and 'exclude' must both be lists",
                )
            )
        else:
            if "/*" in include and not exclude:
                issues.append(
                    CheckIssue(
                        code="ROUTES_JSON_CATCHALL",
                        severity="ERROR",
                        section="routes_json",
                        message="_routes.json includes '/*' with empty 'exclude', intercepting all static county routes",
                    )
                )
            for pattern in include:
                if isinstance(pattern, str):
                    cross_p = _detect_cross_county_path(pattern, county)
                    if cross_p:
                        issues.append(
                            CheckIssue(
                                code="COUNTY_ISOLATION_ROUTES_JSON",
                                severity="ERROR",
                                section="routes_json",
                                message=f"_routes.json include {pattern!r} references county {cross_p!r}",
                            )
                        )

    return issues, checked


def run_config_checks(
    county: str,
    *,
    redirects_text: str | None = None,
    headers_text: str | None = None,
    changed_paths: Sequence[str] = (),
    removed_paths: Sequence[str] = (),
    routes_json: Mapping[str, object] | None = None,
    allow_cross_county_hosts: Iterable[str] = (),
    allow_catchall_functions: Iterable[str] = (),
) -> ConfigCheckReport:
    """Run all supplied config checks and return a unified ConfigCheckReport."""
    if county not in COUNTIES:
        return ConfigCheckReport(
            status="FAIL",
            exit_code=1,
            county=county,
            issues=[
                CheckIssue(
                    code="INVALID_COUNTY",
                    severity="ERROR",
                    section="manifest",
                    message=f"Unknown county: {county!r}",
                )
            ],
        )

    if redirects_text is None and headers_text is None and not changed_paths and not removed_paths and routes_json is None:
        return ConfigCheckReport(
            status="NOT_VERIFIED",
            exit_code=2,
            county=county,
            issues=[
                CheckIssue(
                    code="NO_INPUTS_PROVIDED",
                    severity="ERROR",
                    section="manifest",
                    message="No _redirects, _headers, _routes.json, or manifest paths provided",
                )
            ],
        )

    report = ConfigCheckReport(status="PASS", exit_code=0, county=county)

    if redirects_text is not None:
        r_issues, r_count = check_redirects_text(
            redirects_text,
            county,
            allow_cross_county_hosts=allow_cross_county_hosts,
        )
        report.issues.extend(r_issues)
        report.redirects_checked = r_count

    if headers_text is not None:
        h_issues, h_count = check_headers_text(
            headers_text,
            county,
            allow_cross_county_hosts=allow_cross_county_hosts,
        )
        report.issues.extend(h_issues)
        report.header_blocks_checked = h_count

    if changed_paths or removed_paths or routes_json is not None:
        f_issues, f_count = check_functions_manifest(
            county,
            changed_paths=changed_paths,
            removed_paths=removed_paths,
            allow_catchall_functions=allow_catchall_functions,
            routes_json=routes_json,
        )
        report.issues.extend(f_issues)
        report.function_paths_checked = f_count

    if report.errors:
        report.status = "FAIL"
        report.exit_code = 1
    else:
        report.status = "PASS"
        report.exit_code = 0
    return report


def main(argv: Sequence[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        description="Offline _redirects, _headers, _routes.json, and functions/ config checker."
    )
    parser.add_argument("--county", required=True, choices=sorted(COUNTIES))
    parser.add_argument("--redirects", type=Path, help="Path to _redirects file")
    parser.add_argument("--headers", type=Path, help="Path to _headers file")
    parser.add_argument("--routes-json", type=Path, help="Path to _routes.json file")
    parser.add_argument("--manifest", type=Path, help="Path to JSON file with changed_paths/removed_paths")
    parser.add_argument("--output", type=Path, help="Optional JSON report output file")
    args = parser.parse_args(argv)

    try:
        redirects_text = args.redirects.read_text(encoding="utf-8") if args.redirects else None
        headers_text = args.headers.read_text(encoding="utf-8") if args.headers else None
        routes_json = json.loads(args.routes_json.read_text(encoding="utf-8")) if args.routes_json else None
        changed_paths: list[str] = []
        removed_paths: list[str] = []
        if args.manifest:
            manifest = json.loads(args.manifest.read_text(encoding="utf-8"))
            changed_paths = list(manifest.get("changed_paths", []))
            removed_paths = list(manifest.get("removed_paths", []))
    except (OSError, json.JSONDecodeError) as exc:
        err_report = ConfigCheckReport(
            status="NOT_VERIFIED",
            exit_code=2,
            county=args.county,
            issues=[
                CheckIssue(
                    code="INPUT_READ_ERROR",
                    severity="ERROR",
                    section="manifest",
                    message=str(exc),
                )
            ],
        )
        print(json.dumps(err_report.to_dict(), indent=2))
        return 2

    report = run_config_checks(
        args.county,
        redirects_text=redirects_text,
        headers_text=headers_text,
        changed_paths=changed_paths,
        removed_paths=removed_paths,
        routes_json=routes_json,
    )
    payload = json.dumps(report.to_dict(), indent=2)
    if args.output:
        args.output.write_text(payload + "\n", encoding="utf-8")
    print(payload)
    return report.exit_code


if __name__ == "__main__":
    sys.exit(main())
