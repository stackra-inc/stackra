---
"@stackra/repo-checks": minor
---

`engineReferencePin` is the one resolver of the engine version a repository pins: the root package.json's new
`stackra.engine` key, then `stackra.encore` (still read for this release, deprecated), then the default catalog's
`encore.dev`, together with the source it came from. `encoreReferenceVersion`, and so `stackra validate --repository`
and `stackra encore:prepare`, now read the new key, and a root package.json that sets both keys to different
versions is refused with both values named.
