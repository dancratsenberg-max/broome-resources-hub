#!/usr/bin/env python3
"""Offline unit tests for deploy_receipt_validator.py.

Explicitly covers:
  1. All 10 live-check failure/fixture cases from Johnny's v3 review patch
     (Johnny-v3-independent-review-test-patch.zip/test_live.py):
       - good
       - stale_html
       - changed_ordinary
       - missing_manifest
       - config_blocks
       - deleted_route_still_served
       - deleted_route_absent
       - network_failure
       - path_escape
       - diff_manifest
  2. Receipt schema, build/commit/deploy identity checks
  3. County isolation (host, card ID prefix, path prefix, cross-host redirect)
  4. Fenced ID refusal (P-070)
  5. Rollback trigger decisions
  6. Expected route JSON fields & SHA-256 verification
"""
from __future__ import annotations

import hashlib
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest

sys.path.insert(0, str(Path(__file__).parent))
import deploy_receipt_validator as drv  # noqa: E402

BASE_SHA = "a" * 40
HEAD_SHA = "b" * 40


def make_receipt(
    *,
    county: str = "tioga",
    target: str = "production",
    changed_ids: list[str] | None = None,
    changed_paths: list[str] | None = None,
    removed_paths: list[str] | None = None,
    expected_routes: list[dict] | None = None,
    live_base_url: str | None = None,
    commit_sha: str = HEAD_SHA,
    baseline_commit_sha: str = BASE_SHA,
    build_id: str = "build-001",
    deploy_id: str = "dep-002",
) -> dict:
    host = drv.CANONICAL_HOSTS.get(county, "unknown.invalid")
    return {
        "county": county,
        "target": target,
        "build_id": build_id,
        "commit_sha": commit_sha,
        "baseline_commit_sha": baseline_commit_sha,
        "deploy_id": deploy_id,
        "deploy_url": f"https://{deploy_id}.{host}",
        "live_base_url": live_base_url or f"https://{host}",
        "changed_ids": ["TI-101"] if changed_ids is None else changed_ids,
        "changed_paths": ["sub/ordinary.html"] if changed_paths is None else changed_paths,
        "removed_paths": [] if removed_paths is None else removed_paths,
        "expected_routes": (
            [{"path": "sub/ordinary.html", "must_contain": ["new ordinary"]}]
            if expected_routes is None
            else expected_routes
        ),
    }


