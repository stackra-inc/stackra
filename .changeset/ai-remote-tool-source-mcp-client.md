---
"@stackra/ai": minor
"@stackra/integrations": minor
---

Agents can use the tools of outside MCP servers (STA-3540, one client for every agent product). New port
`RemoteToolSource` (`@stackra/ai/contracts`, key `ai.RemoteToolSource`): `tools(server)` lists the tools a server row's
allow-list grants and `call(server, name, input)` calls one, answering a `RemoteToolRefusal` code instead of throwing.
`StreamableHttpRemoteToolSourceDriver.within(policy, { credentials, fetcher })` speaks MCP's streamable-HTTP transport
(one session per server, JSON or event-stream answers, `tools/list` paging up to `maxPages`) inside `checkEgress`, with
redirects refused and credentials resolved per request outside any sandbox; `MemoryRemoteToolSourceDriver.of(servers)`
serves tests. `remoteToolAllowed` is the allow-list both drivers check first (exact names, `prefix*`, `*`; empty grants
nothing). In `@stackra/integrations`, the new connector kind `ConnectorKind.McpServer` (`mcp_server`) with the
`McpServerConnector` contract (endpoint URL, `allowTools`, `credentials()`) and `ConnectorGateway#mcpServer`, so the
servers a scope reaches and the tools it grants are Connection data a tenant admin edits.
