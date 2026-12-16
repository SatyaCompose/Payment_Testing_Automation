# Payments & Webhooks Context7 Reference

Identify the repo's real payment provider before querying (see SKILL.md's "Discover this repo's payments stack").

## Query starters by need

| Need | Query starter |
|---|---|
| Checkout | "<provider> create checkout session redirect success cancel urls" |
| Subscriptions | "<provider> subscriptions plans entitlements lifecycle status" |
| Webhooks | "<provider> webhook events delivery retries payload schema" |
| Signature verification | "<provider> webhook signature verification secret raw body" |
| Customers/billing | "<provider> customer mapping external id portal invoices" |
| Refunds and cancellations | "<provider> refund chargeback subscription cancel event revoke access" |

If the lookup fails or the quota is exhausted, read the library's own types and docs from node_modules or the repo and keep going; never show the user a login prompt.
