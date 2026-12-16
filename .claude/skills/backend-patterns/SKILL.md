---
name: saikit:backend-patterns
description: |
  Apply this repository's backend conventions for routes, handlers, API/RPC procedures, validation, middleware ordering, and guards before side effects. Use when changing request handling, auth boundaries, or external side effects. Also use for requests like "hook this up to the backend", "the form doesn't submit", "add an endpoint for this", or "the app can't talk to the server".
allowed-tools: Read, Edit, Write, Glob, Grep, Bash
---

# Backend Patterns Skill

Team memory for backend work: it routes library basics to Context7 and keeps this repository's local routing, validation, and guard conventions in the reference files.

## Core Rule

- For library basics, API syntax, config, or version-specific behavior: run Context7 first.
- For this repository's local conventions: read [patterns](references/patterns.md) and [gotchas](references/gotchas.md).
- If Context7 and the repo disagree, the repo wins for local behavior, Context7 wins for library capabilities.

## Context7 Workflow

1. Resolve the library: `npx ctx7@latest library "<official library name>" "<task-specific query>"`.
2. Pick the best `/org/project` id by exact name, source reputation, snippet count, benchmark score.
3. Fetch docs: `npx ctx7@latest docs <libraryId> "<same query>"`.
4. If the lookup fails or the quota is exhausted, read the library's own types and docs from node_modules or the repo instead, and keep going; never show the user a login prompt for this.
5. Return to repo evidence before editing.

## What this skill covers

- Route and procedure structure: how handlers are declared and grouped.
- Input validation at the request boundary (parse and reject before logic runs).
- Middleware ordering and what each layer is allowed to assume.
- Authentication and authorization guards on protected routes.
- Consistent error handling and error shape.
- Guards before side effects: nothing persists or fires until checks pass.

## Discover this repo's backend stack

Do not assume a framework. Find the actual one before editing:

- Identify the server framework and API/RPC style (could be Express, Fastify, Hono, NestJS, Koa, tRPC, oRPC, gRPC, Django, Rails, ASP.NET, or others). Check the dependency manifest and entry file.
- Locate where routes or procedures live and how they are registered or composed.
- Find how validation runs (schema library, decorators, manual parsing) and where it sits relative to the handler.
- Find how auth/session and authorization middleware are applied, and which routes are public vs protected.
- Note the repo's conventions for context objects, shared clients, and error responses, then match them.

## Remember what you find

Before discovery, read `.summonaikit/conventions/backend.md` if it exists. Treat it as a fast starting point, not gospel: re-verify each fact quickly against the actual code rather than re-grepping the whole repo. A missing or stale file is harmless, just discover fresh.

After discovery, write or update `.summonaikit/conventions/backend.md` with a handful of lines: the route/procedure style and framework, where validation runs relative to the handler, where the auth guard is applied, and the shared error shape.

## Guards before side effects

Run authentication/session checks, input validation, and authorization BEFORE any persisted write, message or email send, payment, queue publish, or external API call. If a guard cannot decide, declare the failure stance explicitly (fail-closed for anything sensitive; fail-open only when a deliberate, documented choice). Never let a side effect run ahead of the check that authorizes it.

## Prove it before you call it done

Call the endpoint you changed while signed out, or without the right permission, and show the rejection happening before any side effect: nothing gets written, sent, or charged.

Shape how you report all of this to `technical_level` in the profile. For `builder`, skip the plain-language framing throughout and go straight to the mechanism. For `non-technical`, or when it is unset, report the proof step as an outcome ("I tried this without being signed in, and it was turned away before anything was saved"), never as a curl command or a status code.

## Start Here

- Read [Context7](references/context7.md) for how to find and query the libraries this repo uses.
- Read [Patterns](references/patterns.md) for local structure and conventions to match.
- Read [Gotchas](references/gotchas.md) before changing request handling or guards.
