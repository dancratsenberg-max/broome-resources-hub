#!/usr/bin/env python3
"""Deployment Receipt & Production Readback Validator (offline, stdlib only).

Lane A — Gus overnight build (Dec 27, 2026) for Deeds & Dan.
Extends Tally v3 (hub_live_check.py) and Johnny's independent review patch
(Johnny-v3-independent-review-test-patch.zip) with:
  - Strict deployment receipt schema validation
  - Build / commit / deploy identity verification
  - County isolation checks (host, path prefix, card ID prefix)
  - Fenced-ID refusal guard (configurable; default includes P-070)
  - Safe path / public-vs-config routing & cross-host redirect checks
  - Deterministic rollback trigger evaluation

Offline only. Zero network calls are made unless the caller supplies a fetcher.
"""
from __future__ import annotations

from dataclasses import dataclass, field
import hashlib
import json
from pathlib import Path, PurePosixPath
import re
import subprocess
from typing import Callable, Iterable, Mapping, Sequence
from urllib.parse import quote, urlsplit

COUNTIES: frozenset[str] = frozenset({"broome", "tioga", "jefferson"})
TARGETS: frozenset[str] = frozenset({"proof", "preview", "production"})
CANONICAL_HOSTS: Mapping[str, str] = {
    "broome": "resourcehubs.org",
    "tioga": "tioga.resourcehubs.org",
    "jefferson": "jefferson.resourcehubs.org",
}
HEX40_RE = re.compile(r"^[0-9a-fA-F]{40}$")
CARD_ID_PREFIX_BY_COUNTY: Mapping[str, tuple[str, ...]] = {
    "broome": ("P-", "BR-"),
    "tioga": ("TI-",),
    "jefferson": ("JE-",),
}
DYNAMIC_OR_CONFIG_NAMES: frozenset[str] = frozenset({"_headers", "_redirects", "_routes.json"})


class HttpFetchError(Exception):
    """Raised by a fetcher when an HTTP error status is returned."""

    def __init__(self, url: str, status_code: int, message: str = "") -> None:
        super().__init__(f"HTTP {status_code} for {url}: {message}")
        self.url = url
        self.status_code = status_code


@dataclass(frozen=True)
class FetchResponse:
    body: bytes
    final_url: str
    status_code: int = 200


@dataclass
class ValidationReport:
    status: str  # "PASS" | "FAIL" | "NOT_VERIFIED"
    exit_code: int  # 0 pass, 1 fail/exceptions, 2 not verified
    county: str
    target: str
    errors: list[str] = field(default_factory=list)
    warnings: list[str] = field(default_factory=list)
    checked_routes: list[str] = field(default_factory=list)
    content_mismatch: dict[str, str] = field(default_factory=dict)
    could_not_read: dict[str, str] = field(default_factory=dict)
    unverified_config_paths: list[str] = field(default_factory=list)
    fenced_hits: list[str] = field(default_factory=list)
    county_violations: list[str] = field(default_factory=list)
    rollback_decision: dict[str, object] = field(default_factory=dict)


def path_safe(path: str) -> PurePosixPath:
    if not isinstance(path, str) or not path or "\\" in path or "\x00" in path:
        raise ValueError(f"unsafe path: {path!r}")
    p = PurePosixPath(path)
    if p.is_absolute() or ".." in p.parts or not p.parts:
        raise ValueError(f"unsafe path: {path!r}")
    return p


def is_public_static_path(path: str) -> bool:
    p = path_safe(path)
    return not (
        p.parts[0] == "functions"
        or p.name in DYNAMIC_OR_CONFIG_NAMES
        or any(part.startswith(".") for part in p.parts)
    )


def url_for_path(base_url: str, path: str) -> str:
    p = path_safe(path)
    if p.name == "index.html":
        route = "" if len(p.parts) == 1 else "/".join(p.parts[:-1]) + "/"
    else:
        route = path[:-5] if path.endswith(".html") else path
    return base_url.rstrip("/") + "/" + quote(route, safe="/")


