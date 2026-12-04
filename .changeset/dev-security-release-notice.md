---
"@stackra/cli": patch
---

`stackra dev` no longer drops the service runtime's "release with security updates" notice: it prints it as its own
line (`stackra dev: the service runtime has a security release (…): upgrade Stackra to take it`). The plain release
notice and its update line are still dropped, since that update would break the version `mise.toml` pins.
