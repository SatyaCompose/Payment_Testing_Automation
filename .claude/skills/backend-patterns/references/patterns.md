# Backend Patterns

Generic, durable backend patterns. Use Context7 for the underlying libraries, then apply these against the repo's existing code.

## Validate at the trust boundary

Parse and validate every external input (body, params, query, headers) at the edge of the handler, before any business logic. Reject invalid input with a clear error instead of letting it flow inward. Match the repo's existing validation convention.

## Consistent error shape

Return one predictable error shape across all routes (status code plus a stable body structure). Do not invent a new error format per handler; centralize it. Match the repo's existing convention.

## Middleware ordering is contract

Order matters: authentication, then authorization, then validation, then the handler. Each layer may assume the prior layers ran. Do not place a side effect or trust a value before the middleware that produces or guards it. Match the repo's existing convention.

## Thin handlers, shared business logic

Keep handlers thin: parse input, call shared logic, shape the response. Put reusable business logic in functions or services so multiple routes (and tests) can call it. Do not duplicate logic across endpoints. Match the repo's existing convention.

## Guards before side effects

Run auth, validation, and authorization before any write, send, payment, publish, or external call. If a check is inconclusive, fail closed for anything sensitive. Match the repo's existing convention.

## Idempotency for retried operations

Operations that can be retried (webhooks, payment callbacks, queue consumers, client retries) must be safe to run twice: dedupe on a key, upsert instead of blind insert, or check current state first. Match the repo's existing convention.

## Reuse existing primitives

Reuse the repo's existing clients, context objects, validators, and helpers instead of creating parallel ones. Match the repo's existing convention.

## Review Checklist

- [ ] I used Context7 for generic library/API uncertainty.
- [ ] I discovered and inspected the relevant repo files before choosing a structure.
- [ ] I reused existing helpers, clients, schemas, and runtime context where present.
- [ ] I did not create a parallel endpoint, transport, client, or state store for data already available.
