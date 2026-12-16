# Backend Patterns Gotchas

Failure-mode categories to check before shipping backend changes. Verify each against the repo's actual code, not against a generic example.

## Missing auth on a route

Check whether every route that should be protected actually runs the auth/authorization guard. A new endpoint copied from a public one, or one registered outside the guarded group, can ship wide open.

## Validation after a side effect

Check whether input is fully validated before anything is written, sent, charged, or called externally. A write or external call that runs ahead of validation can persist or trigger garbage.

## Middleware order bypass

Check whether the handler trusts a value (session, parsed body, derived context) that an earlier middleware was supposed to produce. If ordering is wrong or the route skips a layer, that value may be absent or unverified.

## Unhandled rejections and background work

Check whether async work (especially fire-and-forget or background tasks) has its errors handled. A swallowed or unhandled rejection can fail silently or crash the process depending on the runtime.

## Leaking internal errors

Check whether error responses expose stack traces, internal messages, or implementation details to the client. Internal errors should be logged server-side and returned as a generic, safe shape.

## Non-idempotent handlers

Check whether retried or duplicated requests (webhooks, callbacks, queue redelivery, client retries) can double-apply an effect. Without a dedupe key, upsert, or state check, retries cause duplicates.

## Runtime and environment assumptions

Check whether the code assumes a value that may be absent in some environments (a request header, an env binding, a client IP). Guard for the missing case instead of assuming it is always present.

## Failure Modes To Check

- A side effect happens before its guard.
- A generic library example conflicts with the repo's actual runtime or deployment constraints.
- A new abstraction duplicates an existing helper, client, schema, or route.
- The change claims a behavior that no edited code actually performs.
