---
"@stackra/config": minor
---

A service with no KMS can sign: `SecretSignerDriver`, the `secret` driver of the `Signer` port (`SignerConfig.driver:
secret`). It signs ES256 with an ECDSA P-256 private key held as a secret, read from the bound `SecretStore` by the new
`SignerConfig.secretName` and imported through Web Crypto, so it runs on Workers (a Worker secret or a Secrets Store
binding) as well as on Node. The secret is PKCS#8 (PEM or base64 DER) or a JWK. The private key is imported
non-extractable and the public key is derived from it, so every isolate over the same secret verifies the same
signatures. An empty secret name, a missing secret or a key that is not P-256 is refused at the first signature, with
an error that names the secret and never its value. The key id is `SignerConfig.keyId`, or the secret's name. Figentra
Billing's usage service signs its daily usage summaries with it once it runs on Workers (STA-3542).
