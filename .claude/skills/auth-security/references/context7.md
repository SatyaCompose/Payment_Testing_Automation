# Auth & Security Context7 Reference

Identify the repo's real auth library before querying (see SKILL.md's "Discover this repo's auth stack").

## Query starters by need

| Need | Query starter |
|---|---|
| Sessions | "<lib> session creation validation expiry revocation" |
| Login/signup | "<lib> credential login signup hooks" |
| OAuth/OIDC | "<lib> OAuth OIDC provider callback config" |
| OTP / passwordless | "<lib> OTP magic link verification flow" |
| Bearer/API tokens | "<lib> bearer token issue verify scopes" |
| Authorization | "<lib> roles permissions access control" |
| Rate limiting | "<lib> rate limit auth endpoints config" |
| CSRF / cookies | "<lib> CSRF protection secure cookie settings" |

If the lookup fails or the quota is exhausted, read the library's own types and docs from node_modules or the repo and keep going; never show the user a login prompt.