def diff_manifest(root: Path, county: str, base_commit: str, head_commit: str) -> tuple[list[str], list[str]]:
    """Compute exact changed and removed paths under sites/<county>/ between two 40-char commits."""
    if county not in COUNTIES:
        raise ValueError(f"unknown county: {county!r}")
    for ref in (base_commit, head_commit):
        if not isinstance(ref, str) or not HEX40_RE.match(ref):
            raise ValueError("exact 40-character hex commit required")

    def git(*args: str) -> bytes:
        return subprocess.check_output(["git", "-C", str(root), *args])

    actual_head = git("rev-parse", "HEAD").decode("utf-8").strip()
    if actual_head != head_commit:
        raise ValueError("checkout HEAD does not match requested head commit")
    for ref in (base_commit, head_commit):
        git("cat-file", "-e", f"{ref}^{{commit}}")

    raw = git("diff", "--name-status", "-z", "--no-renames", base_commit, head_commit, "--", f"sites/{county}/")
    parts = raw.decode("utf-8").split("\x00")[:-1]
    if len(parts) % 2 != 0:
        raise ValueError("unexpected git diff record length")

    changed: list[str] = []
    removed: list[str] = []
    prefix = f"sites/{county}/"
    for kind, name in zip(parts[::2], parts[1::2]):
        if not name.startswith(prefix):
            raise ValueError(f"county path mismatch in git diff: {name!r}")
        rel = name[len(prefix):]
        path_safe(rel)
        (removed if kind == "D" else changed).append(rel)
    return changed, removed


def check_county_id_isolation(county: str, card_ids: Sequence[str]) -> list[str]:
    """Flag card IDs whose prefix belongs to a different county."""
    violations: list[str] = []
    if county not in COUNTIES:
        return [f"unknown county {county!r}"]
    allowed = CARD_ID_PREFIX_BY_COUNTY[county]
    for cid in card_ids:
        if not isinstance(cid, str) or not cid.strip():
            violations.append(f"invalid card id: {cid!r}")
            continue
        if not cid.startswith(allowed):
            violations.append(f"cross-county card id {cid!r} not allowed for county {county!r}")
    return violations


def validate_receipt_schema(
    receipt: Mapping[str, object],
    fenced_ids: Iterable[str] = ("P-070",),
) -> tuple[list[str], list[str], list[str]]:
    """Validate deployment receipt schema, identity fields, county isolation, and fences.

    Returns (errors, county_violations, fenced_hits).
    """
    errors: list[str] = []
    county_violations: list[str] = []
    fenced_hits: list[str] = []

    required = (
        "county",
        "target",
        "build_id",
        "commit_sha",
        "baseline_commit_sha",
        "deploy_id",
        "deploy_url",
        "live_base_url",
        "changed_ids",
        "changed_paths",
        "removed_paths",
        "expected_routes",
    )
    for key in required:
        if key not in receipt:
            errors.append(f"missing required receipt field: {key}")
    if errors:
        return errors, county_violations, fenced_hits

    county = receipt["county"]
    target = receipt["target"]
    if not isinstance(county, str) or county not in COUNTIES:
        errors.append(f"invalid county: {county!r}")
        return errors, county_violations, fenced_hits
    if not isinstance(target, str) or target not in TARGETS:
        errors.append(f"invalid target: {target!r}")

    for field_name in ("build_id", "deploy_id"):
        val = receipt[field_name]
        if not isinstance(val, str) or not val.strip():
            errors.append(f"empty or invalid {field_name}")

    for sha_field in ("commit_sha", "baseline_commit_sha"):
        sha = receipt[sha_field]
        if not isinstance(sha, str) or not HEX40_RE.match(sha):
            errors.append(f"{sha_field} must be a 40-character hex SHA")

    live_base_url = receipt["live_base_url"]
    deploy_url = receipt["deploy_url"]
    if not isinstance(deploy_url, str) or urlsplit(deploy_url).scheme != "https" or not urlsplit(deploy_url).netloc:
        errors.append("deploy_url must be a valid https:// URL")
    if not isinstance(live_base_url, str) or urlsplit(live_base_url).scheme != "https":
        errors.append("live_base_url must be a valid https:// URL")
    else:
        host = urlsplit(live_base_url).netloc.lower()
        expected_host = CANONICAL_HOSTS[county]
        if target == "production" and host != expected_host:
            msg = f"production live_base_url host {host!r} != canonical host {expected_host!r}"
            county_violations.append(msg)
            errors.append(msg)

    changed_ids = receipt["changed_ids"]
    if not isinstance(changed_ids, list) or any(not isinstance(x, str) for x in changed_ids):
        errors.append("changed_ids must be a list of strings")
    else:
        fenced_set = {x.strip() for x in fenced_ids if x and x.strip()}
        for cid in changed_ids:
            if cid.strip() in fenced_set:
                fenced_hits.append(cid)
                errors.append(f"fenced card id present in receipt: {cid}")
        id_viols = check_county_id_isolation(county, changed_ids)
        county_violations.extend(id_viols)
        errors.extend(id_viols)

    for list_field in ("changed_paths", "removed_paths"):
        vals = receipt[list_field]
        if not isinstance(vals, list) or any(not isinstance(x, str) for x in vals):
            errors.append(f"{list_field} must be a list of strings")
            continue
        for p in vals:
            try:
                parsed = path_safe(p)
            except ValueError as exc:
                errors.append(f"{list_field}: {exc}")
                continue
            # Reject explicit cross-county path prefixes like sites/tioga/... inside broome receipt
            if len(parsed.parts) >= 2 and parsed.parts[0] == "sites" and parsed.parts[1] != county:
                msg = f"{list_field} contains cross-county path {p!r} for county {county!r}"
                county_violations.append(msg)
                errors.append(msg)

    expected_routes = receipt["expected_routes"]
    if not isinstance(expected_routes, list):
        errors.append("expected_routes must be a list of objects")
    else:
        for idx, item in enumerate(expected_routes):
            if not isinstance(item, Mapping):
                errors.append(f"expected_routes[{idx}] must be a mapping")
                continue
            rpath = item.get("path")
            if not isinstance(rpath, str):
                errors.append(f"expected_routes[{idx}] missing string path")
            else:
                try:
                    path_safe(rpath)
                except ValueError as exc:
                    errors.append(f"expected_routes[{idx}]: {exc}")
            # Require at least one concrete expectation (sha256, must_contain, or fields)
            if not any(k in item for k in ("sha256", "must_contain", "expected_fields")):
                errors.append(f"expected_routes[{idx}] must define sha256, must_contain, or expected_fields")

    return errors, county_violations, fenced_hits


