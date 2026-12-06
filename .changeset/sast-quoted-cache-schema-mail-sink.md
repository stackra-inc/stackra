---
"@stackra/cache": patch
"@stackra/notifications": patch
---

The `postgres` cache driver quotes the configured `postgres.schema` with `quoteIdentifier` in every statement, so a
schema name that is not a snake_case Postgres identifier is refused at the statement instead of reaching the SQL text;
the tag upsert names the existing row through the alias `kept`. The mail renderer's `richText` hands
`sanitizeHtml(html, policy === undefined ? undefined : narrowHtmlPolicy(policy))` straight to the sink; the HTML it
keeps is unchanged. Both changes clear the Semgrep findings that failed the SAST job on main.
