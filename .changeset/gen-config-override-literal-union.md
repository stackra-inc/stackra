---
"@stackra/gen": patch
---

A config override of a built package now reads the package's options class from its `.d.mts`
(`ConfigClass<NotificationsOptions, …>`), so `override target: "messages" | "delivery" = "delivery"` on
`NotificationsConfig` is no longer `shape_unknown_type` (STA-3603). An override written as a union of string, number or
boolean literals reads as that union: one that admits fewer values than the package's field gets its own `z.enum` or
`z.union` of `z.literal` in `X$`, so `X$Check` holds, and one that admits a value the package's field does not is the
new `shape_override_widens`, with the values the package admits in its fix. A union with a non-literal member is still
`shape_unknown_type`.
