# Payments & Webhooks Gotchas

Failure-mode categories to check before changing any billing or webhook flow. These are generic; confirm each against the repo's actual provider and files.

## Unverified webhook signatures

Check whether the handler verifies the signature before parsing, and what it does when the secret is unset. A common bug: verification silently skipped in dev, then shipped fail-open to production. Decide fail-open vs fail-closed explicitly.

## Non-idempotent handlers

Check whether duplicate or retried events can apply a side effect twice (double-grant, double-charge, double-email). Confirm dedup by event id and that the dedup record and side effect commit together.

## Trusting the client success redirect

Check whether entitlements are granted from a client-side success/return URL alone. The redirect can be spoofed, replayed, or fire before the webhook; require server-side confirmation.

## Race between checkout and webhook

Check ordering assumptions: the user may return before the webhook arrives, or events may arrive out of order. Confirm the code tolerates missing or late state and reconciles rather than assuming sequence.

## Missing reconciliation

Check whether local state can drift from the provider (a dropped or unprocessed event) and whether any sync/backfill path corrects it. A single event should not be the only source of truth.

## Currency and amount rounding

Check money handling: integer minor units vs floats, currency mismatches, proration, and rounding. Confirm amounts compared or stored use the provider's canonical representation, not a lossy conversion.

## Refunds and cancellations that do not revoke access

Check whether a refund, chargeback, or subscription cancellation event actually removes the entitlement it once granted, not just stops future renewal. Many integrations wire the grant path (purchase unlocks access) carefully and never wire the revoke path, so a refunded customer keeps access indefinitely.

## General Failure Modes

- Side effects happen before guards or validation.
- Generic SDK examples conflict with the repo's runtime, env, or deployment constraints.
- New abstractions duplicate an existing client, helper, schema, or route.
- The code claims a behavior that no edited path actually performs.
