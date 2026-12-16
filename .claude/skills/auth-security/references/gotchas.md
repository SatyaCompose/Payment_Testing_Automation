# Auth & Security Gotchas

Failure-mode categories to check before changing any auth or session flow. Verify each against the repo's actual code.

## Authentication without authorization

Check whether a protected path confirms identity but never checks that the caller may perform this action on this resource. Logged in is not the same as allowed.

## IDOR / missing ownership checks

Check whether a handler reads or mutates a resource by client-supplied id without scoping it to the caller's user or tenant. Confirm ownership is enforced in the query, not just the UI. On Postgres or Supabase, also check whether row-level security policies exist and actually match the intended scoping: a WHERE clause in application code is not enough if another path (an admin client, a direct SQL console, a different service) can bypass it.

## Trusting client-supplied identity

Check whether role, plan, tenant, or user id is taken from the request body, headers, or a token claim without server-side re-validation against the source of truth.

## Secrets in logs or responses

Check whether tokens, credentials, password material, or PII can leak into logs, error messages, analytics, or API responses. Also check for a `.env` file committed to the repo, a server secret exposed to the browser through a `NEXT_PUBLIC_` or `VITE_` prefixed variable, and a credential pasted into chat while debugging.

## Missing or bypassable rate limit

Check whether login, signup, OTP, token exchange, and recovery endpoints are throttled, and whether the limit can be bypassed by varying a header or input.

## Weak failure stance

Check whether a guard fails open: network errors, timeouts, or unreachable services that return success or a cached "valid" result instead of denying access.

## Session fixation and lifecycle gaps

Check whether sessions/tokens rotate on privilege change, expire sensibly, and can be revoked; check that logout and password change actually invalidate existing sessions.

## Side effects before guards

Check whether state changes, emails, or charges happen before authentication, authorization, and validation complete.
