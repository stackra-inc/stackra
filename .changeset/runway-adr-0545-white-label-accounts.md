---
"@stackra/runway": minor
---

The mobile job (`runMobileJob`) now enforces ADR 0545 decision 6 (Apple guidelines 4.2.6 and 4.3 for white-label apps,
STA-3734). A white-label variant is refused, once and before any checkout or write, with every problem listed and the
ADR named:

- under the platform's App Store account (`owner: "platform"`), always. `<store>/apple-guidelines.json` no longer
  unlocks it, `buildOnly` does not either, and the internal `APPLE_GUIDELINE_CHECKS` and `APPLE_GUIDELINE_RECORD`
  constants are gone. **Breaking for a product that built managed white-label iOS apps:** move those members to their
  own App Store Connect key, or to the product's picker app (a product app with no variant, which builds as before);
- under the platform's Google Play account, while the new root runway setting
  `mobile.<app>.whiteLabel.platform.playMemberBinaries` is off (absent or `false`, the default);
- under the scope's own accounts (`owner: "scope"`, not `buildOnly`): without the new `connections` port on
  `MobileJobRequest` (a `MobileConnectionLookup`, new `./node` types `MobileConnectionLookup` and
  `MobileConnectionFacts`; fail closed), while a Connection is not in the vault, while the App Store Connection names no
  Apple team or a team in the new `whiteLabel.platform.appleTeams` (or the app's own `identity.ios.team`), or no
  platform team is named; while the variant's new `member.legalName` is missing, or its new `listing.seller` and
  `listing.copyright` do not name it; and while a distinctness question has no answer in `listing.distinctness`. The
  questions are the new `whiteLabel.distinctness`, else `WHITE_LABEL_DISTINCTNESS_DEFAULTS` (new `./node` export:
  `name_and_brand`, `own_content`, `features`, `support_url`, `privacy_url`).

The OS event `white_label.build.requested.v1` (`WhiteLabelBuildRequested`) takes optional `member` and `listing`, which
`whiteLabelVariantOf` carries into the variant with blank parts dropped. The root runway JSON schema
(`schema/root.json`) gains `whiteLabel.platform` and `whiteLabel.distinctness`. `WHITE_LABEL_PUBLISHING_WORDS` (new `.`
export) is the console's mobile settings text on the choice (own accounts, the picker app or the installable web app),
in English and Arabic. The Requirements Center gate (`requirements`) runs after these checks.
