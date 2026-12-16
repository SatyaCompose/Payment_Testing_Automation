---
name: saikit:infrastructure
description: |
  Wire deploy target and runtime, environment and secrets, build and release config, and platform-native primitives (queues, schedulers, durable stores, rate limiters, bindings).
  Use when changing the runtime, deployment, env/secret wiring, or scheduled/background work. Also use for requests like "put it live", "deploy this", or "it works locally but not on the site".
allowed-tools: Read, Edit, Write, Glob, Grep, Bash
---

# Infrastructure Skill

Team memory for infrastructure work: it routes library basics to Context7 and keeps this repository's deploy, runtime, and platform conventions in the references.

## Core Rule
- For library basics, API syntax, config, version-specific behavior: run Context7 first.
- For this repository's local conventions: read references/patterns.md and references/gotchas.md.
- If Context7 and the repo disagree, the repo wins for local behavior, Context7 wins for library capabilities.

## Context7 Workflow
1. Resolve the library: `npx ctx7@latest library "<official library name>" "<task-specific query>"`.
2. Pick the best `/org/project` id by exact name, source reputation, snippet count, benchmark score.
3. Fetch docs: `npx ctx7@latest docs <libraryId> "<same query>"`.
4. If the lookup fails or the quota is exhausted, read the library's own types and docs from node_modules or the repo instead, and keep going; never show the user a login prompt for this.
5. Return to repo evidence before editing.

## What this skill covers
- The deploy target and runtime (where and how the code ships and executes).
- Environment and secrets handling (how config and credentials reach the running code).
- Build and release configuration (how artifacts are produced and promoted).
- Platform-native primitives: rate limiting, scheduled work, background work, durable/shared state, connection pooling, runtime bindings.

## Discover this repo's infrastructure
Find the real stack before assuming any of it. Look for:
- Deploy/runtime config: platform config files (e.g. `wrangler.*`, `vercel.json`, `fly.toml`, `Dockerfile`, `*.tf`, serverless manifests, CI deploy workflows). Identify the target and runtime, then confirm with Context7.
- Env and secrets: `.env*` files, an env-schema/validation module, a deploy-time secret/binding declaration, and how the running code reads them (typed runtime context vs `process.env`).
- Build and release: the package manifest scripts and the task runner/CI config; run the project's own commands, do not assume a package manager or script names.
- Available primitives: which platform bindings, queues, schedulers, KV/object stores, or pooling layers the deploy config already declares.

## Remember what you find
Before discovery, read `.summonaikit/conventions/infrastructure.md` if it exists. Treat it as a fast starting point, not gospel: re-verify each fact quickly against the actual config rather than re-reading the whole repo. A missing or stale file is harmless, just discover fresh.

After discovery, write or update `.summonaikit/conventions/infrastructure.md` with a handful of lines: the deploy platform and runtime, where env and secrets are read (a typed binding vs `process.env`), the build command, and the release/deploy command.

## Platform-native primitives
Detect the deploy platform first, then prefer its native primitive over a hand-rolled, in-process, or global mechanism:
- Rate limiting: a platform rate-limit binding/service, not a `Map<key, count>` or request-local counter.
- Scheduled work: platform cron/scheduled triggers, not `setInterval` in a request handler.
- Background work after response: a runtime lifecycle hook (e.g. a `waitUntil`-style API) or a queue, not unawaited fire-and-forget.
- Shared/durable state: a platform store (durable objects, KV, queues, object storage) or external store chosen by need, not `globalThis`/module-level mutable cache.
- Connection pooling: a platform pooling primitive, not a module-level pool that breaks on isolates/serverless cold paths.
- Reading secrets: typed per-request runtime bindings, not reading `process.env` at module load in edge/serverless code.

A generic durable store is a last resort. If you use one, justify in writing why no native primitive fit. Declare new bindings/resources in the deploy config and thread them through the typed runtime boundary; never hand-edit generated config or hard-code resource ids.

## Production is not a scratch pad
A destructive or irreversible command against a production system (a production database, a live deployment, a store of customer data) stops and asks the user in plain words first, before it runs. Take a backup or use a scratch/staging copy before a change that could drop or rewrite data.

## Prove it before you call it done
After deploying, show the actual deployed address answering with a real response, not just that the deploy command exited without an error.

Shape how you report all of this to `technical_level` in the profile. For `builder`, skip the plain-language framing throughout and name the address and the response. For `non-technical`, or when it is unset, report the proof step as an outcome ("I opened the live site just now and it answered correctly"), never as a URL or a status code.

## Start Here
- Read references/context7.md for how to find and query the libraries this repo uses.
- Read references/patterns.md for local structure and conventions to match.
- Read references/gotchas.md before changing side-effecting flows.
