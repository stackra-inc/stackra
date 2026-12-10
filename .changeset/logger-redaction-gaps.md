---
"@stackra/logger": patch
---

The logger's redaction list closes the gaps found by the 9 December security audit (STA-3977, F9). `redact` now also
masks secret key names (`secretKey`, `accessKey`, `signingKey`, `encryptionKey`, `masterKey`, `rootKey`/`rootKeys`,
`dataKey`, `sessionKey`, `hmacKey`, `privateKeys`). It also masks connection strings and DSNs (`dsn`,
`connectionString`, `databaseUrl`, `dbUrl`), salts, and `credential`/`credentials`, matched as before on the end of the
normalised field name. A bare `key` is still kept on purpose: it is the action's locked key on every pipeline log line.
