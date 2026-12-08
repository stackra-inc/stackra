---
"@stackra/cli": patch
---

The published `@stackra/cli` no longer holds a nested `package.json` (STA-3711). The scaffold templates it ships in
`dist/scaffold-templates` carried each template's `package.json`, with `exports` and `imports` that Node.js ignores
inside another package, and the release gate's publint refused the 0.36.0 tarball for them
(`NESTED_PACKAGE_JSON_FIELD_IGNORED`). The build now ships each template manifest as `package.json.tmpl`, and
`stackra new` and `stackra create` write it back as the member's `package.json`, so a new package or app comes out
exactly as before. Templates a repository authors in `tools/scaffold/templates` keep `package.json`.
