# SQ-D1: Sarge's own deploy route, Option A (GitHub Actions + wrangler) - kit, not live (Sarge, Dec 14 2026)
Dan approved Option A in principle (Dec 14 ~2:18 AM). Token/secret setup is Dan's approval step, handled in Engineering. Nothing pushed, no secret created, nothing deployed.

## Why this route
wrangler pages deploy compiles and uploads functions/, so the deployment records uses_functions: true. Dashboard zips drop Functions - never used.
Sarge's own connections can't do it: Claude's Cloudflare connector lacks Pages Write (page.write); the Composio Cloudflare connection fails auth on every call;
Sarge's workspace network blocks api.cloudflare.com. GitHub is reachable, so GitHub Actions is the route.

## Kit
- .github/workflows/deploy-county.yml - manual run (county, release name, typed confirm "DEPLOY <county>").
  check: refuses if site/<county>/functions/api or index.html is missing; node --check every function; protected files present; parity check if all 3 trees present.
  deploy: cloudflare/wrangler-action@v3 -> pages deploy site/<county> --project-name=<county>-resources-hub --branch=main.
  verify: tools/verify_deploy.sh <county>.
- tools/verify_deploy.sh - acceptance: Cloudflare API latest deployment uses_functions true + success; GET /api/ask answers {"on":...} (only Functions can);
  POST /api/ask with an empty question returns {"ids":[],...} (functional, no AI call); homepage <title> is the county's; listings count matches the tree; Quick Exit present.
  Run today against production (deployment-record step skipped, needs the token): Broome, Tioga, Jefferson all PASSED.
- tools/parity_check.py + parity_allow.json (from r47).

## Engineering / Dan steps to make it live
1. Repo: a private repo for deploy trees (e.g. resource-hubs-deploy), or a branch of an existing one. Creating it is Dan's call.
2. Secrets (Dan): CLOUDFLARE_API_TOKEN = custom token, Account > Cloudflare Pages > Edit, this account only; CLOUDFLARE_ACCOUNT_ID = 345ab8b20029b18933e86302ef1c8dde.
   Optional: a GitHub "production" environment with Dan as required reviewer, so every deploy waits for his click.
3. Desk: commit the CURRENT Tioga tree (exactly what deploy_county.py ships, with functions/) at site/tioga/. The nightly Drive backups are stale
   (same size since Dec 11; today's Tioga backup lacks assets/crisis-seat.js) - do not use them; fix the backup job.
4. Proof on Tioga: Sarge runs deploy-county with a no-change release (same tree as live) -> verify job must pass. Then Broome and Jefferson.
Rollback: redeploy the previous tree commit with the same workflow (or Cloudflare dashboard rollback to the previous deployment - never a zip upload).
