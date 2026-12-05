/**
 * Stackra file contract:
 * Purpose: `PLACEHOLDER_HASHES`, the hash list that recognises a Stackra mark wherever an app keeps it: the SHA-256 of
 *          each approved Stackra mark after `placeholderHash`'s normalisation (SVG text: CRLF to LF, trailing spaces
 *          and tabs and final newlines removed; PNG bytes as they are), so `.gitattributes` or an editor cannot turn
 *          a placeholder into a "replaced" file. A source whose hash is listed is a placeholder (decision D4); every
 *          slot made from it is one too.
 * Boundary: data only. The core entries are pinned by a test against `apps/docs/src/assets/brand/` and the shipped
 *           `placeholders/` folder; the template entries (its "Built with Stackra" marks at template `0d606a3`) are
 *           listed so a credit mark copied in as a logo is caught too. A renamed but byte-equal copy is caught; an
 *           edited copy is not (the NOTICE forbids that).
 * Runtime: isomorphic
 * Governing contract: ADR 0441 (as amended: the app asset kit, decisions D4, D5 and D6); ADR 0024 (decision 2).
 */

/** Normalised hash to the approved file it comes from (identical files share one entry). */
export const PLACEHOLDER_HASHES: Readonly<Record<string, string>> = Object.freeze({
  // The square "st" tile, light: the placeholder `mark.svg`.
  a9b78d5c413a7688e4e28c53dc13fd846ba92c3044293c19a1d5b1e6384dc47e:
    "apps/docs/src/assets/brand/app-icon/app-icon-light.svg",
  "83116da0a50d0e85342c86fce6e64da23200ec1728b99432916dd087a22cf66b":
    "apps/docs/src/assets/brand/app-icon/app-icon-dark.svg",
  // The 1024 PNG renders of the tile (the iOS and light files are byte-equal).
  b5b1b0bde7b6bf0ab0bc9f95427ea0896cc713f9e8a0181bafd318f0ce84bf48:
    "apps/docs/src/assets/brand/app-icon/app-icon-light-1024.png",
  // The transparent Android foreground: the placeholder `mark.mono.png`.
  cd738d205f7745a656aec04b3f4b988a800da136d2a04141a6ea9f678938e6d6:
    "apps/docs/src/assets/brand/app-icon/app-icon-android-foreground-1024.png",
  a6a4b9911c4dad59b78594c7632d821e4a196647c66c6806bf7a381b360f6b83:
    "apps/docs/src/assets/brand/favicon/favicon-16.svg",
  "5ae3c44393691ceb3860d124984b0d7011bf2a9d302793d3acf5192149d26cdd":
    "apps/docs/src/assets/brand/favicon/favicon-32.svg",
  "28c49f27e44c47a85d33853250b0093ea961316837e9e85f5606a413b2162fa0":
    "apps/docs/src/assets/brand/logos/st-tile-16-light.svg",
  f1eaf10181dbc9abfd32ef2b2ac6b50810197bcee99e36ca4171a91c0470ddcc:
    "apps/docs/src/assets/brand/logos/st-tile-32-dark.svg",
  cb1e624c7516636c0062792f12309026de4e4b346a4f495bb610bb5f9292d5e3:
    "apps/docs/src/assets/brand/logos/st-tile-32-light.svg",
  // The wordmarks: the placeholder `logo.svg` and `logo.dark.svg` (the small ones are byte-equal).
  "469c0d66620b5b6d9f485009efe7a82ab054f5ca31c4c2d3094d11b77d4eaa09":
    "apps/docs/src/assets/brand/logos/stackra-wordmark-light.svg",
  b3c81741d31cb14d72da4f1624527f7b7ba377c09692a38296bcd4eb53ad6396:
    "apps/docs/src/assets/brand/logos/stackra-wordmark-dark.svg",
  d7ab73bf332010ebe110783cc09feeaf764d65adc554524aa5ac7c9e82e5c701:
    "apps/docs/src/assets/brand/logos/stackra-endorsed-en-light.svg",
  "8d340d5569894e2882668acf09fbba67cfcdeefadd088ca1b4f5eff617c17595":
    "apps/docs/src/assets/brand/logos/stackra-endorsed-en-dark.svg",
  d207a4c4b9ec15ddd2f40727046c43e2e7ecc945e59c368d7d4d5f6be8d4a97d:
    "apps/docs/src/assets/brand/logos/stackra-endorsed-ar-light.svg",
  e7c273a91f098f5105ee5e995cbe457da3e7ed284f0d071a6168d475500dcbbb:
    "apps/docs/src/assets/brand/logos/stackra-endorsed-ar-dark.svg",
  "98a92473436ed608f4834f116fe4093c0570867eb9fadb84974adb5b974771be":
    "apps/docs/src/assets/brand/splash/st-tile-light-256.png",
  "4419cd222674ef6d154f499f4592ffe5f892bdf0ee58c2f375b0cb9152622fbe":
    "apps/docs/src/assets/brand/splash/st-tile-dark-256.png",
  // The template's "Built with Stackra" marks (template 0d606a3, .github/assets/brand/).
  "8e1461a8f92c1b51eac7d5191b0a05fc578292ff30c2bd893c6ef081f5ae0c58":
    "template .github/assets/brand/stackra-horizontal.light.en.svg",
  "33d5c0576763f051b35ccf3150e356d007d12796db59ab99fbf317de2533d5b4":
    "template .github/assets/brand/stackra-horizontal.dark.en.svg",
  f28b0330a6504300d08c0a994409376abdc3354af06dfcbfee6e5f6b92bc57b3:
    "template .github/assets/brand/stackra-endorsed-en-light.svg",
  e0ccc14fa19589b040b03d74b86163226fef808fa70310f605e95a9cab1697ae:
    "template .github/assets/brand/stackra-endorsed-en-dark.svg",
});
