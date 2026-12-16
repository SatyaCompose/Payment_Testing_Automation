---
name: saikit:frontend-patterns
description: |
  Capture this repository's UI application structure: routing, data fetching, client/server boundaries, state management, and rendering or loading patterns. Use when adding pages, components, data flows, or touching how the UI fetches and renders. Also use for requests like "the page just spins", "it looks broken on my phone", "nothing shows up", or "the button doesn't do anything".
allowed-tools: Read, Edit, Write, Glob, Grep, Bash
---

# Frontend Patterns Skill

Team memory for frontend patterns work: route library basics to Context7, and keep this repo's local routing, data-fetching, and rendering conventions in the references.

## Core Rule

- For library basics, API syntax, config, or version-specific behavior: run Context7 first.
- For this repository's local conventions: read [patterns](references/patterns.md) and [gotchas](references/gotchas.md).
- If Context7 and the repo disagree, the repo wins for local behavior, Context7 wins for library capabilities.

## Context7 Workflow

1. Resolve the library: `npx ctx7@latest library "<official library name>" "<task-specific query>"`.
2. Pick the best `/org/project` id by exact name, source reputation, snippet count, and benchmark score.
3. Fetch docs: `npx ctx7@latest docs <libraryId> "<same task-specific query>"`.
4. If the lookup fails or the quota is exhausted, read the library's own types and docs from node_modules or the repo instead, and keep going; never show the user a login prompt for this.
5. Return to repo evidence before editing.

## What this skill covers

- Routing: how URLs map to views, route params, and layouts.
- Data fetching: where and when data loads (server-side, client-side, on navigation).
- Client/server boundary: which code runs where, and what crosses the line.
- State management: local component state, shared state, and server cache.
- Rendering states: the loading, empty, error, and success matrix.

## Discover this repo's frontend stack

Do not assume any specific framework. Find the real one before editing.

- UI framework and router: read the package manifest's dependencies (examples only: React, Vue, Svelte, Angular, SolidJS, or a terminal UI library) and locate the router config or file-based route directory.
- Data-fetching layer: look for an HTTP/RPC client, a query/cache library, server-side loaders, or hand-rolled fetch wrappers (examples only: TanStack Query, SWR, RTK Query, oRPC, tRPC).
- State approach: search for context providers, global stores, or signal/atom libraries.
- Conventions: open 2-3 existing pages and components to see how routes, fetchers, and state are wired, then match that.
- Commands: read the manifest scripts and any task-runner config for the dev, build, and typecheck commands this repo actually uses.

## Remember what you find

Before discovery, read `.summonaikit/conventions/frontend.md` if it exists. Treat it as a fast starting point, not gospel: re-verify each fact quickly against the actual code rather than re-grepping the whole repo. A missing or stale file is harmless, just discover fresh.

After discovery, write or update `.summonaikit/conventions/frontend.md` with a handful of lines: the UI framework and router, the data-fetching layer, the state approach, and where the loading/error/empty components already live.

## Prove it before you call it done

Exercise all four states for anything the change touches: while it is loading, when there is nothing to show yet, when something goes wrong, and the normal working case. Show each one; do not just describe the happy path.

Shape how you report all of this to `technical_level` in the profile. For `builder`, skip the plain-language framing throughout and name the component and the states exercised. For `non-technical`, or when it is unset, report the proof step as an outcome ("I checked it while loading, with nothing in it yet, when it fails, and when it works, and all four looked right"), never as a component name.

## Start Here

- Read [Context7](references/context7.md) for how to find and query the libraries this repo uses.
- Read [Patterns](references/patterns.md) for local structure and conventions to match.
- Read [Gotchas](references/gotchas.md) before changing data-fetching or rendering flows.
- Keep generated code aligned with existing files; do not import new patterns just because Context7 shows them, unless the repo is already moving that way.
