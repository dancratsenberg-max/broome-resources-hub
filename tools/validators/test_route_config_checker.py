#!/usr/bin/env python3
"""Offline unit tests for route_config_checker.py (Lane C — Gus)."""
from __future__ import annotations

import json
from pathlib import Path
import tempfile
import unittest

import route_config_checker as rcc

VALID_HEADERS = """\
/*
  Strict-Transport-Security: max-age=31536000; includeSubDomains
  X-Content-Type-Options: nosniff
  X-Frame-Options: DENY
  Referrer-Policy: strict-origin-when-cross-origin
  Content-Security-Policy: default-src 'self'; frame-ancestors 'none'
"""

VALID_REDIRECTS = """\
# Legacy paths
/old-food /resources/food/ 301
/help /about 302
"""


class TestRedirectsChecker(unittest.TestCase):
    def test_valid_redirects_pass(self) -> None:
        issues, count = rcc.check_redirects_text(VALID_REDIRECTS, "broome")
        self.assertEqual(count, 2)
        self.assertEqual(issues, [])

    def test_self_redirect_loop_fails(self) -> None:
        issues, _ = rcc.check_redirects_text("/loop /loop 301\n", "broome")
        codes = {i.code for i in issues}
        self.assertIn("REDIRECT_SELF_LOOP", codes)

    def test_multihop_redirect_loop_fails(self) -> None:
        text = "/a /b 301\n/b /c 301\n/c /a 301\n"
        issues, _ = rcc.check_redirects_text(text, "broome")
        codes = {i.code for i in issues}
        self.assertIn("REDIRECT_LOOP", codes)

    def test_long_redirect_chain_warns(self) -> None:
        text = "/a /b 301\n/b /c 301\n/c /d 301\n"
        issues, _ = rcc.check_redirects_text(text, "broome", max_chain_hops=2)
        self.assertTrue(any(i.code == "REDIRECT_CHAIN_TOO_LONG" and i.severity == "WARN" for i in issues))

    def test_cross_county_host_redirect_fails(self) -> None:
        text = "/food https://tioga.resourcehubs.org/food 301\n"
        issues, _ = rcc.check_redirects_text(text, "broome")
        codes = {i.code for i in issues}
        self.assertIn("COUNTY_ISOLATION_REDIRECT_HOST", codes)

    def test_cross_county_host_allowlisted_passes(self) -> None:
        text = "/tioga-link https://tioga.resourcehubs.org/ 301\n"
        issues, _ = rcc.check_redirects_text(
            text, "broome", allow_cross_county_hosts=("tioga.resourcehubs.org",)
        )
        self.assertEqual(issues, [])

    def test_cross_county_path_prefix_fails(self) -> None:
        text = "/tioga/food /resources/food 301\n/old /jefferson/about 301\n"
        issues, _ = rcc.check_redirects_text(text, "broome")
        codes = {i.code for i in issues}
        self.assertIn("COUNTY_ISOLATION_REDIRECT_SOURCE", codes)
        self.assertIn("COUNTY_ISOLATION_REDIRECT_TARGET", codes)

    def test_forced_catchall_and_shadowed_route_fail(self) -> None:
        text = "/* /index.html 200!\n/api/health /api/v2/health 301\n"
        issues, _ = rcc.check_redirects_text(text, "broome")
        codes = {i.code for i in issues}
        self.assertIn("CATCHALL_OVERRIDES_ROUTES", codes)
        self.assertIn("SHADOWED_BY_CATCHALL", codes)

    def test_malformed_line_and_bad_status_fail(self) -> None:
        text = "/only-one\n/a /b 999\n"
        issues, _ = rcc.check_redirects_text(text, "broome")
        codes = {i.code for i in issues}
        self.assertIn("MALFORMED_REDIRECT", codes)
        self.assertIn("INVALID_REDIRECT_STATUS", codes)