class TestDeployReceiptValidator(unittest.TestCase):
    def setUp(self) -> None:
        self.tmp = tempfile.TemporaryDirectory()
        self.root = Path(self.tmp.name)
        self.site = self.root / "sites" / "tioga"
        (self.site / "sub").mkdir(parents=True)
        (self.site / "data" / "tioga").mkdir(parents=True)
        (self.site / "sub" / "demo.html").write_bytes(b"new demo")
        (self.site / "sub" / "ordinary.html").write_bytes(b"new ordinary")
        (self.site / "data" / "tioga" / "status.json").write_text(
            json.dumps({"county": "tioga", "count": 42}),
            encoding="utf-8",
        )

    def tearDown(self) -> None:
        self.tmp.cleanup()

    def good_fetcher(self, url: str) -> drv.FetchResponse:
        if url.endswith("/sub/demo"):
            return drv.FetchResponse(b"new demo", url)
        if url.endswith("/sub/ordinary"):
            return drv.FetchResponse(b"new ordinary", url)
        if url.endswith("/data/tioga/status.json"):
            return drv.FetchResponse(
                (self.site / "data" / "tioga" / "status.json").read_bytes(),
                url,
            )
        raise drv.HttpFetchError(url, 404, "not found")

    # --- 10 explicit cases matching Johnny's test_live.py ---

    def test_01_good(self) -> None:
        report = drv.validate_deployment(make_receipt(), self.site, self.good_fetcher, previous_deploy_id="dep-001")
        self.assertEqual(report.exit_code, 0)
        self.assertEqual(report.status, "PASS")
        self.assertEqual(report.rollback_decision["action"], "NO_ROLLBACK")
        self.assertTrue(report.rollback_decision["can_close"])

    def test_02_stale_html(self) -> None:
        stale_fetcher = lambda u: drv.FetchResponse(b"stale html", u)
        report = drv.validate_deployment(make_receipt(), self.site, stale_fetcher, previous_deploy_id="dep-001")
        self.assertEqual(report.exit_code, 1)
        self.assertIn("sub/ordinary.html", report.content_mismatch)
        self.assertEqual(report.rollback_decision["action"], "TRIGGER_ROLLBACK")
        self.assertEqual(report.rollback_decision["rollback_to_deploy_id"], "dep-001")

    def test_03_changed_ordinary_route_is_checked(self) -> None:
        receipt = make_receipt(changed_paths=["sub/ordinary.html"], expected_routes=[])
        report = drv.validate_deployment(receipt, self.site, self.good_fetcher)
        self.assertEqual(report.exit_code, 0)
        self.assertIn("sub/ordinary.html", report.checked_routes)

    def test_04_missing_manifest_fails_closed(self) -> None:
        receipt = make_receipt()
        receipt["changed_paths"] = None
        report = drv.validate_deployment(receipt, self.site, self.good_fetcher)
        self.assertEqual(report.exit_code, 2)
        self.assertEqual(report.status, "NOT_VERIFIED")
        self.assertFalse(report.rollback_decision["can_close"])

    def test_05_config_change_blocks_static_pass(self) -> None:
        receipt = make_receipt(changed_paths=["_redirects"], expected_routes=[])
        report = drv.validate_deployment(receipt, self.site, self.good_fetcher)
        self.assertEqual(report.exit_code, 2)
        self.assertEqual(report.unverified_config_paths, ["_redirects"])
        self.assertIn("DYNAMIC_OR_CONFIG_UNVERIFIED", report.rollback_decision["reason_codes"])

    def test_06_deleted_route_still_served(self) -> None:
        receipt = make_receipt(changed_paths=[], removed_paths=["obsolete.html"], expected_routes=[])
        fetcher = lambda u: drv.FetchResponse(b"still alive", u)
        report = drv.validate_deployment(receipt, self.site, fetcher, previous_deploy_id="dep-001")
        self.assertEqual(report.exit_code, 1)
        self.assertEqual(report.content_mismatch.get("obsolete.html"), "deleted route still served")
        self.assertEqual(report.rollback_decision["action"], "TRIGGER_ROLLBACK")

    def test_07_deleted_route_absent_404(self) -> None:
        receipt = make_receipt(changed_paths=[], removed_paths=["obsolete.html"], expected_routes=[])
        report = drv.validate_deployment(receipt, self.site, self.good_fetcher)
        self.assertEqual(report.exit_code, 0)
        self.assertEqual(report.status, "PASS")

    def test_08_network_failure(self) -> None:
        def boom(_: str) -> drv.FetchResponse:
            raise OSError("connection reset")

        report = drv.validate_deployment(make_receipt(), self.site, boom, previous_deploy_id="dep-001")
        self.assertEqual(report.exit_code, 1)
        self.assertEqual(report.could_not_read.get("sub/ordinary.html"), "OSError")
        self.assertEqual(report.rollback_decision["action"], "HOLD_DO_NOT_CLOSE")

    def test_09_path_escape_rejected(self) -> None:
        with self.assertRaises(ValueError):
            drv.path_safe("../private")
        with self.assertRaises(ValueError):
            drv.path_safe("/etc/passwd")

    def test_10_diff_manifest_exact_git_commits(self) -> None:
        def git(*args: str) -> str:
            return subprocess.check_output(["git", "-C", str(self.root), *args]).decode("utf-8").strip()

        git("init", "-q")
        git("config", "user.email", "test@example.invalid")
        git("config", "user.name", "Fixture")
        git("add", ".")
        git("commit", "-qm", "base")
        base = git("rev-parse", "HEAD")

        (self.site / "sub" / "ordinary.html").write_text("updated", encoding="utf-8")
        (self.site / "sub" / "demo.html").unlink()
        git("add", "-A")
        git("commit", "-qm", "change")
        head = git("rev-parse", "HEAD")

        changed, removed = drv.diff_manifest(self.root, "tioga", base, head)
        self.assertEqual(changed, ["sub/ordinary.html"])
        self.assertEqual(removed, ["sub/demo.html"])

    # --- Additional receipt schema, identity, isolation, fence & rollback tests ---

    def test_11_missing_identity_field_rejected(self) -> None:
        receipt = make_receipt()
        del receipt["deploy_id"]
        report = drv.validate_deployment(receipt, self.site, self.good_fetcher)
        self.assertEqual(report.exit_code, 1)
        self.assertTrue(any("deploy_id" in e for e in report.errors))

    def test_12_short_commit_sha_rejected(self) -> None:
        receipt = make_receipt(commit_sha="1234abcd")
        report = drv.validate_deployment(receipt, self.site, self.good_fetcher)
        self.assertEqual(report.exit_code, 1)
        self.assertTrue(any("40-character" in e for e in report.errors))

    def test_13_county_host_mismatch_blocks(self) -> None:
        receipt = make_receipt(county="tioga", live_base_url="https://resourcehubs.org")
        report = drv.validate_deployment(receipt, self.site, self.good_fetcher, previous_deploy_id="dep-001")
        self.assertEqual(report.exit_code, 1)
        self.assertIn("COUNTY_ISOLATION_VIOLATION", report.rollback_decision["reason_codes"])
        self.assertEqual(report.rollback_decision["action"], "TRIGGER_ROLLBACK")

    def test_14_cross_county_card_id_blocked(self) -> None:
        receipt = make_receipt(county="tioga", changed_ids=["JE-1543"])
        report = drv.validate_deployment(receipt, self.site, self.good_fetcher)
        self.assertEqual(report.exit_code, 1)
        self.assertTrue(report.county_violations)

    def test_15_fenced_id_refused(self) -> None:
        receipt = make_receipt(county="broome", changed_ids=["P-070"], changed_paths=[])
        report = drv.validate_deployment(receipt, self.site, self.good_fetcher, previous_deploy_id="dep-001")
        self.assertEqual(report.exit_code, 1)
        self.assertEqual(report.fenced_hits, ["P-070"])
        self.assertIn("FENCED_ID_EXPOSED", report.rollback_decision["reason_codes"])

    def test_16_cross_host_redirect_blocked(self) -> None:
        def redirect_fetcher(url: str) -> drv.FetchResponse:
            return drv.FetchResponse(b"new ordinary", "https://evil.example/sub/ordinary")

        report = drv.validate_deployment(make_receipt(), self.site, redirect_fetcher, previous_deploy_id="dep-001")
        self.assertEqual(report.exit_code, 1)
        self.assertIn("COUNTY_ISOLATION_VIOLATION", report.rollback_decision["reason_codes"])

    def test_17_expected_json_fields_and_sha256(self) -> None:
        raw = (self.site / "data" / "tioga" / "status.json").read_bytes()
        digest = hashlib.sha256(raw).hexdigest()
        receipt = make_receipt(
            changed_paths=["data/tioga/status.json"],
            expected_routes=[
                {
                    "path": "data/tioga/status.json",
                    "sha256": digest,
                    "expected_fields": {"county": "tioga", "count": 42},
                }
            ],
        )
        report = drv.validate_deployment(receipt, self.site, self.good_fetcher)
        self.assertEqual(report.exit_code, 0)

    def test_18_expected_json_field_mismatch_fails(self) -> None:
        receipt = make_receipt(
            changed_paths=["data/tioga/status.json"],
            expected_routes=[
                {
                    "path": "data/tioga/status.json",
                    "expected_fields": {"county": "tioga", "count": 99},
                }
            ],
        )
        report = drv.validate_deployment(receipt, self.site, self.good_fetcher)
        self.assertEqual(report.exit_code, 1)
        self.assertIn("data/tioga/status.json", report.content_mismatch)

    def test_19_cross_county_path_prefix_blocked(self) -> None:
        receipt = make_receipt(county="tioga", changed_paths=["sites/broome/sub/ordinary.html"], expected_routes=[])
        report = drv.validate_deployment(receipt, self.site, self.good_fetcher)
        self.assertEqual(report.exit_code, 1)
        self.assertTrue(report.county_violations)


if __name__ == "__main__":
    unittest.main(verbosity=2)
