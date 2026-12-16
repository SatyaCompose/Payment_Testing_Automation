# Payments & Webhooks Patterns

Generic best practices for billing and webhook work. Use Context7 for the provider SDK, then apply these. Discover the repo's actual files and provider before coding; do not assume a stack.

## Verify, then process

Verify the webhook signature against the configured secret before doing anything with the payload. Read the raw request body exactly as the verifier expects (some frameworks mutate or re-serialize it). Match the repo's existing convention.

## Idempotent event handling

Dedupe by the provider's event id (or a derived business key). Record processed event ids and skip duplicates so retries and at-least-once delivery cannot double-grant or double-charge. Make the side effect and the dedup record commit atomically. Match the repo's existing convention.

## Provider as source of truth

When state is ambiguous, fetch current state from the provider and reconcile local records to it rather than trusting one event in isolation. Sync, then read from local storage on hot paths. Match the repo's existing convention.

## Server-side entitlement checks

Gate features on entitlement/subscription state read server-side, never on a client-supplied flag or success redirect. Use a single shared client/helper for provider calls and a single read path for entitlement state. Match the repo's existing convention.

## Safe retries and side-effect order

Run all guards and validation before any irreversible side effect. Make external calls and writes retry-safe (idempotency keys, upserts on a stable conflict target) so a replayed handler converges to the same state. Match the repo's existing convention.

## Review Checklist

- [ ] I used Context7 for generic provider/SDK uncertainty.
- [ ] I discovered the actual provider, checkout, webhook, and entitlement files before choosing a structure.
- [ ] I reused existing clients, helpers, schemas, and bindings instead of creating parallel ones.
- [ ] Webhook handling verifies signature, is idempotent, and reconciles with the provider.