class TestHeadersChecker(unittest.TestCase):
    def test_valid_headers_pass(self) -> None:
        issues, count = rcc.check_headers_text(VALID_HEADERS, "broome")
        self.assertEqual(count, 1)
        self.assertEqual(issues, [])

    def test_missing_security_headers_fail(self) -> None:
        text = "/*\n  X-Content-Type-Options: nosniff\n"
        issues, _ = rcc.check_headers_text(text, "broome")
        missing = [i.message for i in issues if i.code == "MISSING_SECURITY_HEADER"]
        self.assertGreaterEqual(len(missing), 4)

    def test_missing_global_block_fails(self) -> None:
        text = "/about\n  X-Content-Type-Options: nosniff\n"
        issues, _ = rcc.check_headers_text(text, "broome")
        codes = {i.code for i in issues}
        self.assertIn("MISSING_GLOBAL_HEADER_BLOCK", codes)

    def test_weak_header_values_fail(self) -> None:
        text = """\
/*
  Strict-Transport-Security: preload
  X-Content-Type-Options: sniff
  X-Frame-Options: ALLOWALL
  Referrer-Policy: no-referrer
  Content-Security-Policy: default-src 'self'
"""
        issues, _ = rcc.check_headers_text(text, "broome")
        weak = [i for i in issues if i.code == "WEAK_SECURITY_HEADER"]
        self.assertEqual(len(weak), 3)

    def test_cross_county_header_leak_fails(self) -> None:
        text = VALID_HEADERS + "\n/tioga/*\n  Location: https://jefferson.resourcehubs.org/\n"
        issues, _ = rcc.check_headers_text(text, "broome")
        codes = {i.code for i in issues}
        self.assertIn("COUNTY_ISOLATION_HEADER_PATH", codes)
        self.assertIn("COUNTY_ISOLATION_HEADER_VALUE", codes)

    def test_permissive_cors_warns(self) -> None:
        text = VALID_HEADERS + "  Access-Control-Allow-Origin: *\n"
        issues, _ = rcc.check_headers_text(text, "broome")
        self.assertTrue(any(i.code == "PERMISSIVE_CORS_WILDCARD" and i.severity == "WARN" for i in issues))


class TestFunctionsAndManifestChecker(unittest.TestCase):
    def test_clean_county_function_passes(self) -> None:
        issues, count = rcc.check_functions_manifest(
            "broome",
            changed_paths=["sites/broome/functions/api/status.js"],
            routes_json={"version": 1, "include": ["/api/*"], "exclude": []},
        )
        self.assertEqual(count, 1)
        self.assertEqual(issues, [])

    def test_catchall_function_override_fails(self) -> None:
        issues, _ = rcc.check_functions_manifest(
            "broome",
            changed_paths=["functions/[[path]].js", "functions/_middleware.ts"],
        )
        overrides = [i for i in issues if i.code == "CATCHALL_FUNCTION_OVERRIDE"]
        self.assertEqual(len(overrides), 2)

    def test_cross_county_function_manifest_fails(self) -> None:
        issues, _ = rcc.check_functions_manifest(
            "broome",
            changed_paths=["sites/tioga/functions/api/search.js"],
        )
        codes = {i.code for i in issues}
        self.assertIn("COUNTY_ISOLATION_MANIFEST_PATH", codes)
        self.assertIn("COUNTY_ISOLATION_FUNCTION_PATH", codes)

    def test_routes_json_catchall_without_exclude_fails(self) -> None:
        issues, _ = rcc.check_functions_manifest(
            "broome",
            changed_paths=[],
            routes_json={"version": 1, "include": ["/*"], "exclude": []},
        )
        codes = {i.code for i in issues}
        self.assertIn("ROUTES_JSON_CATCHALL", codes)

    def test_removed_function_warns_and_unsafe_path_fails(self) -> None:
        issues, _ = rcc.check_functions_manifest(
            "broome",
            changed_paths=["../escape.js"],
            removed_paths=["functions/old.js"],
        )
        codes = {i.code for i in issues}
        self.assertIn("UNSAFE_MANIFEST_PATH", codes)
        self.assertIn("FUNCTION_REMOVED_NEEDS_REVIEW", codes)


class TestRunnerAndCLI(unittest.TestCase):
    def test_run_config_checks_no_inputs_returns_not_verified(self) -> None:
        report = rcc.run_config_checks("broome")
        self.assertEqual(report.status, "NOT_VERIFIED")
        self.assertEqual(report.exit_code, 2)

    def test_cli_pass_and_fail(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            p = Path(tmp)
            red = p / "_redirects"
            hdr = p / "_headers"
            man = p / "manifest.json"
            red.write_text(VALID_REDIRECTS, encoding="utf-8")
            hdr.write_text(VALID_HEADERS, encoding="utf-8")
            man.write_text(
                json.dumps({"changed_paths": ["functions/api/ping.js"], "removed_paths": []}),
                encoding="utf-8",
            )
            exit_ok = rcc.main(
                ["--county", "broome", "--redirects", str(red), "--headers", str(hdr), "--manifest", str(man)]
            )
            self.assertEqual(exit_ok, 0)

            red.write_text("/* /index.html 200!\n/resources/food /food 301\n", encoding="utf-8")
            exit_fail = rcc.main(["--county", "broome", "--redirects", str(red)])
            self.assertEqual(exit_fail, 1)


if __name__ == "__main__":
    unittest.main(verbosity=2)
