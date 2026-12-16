---
name: saikit:auth-security
description: |
  Guard authentication, authorization, sessions, tokens, rate limiting, and secret handling.
  Use when: changing login/signup, sessions, OAuth, bearer tokens, recovery flows, protected routes, or any user-scoped access. Also use for requests like "let people sign in", "can other customers see my data", "someone shared their password", or "only logged-in people should see this".
allowed-tools: Read, Edit, Write, Glob, Grep, Bash
---

# Auth & Security Skill

Team memory for auth and security work: it routes library basics to Context7 and keeps this repository's local patterns and gotchas in the references.

## Core Rule

- For library basics, API syntax, config, or version-specific behavior: run Context7 first.
- For this repository's local conventions: read references/patterns.md and references/gotchas.md.
- If Context7 and the repo disagree, the repo wins for local behavior and Context7 wins for library capabilities.

## Context7 Workflow

1. Resolve the library: `npx ctx7@latest library "<official library name>" "<task-specific query>"`.
2. Pick the best `/org/project` id by exact name, source reputation, snippet count, and benchmark score.
3. Fetch docs: `npx ctx7@latest docs <libraryId> "<same task-specific query>"`.
4. If the lookup fails or the quota is exhausted, read the library's own types and docs from node_modules or the repo instead, and keep going; never show the user a login prompt for this.
5. Return to repo evidence before editing.

## What this skill covers

- Sessions and tokens: issuing, storing, validating, expiring, and revoking.
- Login, signup, OAuth/OIDC, OTP, and account recovery flows.
- Authorization: ownership checks, role/permission gates, tenant scoping.
- Rate limiting on auth and other sensitive endpoints.
- Secret handling: credentials, keys, tokens, and PII.

## Discover this repo's auth stack

Do not assume a library. Find the actual one in use (it could be better-auth, NextAuth/Auth.js, Lucia, Clerk, Auth0, Passport, Devise, or a hand-rolled approach):

- Grep dependency manifests and lockfiles for auth packages; read their config/init file.
- Find where sessions or tokens are issued and where they are validated (middleware, guards, request hooks).
- Find how protected routes, handlers, or procedures are marked (decorators, wrappers, middleware).
- Note the repo's conventions for cookies, env vars, and storing credentials, then match them.

## Remember what you find

Before discovery, read `.summonaikit/conventions/auth.md` if it exists. Treat it as a fast starting point, not gospel: re-verify each fact quickly against the actual code rather than re-grepping the whole repo. A missing or stale file is harmless, just discover fresh.

After discovery, write or update `.summonaikit/conventions/auth.md` with a handful of lines: the auth library in use, the session accessor (how a handler gets the current session), the guard helper (how a route is marked protected), and where authorization, not just authentication, is enforced.

## Non-negotiables

- Never roll custom crypto, session, or token logic when the chosen library already covers it.
- Validate and normalize input before it reaches any auth-sensitive path.
- Run authorization on every protected action, not just authentication; logged in is not allowed.
- Rate-limit auth, OTP, and recovery endpoints. If the repo already deploys to a platform with its own rate-limit primitive, use that. Otherwise use a dedicated table with an atomic upsert (a single increment-and-check statement, not a read then a write) keyed by identifier and time window. Fail closed: if the limiter itself errors or is unreachable, block the request rather than let it through.
- Declare fail-open vs fail-closed for every guard, and default guards to fail-closed.
- Never log or return secrets, tokens, password material, or PII. This also covers a `.env` file committed to the repo, a server secret exposed to the browser through a `NEXT_PUBLIC_` or `VITE_` prefixed variable, and a credential pasted into chat while debugging: treat each one as something to fix and flag, not something to leave in place.

## Prove it before you call it done

Sign in as one user and attempt to read or change a row that belongs to a different user. Show what actually happens: a 403, a 401, or an empty result, never that other user's data.

Shape how you report all of this to `technical_level` in the profile. For `builder`, skip the plain-language framing throughout and go straight to the mechanism. For `non-technical`, or when it is unset, report the proof step as an outcome ("I tried to open another customer's order as a test user, and it was refused"), never as a status code or a request you ran.

## Start Here

- Read references/context7.md for how to find and query the libraries this repo uses.
- Read references/patterns.md for local structure and conventions to match.
- Read references/gotchas.md before changing any auth or session flow.
