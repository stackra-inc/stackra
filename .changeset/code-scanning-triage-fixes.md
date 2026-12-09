---
"@stackra/support": patch
"@stackra/ui": patch
"@stackra/data-transfer": patch
"@stackra/coding-standard": patch
"@stackra/gen": patch
"@stackra/runway": patch
"@stackra/identity": patch
---

Code-scanning fixes from the 9 December security audit (STA-3975, SEC-08). `htmlToText` (`@stackra/support`) and
`richTextPlainOf` (`@stackra/ui`) strip tags and comments until nothing changes, so a nested fragment such as
`<scr<b>ipt>` no longer leaves a tag in the text. The XLSX reader's XML check (`@stackra/data-transfer`) drops comments
and CDATA the same way. The file-contract lint rule (`@stackra/coding-standard`) no longer backtracks exponentially on
a long shebang line. `stackra gen` writes generated import specifiers through one escaper that also escapes `<`, `>`,
U+2028 and U+2029; today's generated files do not change. Runway's Encore deploy tree replaces every `*` of a
package `imports` target, as Node does. The Electron sign-in listener draws its loopback port with `randomInt`. No
API changes and nothing to do on upgrade.
