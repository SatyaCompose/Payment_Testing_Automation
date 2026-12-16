---
name: saikit:payments-webhooks
description: |
  Guide billing, checkout, subscriptions, and webhook handling work in this repository. Use when: changing checkout, plans, entitlements, webhook handlers, or reconciling payment state with a provider. Also use for requests like "take payments", "people paid but nothing unlocked", "set up a subscription", or "refunds aren't taking away access".
allowed-tools: Read, Edit, Write, Glob, Grep, Bash
---

# Payments & Webhooks Skill

Team memory for payments and webhooks: route provider and library basics to Context7, keep this repository's checkout, entitlement, and webhook conventions in the references.

## Core Rule

- For provider/library basics, API syntax, config options, or version-specific behavior: run Context7 first.
- For this repository's local conventions: read [patterns](references/patterns.md) and [gotchas](references/gotchas.md).
- If Context7 and the repo disagree, the repo wins for local behavior, Context7 wins for provider capabilities.

## Context7 Workflow

1. Resolve the library: `npx ctx7@latest library "<official provider/library name>" "<task-specific query>"`.
2. Pick the best `/org/project` id by exact name, source reputation, snippet count, and benchmark score.
3. Fetch docs: `npx ctx7@latest docs <libraryId> "<same query>"`.
4. If the lookup fails or the quota is exhausted, read the library's own types and docs from node_modules or the repo instead, and keep going; never show the user a login prompt for this.
5. Return to repo evidence before editing.

## What this skill covers

- Checkout creation and post-purchase redirect handling.
- Subscriptions, plans, tiers, and server-side entitlement checks.
- Webhook receipt, signature verification, and event processing.
- Idempotency: deduping retried or duplicate provider events.
- Reconciling local state against the provider as source of truth.

## Discover this repo's payments stack

Do not assume the provider. Find it from evidence:

- Identify the payment provider and SDK from dependency manifests and imports (examples only: Stripe, Polar, Paddle, Lemon Squeezy, Braintree). Match the exact package the repo installs.
- Locate where checkout/sessions are created and what redirect or return URLs are used.
- Locate the webhook endpoint: where events are received, where the signature/secret is verified, and how the raw body is read.
- Locate where subscription/entitlement/plan state is stored and how it is read on protected paths.
- Note the repo's conventions: shared provider client factory, env/secret access, transaction boundaries, and naming.

## Remember what you find

Before discovery, read `.summonaikit/conventions/payments.md` if it exists. Treat it as a fast starting point, not gospel: re-verify each fact quickly against the actual code rather than re-grepping the whole repo. A missing or stale file is harmless, just discover fresh.

After discovery, write or update `.summonaikit/conventions/payments.md` with a handful of lines: the payment provider, where the webhook endpoint lives, where entitlements are read on protected paths, and the dedupe/idempotency mechanism.

## Webhook non-negotiables

- Verify the signature before trusting any webhook payload; never parse unverified bodies as authoritative.
- Make handlers idempotent: dedupe by provider event id so retries cannot double-apply side effects.
- Treat the provider as source of truth; reconcile state rather than assuming a single event told the whole story.
- Never grant entitlements from a client-side success redirect alone; confirm via webhook or a server-side fetch.
- Decide and document fail-open vs fail-closed when verification or the secret is missing (default to fail-closed in production).
- Revoke entitlements on refund, chargeback, and cancellation events, not just grant them on purchase. A refund that leaves access in place is as much a bug as a purchase that never unlocks anything.

## Prove it before you call it done

Replay the same webhook event twice and show it results in exactly one row, not two. Make a test purchase and show access is granted. Then refund or cancel it and show access is actually revoked, not just marked cancelled somewhere nobody reads.

Shape how you report all of this to `technical_level` in the profile. For `builder`, skip the plain-language framing throughout and name the event id and the row count. For `non-technical`, or when it is unset, report the proof step as an outcome ("I sent the same payment notice twice and only one order was created; then I refunded a test purchase and access was actually taken away"), never as an event id or a database row.

## Start Here

- Read [context7](references/context7.md) for how to find and query the provider docs the repo uses.
- Read [patterns](references/patterns.md) for local structure and conventions to match.
- Read [gotchas](references/gotchas.md) before changing any billing or webhook flow.
- Keep generated code aligned with existing files; do not import new patterns from Context7 unless the repo is already moving that way.
