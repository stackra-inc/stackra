# Threat model: @stackra/sandbox

<!--
Stackra file contract:
Purpose: the threat model of @stackra/sandbox: running a tenant's automation code step (JavaScript in QuickJS-WASM,
         Python in Pyodide, TypeScript with types erased) in a pool of child processes, its limits, and its only
         network path through the host's `SandboxFetchProxy`; and tenant agent work in container sandboxes
         (`SandboxHost`) behind the egress gateway (`EgressGateway`, `serveEgressProxy`), ADR 0543.
Boundary: documentation only; the code wins on any difference. A change that adds an asset, a trust boundary or an
          external call updates this file in the same pull request (constitution SEC10).
Runtime: none
Governing contract: constitution SEC10; ADR 0154; ADR 0434; ADR 0207 (amendment of 2026-11-26: the ASVS level);
                    STA-1332; STA-316; ADR 0543 (STA-3538, STA-3539).
-->

ASVS level: L1 for every chapter; V10 (malicious code) is this package's own (ADR 0207, amendment of 2026-11-26).
Reviewed: 2026-11-26 (STA-316); container sandboxes and the egress gateway added 2026-12-08 (STA-3538, STA-3539).

This is the only place tenant-written code runs. A run gets JSON in, gives JSON out, prints lines, and may call `fetch`
to allowed origins through the host's audited proxy. The threats are code that escapes its run, starves the host, or
reaches the network or another tenant's data.

## Assets

| Asset                            | Where it lives                                            | Class          |
| -------------------------------- | --------------------------------------------------------- | -------------- |
| The host process and its secrets | the service that owns the pool                            | `secret`       |
| Step input and output            | the run's QuickJS or Pyodide heap, freed with the runtime | `pii`          |
| Logged lines and error text      | `SandboxResult.logs`, stored by the caller with the run   | `confidential` |
| Fetch requests and responses     | relayed over IPC to the host's `SandboxFetchProxy`        | `pii`          |
| Container sandbox files          | the provider's sandbox; snapshots in R2 (Cloudflare)      | `pii`          |
| Upstream credentials             | the integrations vault, read by `EgressCredentialSource`  | `secret`       |
| The egress proxy token key       | `SANDBOX_EGRESS_TOKEN_KEY`, on the gateway's host only    | `secret`       |
| The Daytona API key              | `SANDBOX_DAYTONA_API_KEY`, on the server only             | `secret`       |
| Egress audit entries             | the `EgressAuditSink` driver                              | `confidential` |

## Trust boundaries

1. The tenant's code to the WASM runtime (QuickJS or Pyodide) inside a child process.
2. The child process to the host over IPC (results, logs, fetch relays).
3. The host's proxy to the internet, for allowed origins only.
4. A tenant container sandbox (tenant agent work: processes, files, a preview port) to the provider's VM boundary.
5. The container sandbox to the egress gateway, its only network path, authenticated per task.
6. The egress gateway to the internet, for the task's allow-list only, with credentials added at the gateway.

## Threats and controls

| Threat                                               | Control today                                                                                                                                 | Open work                                  |
| ---------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------ |
| Code reaches the host's memory, files or environment | The code runs in QuickJS-WASM or Pyodide with only ECMAScript built-ins, `console.log` and `fetch`; no module loader, files or process access | Run the pool under an OS sandbox (STA-307) |
| One run reads another run's state                    | One `Sandbox` run at a time per process; a Python run is its process's last, since one interpreter cannot keep runs apart                     | —                                          |
| An infinite loop or memory bomb starves the host     | `time`, `memoryBytes` and output limits per run; a run past its time by `graceMs` has its process killed and replaced                         | —                                          |
| A process that hangs at start blocks the queue       | A process not serving within `startupMs` is killed and replaced; the queued run is refused                                                    | —                                          |
| Code calls internal hosts or exfiltrates data        | `fetch` only to the run's `allowedOrigins`, else rejected at once; allowed calls go through the host's audited `SandboxFetchProxy`            | —                                          |
| Code returns something that is not data              | Output must have a JSON form, else `sandbox_code_failed`                                                                                      | —                                          |
| TypeScript tricks the compiler into generating code  | `compileTypeScriptStep` only erases types and refuses `enum`, `namespace` and parameter properties                                            | —                                          |

## Container sandboxes and the egress gateway (ADR 0543)

| Threat                                                   | Control today                                                                                                                                                                                                                     | Open work                                                                                                                                                                                                                                                                                     |
| -------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Agent code escapes its container to the host             | Production drivers isolate each sandbox at the VM level (Cloudflare Containers, Daytona); Docker shares the kernel and is for local runs and CI only; `none` is the default                                                       | A self-hosted VM-isolated driver for on-prem (decision 9)                                                                                                                                                                                                                                     |
| A sandbox reaches the network directly                   | `requireEgressProxy` refuses a spec without the gateway; each driver fences its own way (Docker `--internal` network, Daytona `networkAllowList`, Cloudflare no internet)                                                         | Run `host.no-direct-network` in the Workers tier against Cloudflare                                                                                                                                                                                                                           |
| A sandbox reaches a private, link-local or metadata host | The floor (`isFloorHost`, plus `sandbox.egress.floorHosts`) is refused whatever the policy says; the proxy resolves names first and refuses one that resolves to the floor; a `CONNECT` tunnel connects to the address it checked | A plain-HTTP request is sent by `fetch`, which resolves the name again, so an allowed name that re-resolves to the floor between the check and the send (DNS rebinding) is stopped only by the gateway's network having no route to a private range: pin the checked address on that path too |
| A sandbox calls a host the task did not allow            | Deny by default: only hosts on the task's `EgressPolicy` allow-list; redirects come back through the gateway, never followed                                                                                                      | —                                                                                                                                                                                                                                                                                             |
| A credential leaks into the sandbox                      | Credentials are read from `EgressCredentialSource` and set at the gateway; a credentialed host is upgraded to HTTPS there; the gateway's headers replace the sandbox's own; proxy headers are dropped                             | —                                                                                                                                                                                                                                                                                             |
| One task uses another task's egress policy               | The proxy requires `Proxy-Authorization` with the task reference and its HMAC token under `SANDBOX_EGRESS_TOKEN_KEY`; it refuses to start without the key                                                                         | —                                                                                                                                                                                                                                                                                             |
| One tenant reads or restores another tenant's sandbox    | Every driver checks the owner (a label, a marker, a key prefix) on every call; another tenant's ref is `sandbox_host_not_found`; the conformance suite tests it                                                                   | —                                                                                                                                                                                                                                                                                             |
| Egress goes unaudited, or the audit leaks data           | One `EgressAuditEntry` per request, written before the answer; an audit write that fails refuses the request; no body, query, header or credential in an entry or a log line                                                      | —                                                                                                                                                                                                                                                                                             |
| A response or a run exhausts the gateway                 | `maxResponseBytes` and `timeoutMs` per request; `exec` runs under `timeout -s KILL` and the client is killed too                                                                                                                  | Size classes and plan caps as settings rows (decision 6)                                                                                                                                                                                                                                      |