def evaluate_rollback(
    report: ValidationReport,
    previous_deploy_id: str | None = None,
) -> dict[str, object]:
    """Determine whether to keep, hold, or trigger rollback from a ValidationReport."""
    if report.status == "PASS" and report.exit_code == 0:
        return {
            "action": "NO_ROLLBACK",
            "can_close": True,
            "reason_codes": [],
            "rollback_to_deploy_id": None,
        }

    reasons: list[str] = []
    if report.fenced_hits:
        reasons.append("FENCED_ID_EXPOSED")
    if report.county_violations:
        reasons.append("COUNTY_ISOLATION_VIOLATION")
    if report.content_mismatch:
        reasons.append("LIVE_CONTENT_MISMATCH")
    if report.could_not_read:
        reasons.append("LIVE_READBACK_UNREACHABLE")
    if report.unverified_config_paths:
        reasons.append("DYNAMIC_OR_CONFIG_UNVERIFIED")
    if report.errors and not reasons:
        reasons.append("RECEIPT_OR_VALIDATION_ERROR")

    critical = {
        "FENCED_ID_EXPOSED",
        "COUNTY_ISOLATION_VIOLATION",
        "LIVE_CONTENT_MISMATCH",
    }
    should_rollback = any(r in critical for r in reasons)
    if should_rollback and previous_deploy_id:
        action = "TRIGGER_ROLLBACK"
        target_id: str | None = previous_deploy_id
    else:
        action = "HOLD_DO_NOT_CLOSE"
        target_id = previous_deploy_id if should_rollback else None

    return {
        "action": action,
        "can_close": False,
        "reason_codes": reasons,
        "rollback_to_deploy_id": target_id,
    }


