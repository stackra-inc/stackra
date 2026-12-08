---
"@stackra/identity": minor
---

Native device attestation instead of a web view bot check (STA-3682, lifted from Tanel's App Attest and Play Integrity
work). `DeviceAttestationService` issues single-use challenges (`DeviceChallenges`, with `MemoryDeviceChallengesDriver`),
registers an iOS App Attest key once, and judges a request's `x-device-proof` header into `verified`, `absent`,
`invalid` or `unverifiable` through the new `AppAttestVerifier` and `PlayIntegrityVerifier` ports, bound to the
challenge and the request's subject (`deviceProofPayload`). `DeviceAttestationConfig.mode` is `monitor` by default
(record, refuse nothing); in `enforce` an unverified native request is strict (the email-code send limits' unattested
tier) and `assertVerified` refuses it with `DeviceAttestationRefusedError`. `AppleAppAttestVerifierDriver` runs Apple's server checks (the chain to the App Attest root, the nonce, the key id, the
App ID, the counter, the environment) over `AppleAppAttestConfig.appId`, with its keys and counters in the new
`AppAttestKeys` port (`MemoryAppAttestKeysDriver`). `proveDevice` (`./native`) makes the header
on the phone from `@expo/app-integrity`'s calls, which the app passes in. The README covers the store setup, the move
from monitor to enforce, and the web view settings an app that keeps Turnstile in a React Native web view needs.
