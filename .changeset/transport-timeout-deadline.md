---
"@stackra/transport": patch
---

`timeout` now refuses with `RequestTimedOutError` at the deadline even when the transport below never honours the
abort. It used to wait for that transport to reject after the abort. When the platform's request copy lost the abort
signal to garbage collection, or a custom fetch ignored it, the call hung forever. Nothing changes for a transport
that honours its signal.
