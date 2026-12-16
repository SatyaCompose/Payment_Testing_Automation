# Frontend Patterns Context7 Reference

Identify the repo's real UI framework, router, and data layer before querying (see SKILL.md's "Discover this repo's frontend stack"). Use the official, properly punctuated library name (examples only: "Next.js" not "nextjs", "TanStack Query" not "tanstack").

## Query starters by need

| Need | Query starter |
|---|---|
| Routing | "<framework> routing route params nested layouts navigation" |
| Server vs client rendering | "<framework> server client components rendering boundary" |
| Data fetching | "<framework or client> data fetching loaders caching revalidation" |
| Server cache and mutations | "<query library> query mutation invalidation optimistic updates" |
| Forms and inputs | "<framework or form library> controlled inputs validation submission" |
| Component composition and state | "<framework> component composition state effects context" |

If the lookup fails or the quota is exhausted, read the library's own types and docs from node_modules or the repo and keep going; never show the user a login prompt.
