# Client identity: what we already have, compared (no purchase, no account change)
Part of the security package. Advice only. I did not sign in to, configure or inspect Google, GitHub or Cloudflare account settings; facts about those products are from Cloudflare's published pages and docs (checked Dec 9 2026) and may change.

## Status: leading candidate, NOT decided (Johnny, Dec 9 18:44)
**Cloudflare Access is the leading candidate** to sit in front of the client workspace Worker, with Google sign-in (and an email one-time PIN for clients without a Google account) as login methods. No provider is chosen, nothing is configured, nothing is bought. The Worker and D1 already live on Cloudflare, and Cloudflare's published plan page advertises a free plan for up to 50 users. GitHub login is for developers and crew only. The decision belongs to Dan; the open questions are at the end.

## Comparison
| | Google (Dan's account) | GitHub | Cloudflare Access |
|---|---|---|---|
| What it is | Identity source (OAuth/OIDC sign-in) | Identity source (OAuth), developer-oriented | Gatekeeper in front of the Worker; verifies identity, applies policy, issues a signed token |
| Fit for clients | Good: most people have a Google account. Consumer Gmail works as a sign-in source; Dan's Drive owner is a gmail.com address, so I cannot tell whether a Google Workspace domain exists. | Poor: clients should not need a GitHub account | Good: policies per client (allow these emails or this domain) |
| Gives us tenant and role claims? | No: it proves who a person is, nothing more | No | Access policy decides who gets in; **tenant and role must still come from our own mapping** (email -> tenant, role), kept server-side |
| Cost today | Existing | Existing | Free plan advertised for up to 50 users (Cloudflare plan page, checked Dec 9). Paid tiers exist; do not adopt them without Dan. |
| Already in use | Drive, Gmail connected to the crew | Repo | The watcher Worker and D1 run here |
| Main risk | Someone with a different Google account using the same email alias patterns; need to match on verified email only | Account takeover affects the repo too | Misconfigured policy is public by accident; Worker must **also validate the token** (Cloudflare says the Worker still needs to validate the Cf-Access-Jwt-Assertion header itself) |

## What this means for the design
1. **Identity:** Google sign-in and email one-time PIN as Access login methods; GitHub login for crew.
2. **Token check in the Worker:** the Worker must verify the signed Access token itself, per Cloudflare's own docs. Johnny's direction: **favor an established, maintained library over custom security code.** Comparison below.
3. **Authorization:** our own table maps a verified email to `{tenant, role}` (see `docs/CLIENT_ISOLATION_ARCHITECTURE.md`). It is not stored in Google, GitHub or Cloudflare. Offboarding = remove the row.
4. **Crew AIs:** never a shared human login. Whether Access service tokens are covered by the free plan is **unknown** (a Cloudflare community answer says automated-service authentication needs a paid plan). Until confirmed, crew work stays on review files and never touches client data.

## Token verification: library options (no purchase; all open source)
| Option | Dependencies it adds | Maintenance | Runs on Workers | Cost | Security notes |
|---|---|---|---|---|---|
| **A. `jose` (npm, by one named maintainer, widely used)** | 1 package, which itself declares 0 dependencies | Active (v6 line current in the registry docs I read); has a security policy and published supported-version table | Yes: documented support for Cloudflare Workers via Web Crypto | Free | It is what Cloudflare's own Access example uses (`jwtVerify` + `createRemoteJWKSet`). Verifies signature, expiry, issuer and audience when you pass them. |
| **B. Cloudflare's Pages Access plugin** | 1 package, maintained by Cloudflare | Cloudflare-maintained | Pages Functions only (not a standalone Worker) | Free | Fits only if the client workspace is built as Pages Functions rather than a Worker. |
| **C. Small niche packages for Access JWTs** (several exist; one I saw shows about 27 weekly downloads) | 1 each | Single hobbyist maintainers, low adoption | Varies | Free | **Not recommended**: weaker review and bus factor than A or B. |
| **D. Write our own Web Crypto verifier** | 0 | Us | Yes | Our time | Johnny's direction is against it: security-critical code that nobody else reviews. Keep only as a fallback if no dependency is ever allowed, and then only with a mutation-tested suite. |
**Leading choice for the check: A (`jose`) if the Worker stands alone; B if it is Pages Functions.** Both are the vendor-documented path, so we inherit their review.

## Security requirements for any option (checklist, regardless of library)
Verify the RS256 signature against the team's published keys; require `aud` equal to the Access application's audience tag, `iss` equal to our team domain, and an unexpired `exp`; pin allowed algorithms (never accept `none` or an unexpected one); read the token from the `Cf-Access-Jwt-Assertion` header (Cloudflare advises the header over the cookie); cache the key set with a short lifetime and refetch on an unknown key id; **fail closed** (any error means 403, never a default tenant); never trust a tenant id from the request body; log the verified subject, never the token; no secrets in the repo.

## Dependency governance (the rule conflict, stated)
Repo policy since Dec 6 is **zero new dependencies** (CLAUDE.md fence 3, which was not found in my latest session start; I am treating it as still in force, the stricter reading). A `jose` or plugin install is a new dependency, **in the Worker's own repo and bundle, not the hub site repo.** It needs an explicit waiver from Dan or the desk before anyone installs it. If granted, conditions I recommend: pin an exact version with a lockfile, review the changelog on each upgrade, turn on GitHub's dependency alerts, run `npm audit` in the CI job once the Worker has one, and no other dependencies pulled in alongside. If not granted: option D with the isolation tests, accepting the review risk.

## Questions only Dan or the desk can answer
- Is a Google Workspace domain in use, or only gmail.com accounts?
- Is Cloudflare Zero Trust already enabled on the account, and does enabling it ask for a payment method? (I did not look; I will not enable it.)
- May the Worker repo take **one** dependency (`jose`, or Cloudflare's Pages plugin) under the conditions above? (Default if unanswered: no install; nothing is built that needs it.)
- Do clients without Google accounts get the email PIN?

## Unknown account settings (documented as unknown, not guessed)
Google Workspace domain or only gmail.com; whether Cloudflare Zero Trust is enabled and whether enabling asks for a payment method; plan tier and service-token coverage; the Worker's route and whether it is on workers.dev or a custom domain; any existing Access applications; GitHub plan and organisation settings.

## Not proven
Nothing was set up or tested against Cloudflare. Plan limits and feature coverage come from published pages and can differ for this account.
