# Client workspace isolation and access control: proposed architecture
Status: **PROPOSAL.** Nothing here is built into any site or Worker. Dan decides; the desk and Otis build. Written without the Worker source (D-4) or the D1 schema (D-5), so those parts are stated as assumptions to check, not facts.

## 1. What has to be true
1. One client can never read, change, export or delete another client's data, even through a bug.
2. The public hub data (resources, listings, search) stays public and separate from any client data.
3. Every person and every crew AI gets the least access that does the job, and every access leaves a record.
4. A mistake is detectable by an automated test, not by luck.

## 2. Vocabulary
- **Public hub**: the county sites and master catalog data. Read-only to the public. Not client data.
- **Client workspace (tenant)**: everything one client owns (their lists, notes, uploads, exports). Identified by a slug such as `acme-co` (3 to 41 chars, lowercase letters, digits, hyphens).
- **Session**: who is asking (`actor`), for which tenant, with which role. Produced by authentication, never by the request body.

## 3. Layers (defense in depth; each assumes the one above could fail)
| Layer | Rule | How to check it |
|---|---|---|
| Identity | Every request carries a signed credential issued by a service Dan controls (for example Cloudflare Access). The tenant and role come from the verified credential's claims. | Unsigned or tampered request returns 401, never data. |
| Tenant resolution | The Worker derives the tenant from the credential only. A tenant id in a URL, header or JSON body is ignored or compared to the credential and rejected on mismatch. | Test: request for tenant B with tenant A's credential returns 403. |
| Storage handle | Code opens a handle from a verified session; the handle can only see `<tenant>/...` keys. No function takes a tenant id per call. Reference: `security/tenant_guard.mjs` (tested). | Cross-tenant read, list, export and key-escape attempts all fail (5 tests). |
| Data store | Prefer one D1 database (or one table set) per client. If a shared table is unavoidable, every row has a NOT NULL `tenant_id`, every query goes through the handle above, and there is no raw SQL path from request code. | Static check: no query string builds a tenant id from input. |
| Secrets | Per-tenant secrets live in the platform secret store, never in the repo, never in D1 rows. `security/scan.mjs` runs before every commit. | Scanner clean. |
| Logs | Audit log records tenant, actor, role, action and key; never values, never message text, never contact details. | Test that logs contain no value (exists). |
| Public/private split | Public search code has no import path to client storage. Client features live in a different Worker route and bundle. | Fence-style pattern test across the tree. |

## 4. Roles
| Role | Can |
|---|---|
| owner (the client's admin, and Dan for support only with a logged reason) | read, write, export, delete, admin |
| editor | read, write |
| viewer | read |
| agent_readonly (a crew AI on a task) | read, for one tenant, for one task, with an expiry |
No role spans tenants. Dan's support access to a tenant is a normal owner session for that tenant, time limited and audited, not a global key.

## 5. Crew AIs (the other lanes)
- A crew worker gets a **task-scoped, expiring credential for one tenant**, read-only unless the task is explicitly a write. No standing credentials in prompts, notes or Drive.
- Output goes to review files; nothing writes client data directly (same rule as masters today).
- A worker that finds data from another tenant stops and escalates; it never copies it.

## 6. Lifecycle
Onboarding creates the tenant, its store and an owner. Offboarding exports the tenant data to the client, then deletes it and writes a deletion record (who, when, what category, no content). Backups are per tenant or encrypted per tenant, with a stated retention period Dan sets.

## 7. Testing (this is where reliability comes from)
1. Isolation tests, run on every change: cross-tenant read, list, export, delete, key-escape, missing and malformed credential. Written first, and they must fail against a deliberately broken handle (mutation check).
2. Contract tests for roles (table in section 4 is the test list).
3. Scanner on staged files (`node security/scan.mjs --staged`).
4. A fixed set of fake tenants and fake clients in fixtures; never real client data in tests.
5. Report passes, todo and skipped separately, as everywhere else.

## 8. Build order (each step useful alone, none touches production)
1. Adopt `tenant_guard` as the only storage path in any new client feature (done as a reference).
2. Decide the identity provider and the credential claims (Dan).
3. Review the Worker source and D1 schema (needs D-4, D-5) against section 3; list gaps.
4. Add the isolation test suite to the Worker repo; run it in CI.
5. Only then create the first real client workspace.

## 9. Not proven
This design is untested beyond the in-memory reference. Real enforcement depends on the platform's identity product, which I have not configured or seen. Legal terms for client data (contracts, retention, breach notice) are outside this document and need a lawyer.
