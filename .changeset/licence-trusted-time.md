---
"@stackra/licensing": patch
---

The offline licence standing no longer trusts the local clock alone (STA-3976, F9 of the 9 December 2026 security audit). `licenceStanding` treats a time before the file's signed `issued` as `issued`. The new `trustedLicenceTime(store, { now, tolerance, licence, verifiedAt })` keeps a high-water mark of the latest trusted time in a `LicenceClockStore` the host implements, and reports a clock set back by more than `LicensingConfig.clockToleranceSeconds` (new, 300 by default); `trustedLicenceStanding` judges the standing at that time and holds it at `grace` at most while the clock is set back. Nothing changes for a caller that keeps using `licenceStanding`, except the `issued` floor when it passes a full `Licence`. ADR 0178 amendment of 2026-12-09.
