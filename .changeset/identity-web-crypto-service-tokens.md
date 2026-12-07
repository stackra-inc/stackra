---
"@stackra/identity": minor
"@stackra/gen": minor
---

Service tokens now run on every server runtime, including the Workers target (STA-3567). `ZitadelServiceTokensDriver`
signs its RS256 JWT-profile assertion with Web Crypto instead of `node:crypto`, reads the same ZITADEL key file (PKCS#1,
as ZITADEL issues it, or PKCS#8) from the secret store by name, and moves to the root entry. `./node` still re-exports it
and `ServiceTokensConfig`, so existing imports keep working. A new fallback driver, `ClientCredentialsServiceTokensDriver`
(`client_credentials`), gets the token with the OAuth client-credentials grant from the secret
`IDENTITY_SERVICE_CLIENT_CREDENTIALS` (`clientId`, `clientSecret`). `ServiceTokensConfig.driver` chooses the driver;
the default stays `zitadel`. In a generated service that field decides: gen no longer writes a `zitadel` default for the
port, which the container would take ahead of config, so a follow-the-system default yields to any config field that
selects its port's driver. The receiving side does not change. Gen's generated service wiring now takes
`ServiceTokensConfig` from the root entry, so a Workers service does not load `./node` for it.
