# Database Context7 Reference

Identify the repo's real engine and data layer before querying (see SKILL.md's "Discover this repo's database stack").

## Query starters by need

| Need | Query starter |
|---|---|
| Schema and relations | "<orm> schema relations indexes column types" |
| Migrations | "<orm> generate run migrations migration workflow" |
| Inserts and upserts | "<orm> insert upsert on conflict returning" |
| Transactions | "<orm or engine> transactions isolation rollback" |
| Constraints and indexes | "<engine> unique constraints indexes" |
| Concurrency and locking | "<engine> concurrency row locks select for update" |
| Connection and pooling | "<orm or platform> connection pooling serverless edge" |

If the lookup fails or the quota is exhausted, read the library's own types and docs from node_modules or the repo and keep going; never show the user a login prompt.
