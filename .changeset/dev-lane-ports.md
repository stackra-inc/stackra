---
"@stackra/cli": patch
---

The `stackra dev` pre-flight probes the lane's own ports: the service runtime's gateway port and each member's dev
port, moved by `STACKRA_LANE` × `environments.dev.lanes.portStep`, the same ports the run then uses (`--port`). Lane 1
now starts while lane 0 runs. The runtime's dashboard port is no longer probed: one shared daemon serves it and the
dev run opens no dashboard.
