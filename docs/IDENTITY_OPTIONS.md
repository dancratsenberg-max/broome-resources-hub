# Client identity: what we already have, compared (no purchase, no account change)
Part of the security package. Advice only. I did not sign in to, configure or inspect Google, GitHub or Cloudflare account settings; facts about those products are from Cloudflare's published pages and docs (checked Dec 9 2026) and may change.

## Recommendation
**Use Cloudflare Access in front of the client workspace Worker, with Google sign-in (and one-time email PIN for clients who have no Google account) as the identity sources.** Do not buy or add another identity provider now. Reasons: the Worker and D1 already live on Cloudflare, Access is the layer that issues the signed token the tenant guard needs, and its free plan covers up to 50 users per Cloudflare's published plan page. GitHub login is for developers and crew only, not clients.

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
1. Identity: Google sign-in and email one-time PIN as Access login methods (both are standard Access options; GitHub login exists for crew).
2. Token: Worker verifies the signed Access token (signature, audience, expiry). Verification can use the platform's Web Crypto: a dependency-free implementation is possible, but Cloudflare's own example uses an npm package (`jose`); using it would be a new dependency, so Dan or the desk must rule on that. I recommend writing a small, tested Web Crypto verifier instead.
3. Authorization: our own table maps verified email to `{tenant, role}`. It lives in the tenant admin store, not in Google or GitHub. Offboarding = remove the row.
4. Crew AIs: never share a human login; they get task-scoped service credentials (Access service tokens are a separate Cloudflare feature; whether the free plan covers them is **not confirmed**: a community answer says automated-service auth needs a paid plan). Until confirmed, crew work stays on review files and never touches client data.

## Questions only Dan or the desk can answer
- Is a Google Workspace domain in use, or only gmail.com accounts?
- Is Cloudflare Zero Trust already enabled on the account, and does enabling it ask for a payment method? (I did not look; I will not enable it.)
- May the project use `jose` (a dependency), or should we build the verifier ourselves? (Default: build it, tested.)
- Do clients without Google accounts get the email PIN?

## Not proven
Nothing was set up or tested against Cloudflare. Plan limits and feature coverage come from published pages and can differ for this account.