def validate_deployment(
    receipt: Mapping[str, object],
    site_root: Path,
    fetcher: Callable[[str], FetchResponse],
    previous_deploy_id: str | None = None,
    fenced_ids: Iterable[str] = ("P-070",),
    require_manifest: bool = True,
) -> ValidationReport:
    """Validate a deployment receipt and read back changed/removed/expected routes."""
    county = str(receipt.get("county", ""))
    target = str(receipt.get("target", ""))
    report = ValidationReport(status="NOT_VERIFIED", exit_code=2, county=county, target=target)

    if require_manifest and receipt.get("changed_paths") is None:
        report.errors.append("exact changed-path manifest missing")
        report.rollback_decision = evaluate_rollback(report, previous_deploy_id)
        return report

    errors, county_viols, fenced_hits = validate_receipt_schema(receipt, fenced_ids=fenced_ids)
    report.errors.extend(errors)
    report.county_violations.extend(county_viols)
    report.fenced_hits.extend(fenced_hits)
    if errors:
        report.status = "FAIL"
        report.exit_code = 1
        report.rollback_decision = evaluate_rollback(report, previous_deploy_id)
        return report

    changed_paths: list[str] = list(receipt["changed_paths"])  # type: ignore[arg-type]
    removed_paths: list[str] = list(receipt["removed_paths"])  # type: ignore[arg-type]
    expected_routes: list[Mapping[str, object]] = list(receipt["expected_routes"])  # type: ignore[arg-type]
    live_base_url = str(receipt["live_base_url"])
    expected_netloc = urlsplit(live_base_url).netloc.lower()

    # Dynamic/config changes cannot be proven by static byte fetch alone -> fail closed (exit 2)
    excluded = sorted(
        p for p in set(changed_paths) | set(removed_paths)
        if not is_public_static_path(p)
    )
    if excluded:
        report.unverified_config_paths = excluded
        report.errors.append("dynamic/config changes require route tests before closing")
        report.status = "NOT_VERIFIED"
        report.exit_code = 2
        report.rollback_decision = evaluate_rollback(report, previous_deploy_id)
        return report

    # Verify all changed static paths + explicit expected routes
    to_check = sorted(set(changed_paths) | {str(r["path"]) for r in expected_routes})
    expected_by_path: dict[str, Mapping[str, object]] = {str(r["path"]): r for r in expected_routes}

    if not to_check and not removed_paths:
        report.errors.append("nothing to verify (empty manifest and no expected routes)")
        report.status = "NOT_VERIFIED"
        report.exit_code = 2
        report.rollback_decision = evaluate_rollback(report, previous_deploy_id)
        return report

    for rel in to_check:
        report.checked_routes.append(rel)
        url = url_for_path(live_base_url, rel)
        try:
            resp = fetcher(url)
        except HttpFetchError as exc:
            report.could_not_read[rel] = f"HTTP {exc.status_code}"
            continue
        except Exception as exc:
            report.could_not_read[rel] = type(exc).__name__
            continue

        actual_netloc = urlsplit(resp.final_url).netloc.lower()
        if actual_netloc and actual_netloc != expected_netloc:
            msg = f"cross-host redirect for {rel}: {actual_netloc!r} != {expected_netloc!r}"
            report.county_violations.append(msg)
            report.content_mismatch[rel] = "cross-host redirect"
            continue

        local_file = site_root / path_safe(rel)
        if not local_file.is_file():
            report.content_mismatch[rel] = "expected local output missing"
            continue

        local_bytes = local_file.read_bytes()
        if resp.body != local_bytes:
            report.content_mismatch[rel] = "content differs from build output"
            continue

        spec = expected_by_path.get(rel)
        if spec:
            if "sha256" in spec:
                actual_hash = hashlib.sha256(resp.body).hexdigest()
                if actual_hash != spec["sha256"]:
                    report.content_mismatch[rel] = "sha256 mismatch"
            if "must_contain" in spec:
                text = resp.body.decode("utf-8", errors="replace")
                for needle in spec["must_contain"]:  # type: ignore[union-attr]
                    if str(needle) not in text:
                        report.content_mismatch[rel] = f"missing expected substring: {needle!r}"
                        break
            if "expected_fields" in spec:
                try:
                    parsed = json.loads(resp.body.decode("utf-8"))
                except json.JSONDecodeError:
                    report.content_mismatch[rel] = "expected JSON for expected_fields check"
                else:
                    for key, expected_val in spec["expected_fields"].items():  # type: ignore[union-attr]
                        if parsed.get(key) != expected_val:
                            report.content_mismatch[rel] = f"field mismatch for {key!r}"
                            break

    for rel in sorted(set(removed_paths)):
        report.checked_routes.append(rel)
        url = url_for_path(live_base_url, rel)
        try:
            resp = fetcher(url)
        except HttpFetchError as exc:
            if exc.status_code in (404, 410):
                continue
            report.could_not_read[rel] = f"HTTP {exc.status_code}"
            continue
        except Exception as exc:
            report.could_not_read[rel] = type(exc).__name__
            continue
        if resp.status_code in (404, 410):
            continue
        report.content_mismatch[rel] = "deleted route still served"

    ok = not report.content_mismatch and not report.could_not_read and not report.county_violations
    if ok:
        report.status = "PASS"
        report.exit_code = 0
    else:
        report.status = "FAIL"
        report.exit_code = 1
    report.rollback_decision = evaluate_rollback(report, previous_deploy_id)
    return report
