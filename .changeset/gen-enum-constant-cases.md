---
"@stackra/gen": patch
---

An `Enum.of` case whose value is a constant (an imported `REQUEST_ID_HEADER`, or a `const` tuple element such as `LEGACY_REQUEST_ID_HEADERS[0]`) is read as the constant's string value in the manifest's schema `enum`, not as the constant's name, so `stackra gen --check` agrees with the committed manifest (STA-3949).
