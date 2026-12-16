# Backend Patterns Context7 Reference

Identify the repo's real backend framework and libraries before querying (see SKILL.md's "Discover this repo's backend stack").

## Query starters by need

| Need | Query starter |
|---|---|
| Routing and handlers | "<framework> route handler request response lifecycle" |
| Middleware | "<framework> middleware ordering context next error" |
| Validation | "<validation lib> schema parse validate error formatting" |
| Auth and sessions | "<auth lib> session middleware protected route authorization" |
| RPC procedures | "<rpc lib> procedure input output middleware context" |
| Error handling | "<framework> error handler status codes serialization" |

If the lookup fails or the quota is exhausted, read the library's own types and docs from node_modules or the repo and keep going; never show the user a login prompt.
