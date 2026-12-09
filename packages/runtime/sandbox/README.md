<!--
Stackra file contract:
Purpose: the consumer guide of @stackra/sandbox: what it exports, how to run a JavaScript, Python or TypeScript code step, the process pool, the network rules, the tenant container sandboxes (SandboxHost) and the egress gateway.
Boundary: documentation only; packages/runtime/sandbox.
Runtime: none (Markdown)
Governing contract: ADR 0154; ADR 0434; ADR 0543; STA-1332; STA-3538; STA-3539.
-->

# @stackra/sandbox

Stackra sandbox: the `Sandbox` service that runs one code step of a tenant's automation in QuickJS-WASM, the only place
tenant code runs (ADR 0154), the `SandboxPool` that runs steps in child processes (JavaScript, and Python in Pyodide),
and the `SandboxFetchProxy` port every `fetch` goes through. Since ADR 0543, also the `SandboxHost` port for tenant
container sandboxes (agent work: commands, files, ports, snapshots) and the egress gateway every outbound call of a
sandbox or code step passes.

**Tier:** `tier:lib` (`packages/runtime/sandbox`). Entries `.`, `./contracts`, `./node`, `./worker` and `./testing`.
Depends on `@stackra/contracts`, `@stackra/container`, `@stackra/config`, `@stackra/validation`, `@stackra/errors`,
`zod`, `quickjs-emscripten` and `pyodide` (loaded only by a pool process that gets a Python step).

## What is here

| Symbol                                                             | Entry         | Use                                                                          |
| ------------------------------------------------------------------ | ------------- | ---------------------------------------------------------------------------- |
| `Sandbox`                                                          | `.`           | `run({ code, input, limits, allowedOrigins, reference })` gives the output   |
| `SandboxCodeFailedError`                                           | `.`           | `sandbox_code_failed` (412): the code did not compile, threw, or is not JSON |
| `SandboxLimitExceededError`                                        | `.`           | `sandbox_limit_exceeded` (412): `limit` is `time`, `memory` or `output`      |
| `SandboxRequest`, `SandboxLimits`, `SandboxLimit`, `SandboxResult` | `.`           | the run's input, its bounds and what it gives back                           |
| `SandboxLanguage`                                                  | `.`           | `javascript` (default) or `python` (pool only)                               |
| `SandboxFetchProxy`                                                | `./contracts` | the audited egress the host binds; the only network a run has                |
| `SandboxFetchRequest`, `SandboxFetchResponse`                      | `./contracts` | what the proxy receives and answers                                          |
| `SandboxPool`, `SandboxPoolOptions`                                | `./node`      | runs in a fixed pool of child processes, fetches relayed to the host's proxy |
| `serveSandboxChild`                                                | `./node`      | the body of a pool process                                                   |
| `compileTypeScriptStep`                                            | `./node`      | a TypeScript step's types erased, once, when the step is saved               |
| `SandboxHost`                                                      | `./contracts` | tenant container sandboxes: create, exec, files, expose, snapshot, destroy   |
| `EgressPolicySource`, `EgressCredentialSource`, `EgressAuditSink`  | `./contracts` | the egress gateway's allow-list, credentials and audit                       |
| `SandboxConfig`                                                    | `.`           | which drivers run (`sandbox.host`, …), the providers and the gateway limits  |
| `EgressGateway`                                                    | `.`           | floor, allow-list, credentials outside the sandbox, one audit entry each     |
| `NoneSandboxHostDriver`, `MemorySandboxHostDriver`                 | `.`           | `none` (default: refuses) and `memory` (unit tests)                          |
| `EgressGatewaySandboxFetchProxyDriver`                                    | `.`           | `egress_gateway`: a code step's `fetch` through the gateway                  |
| `egressProxyUrl`, `egressProxyToken`                               | `.`           | the per-task proxy URL a `SandboxSpec.egressProxy` carries                   |
| `DockerSandboxHostDriver`, `DaytonaSandboxHostDriver`              | `./node`      | `docker` (local runs and CI) and `daytona` (managed fallback)                |
| `serveEgressProxy`                                                 | `./node`      | the gateway as the HTTP forward proxy sandboxes use                          |
| `CloudflareContainersSandboxHostDriver`                            | `./worker`    | `cloudflare_containers`: production on the Workers target                    |
| `runSandboxHostConformance`                                        | `./testing`   | the conformance suite every `SandboxHost` driver passes                      |

## Running a code step

```ts
import { Duration } from "@stackra/contracts";
import type { Sandbox } from "@stackra/sandbox";

const { output, logs, codeMs } = await this.sandbox.run({
  code: step.code, // the body of `async function (input) { ... }`
  input: run.results.previous,
  limits: {
    time: Duration.seconds(plan.codeSeconds),
    memoryBytes: plan.codeMemoryBytes,
    outputBytes: plan.codeOutputBytes,
  },
  allowedOrigins: settings.automationOrigins,
  reference: ctx.stepKey,
});
```

- **Code**: the body of an async function of `input`; what it returns is the output. JavaScript only: a TypeScript
  step is compiled to JavaScript before it is stored.
- **JSON in and out**: `input` is any JSON value; the returned value must have a JSON form (`undefined` gives `null`).
  It is read with the guest's own `JSON.stringify`, taken before the code runs, so replacing it changes nothing.
- **Guest globals**: the ECMAScript built-ins, `console.log` (each line comes back in `logs`) and `fetch`. No
  filesystem, process, module loader or timers. Each run gets a new QuickJS runtime, disposed when it ends.
- **Limits are data**: `time` (wall time, waits on `fetch` included), `memoryBytes` (the runtime's heap; deep
  recursion counts as memory) and `outputBytes` (the result's JSON and every logged line together). The caller reads
  them from the tenant's plan; this package holds no tier values.
- **Metering**: every run reports `codeMs`, in the result or in either refusal's details. The caller records it as
  `automation.code_ms` (ADR 0154 decision 8).

## Process isolation

```ts
pool.open({ size: settings.sandboxProcesses, graceMs: settings.sandboxGraceMs }); // deployment settings
const result = await pool.run(request); // same request, result and refusals as Sandbox.run
await pool.close();
```

`SandboxPool` keeps `size` child processes, each running one `Sandbox` run at a time, and queues the rest (a Python
run is a process's last, see below). A guest `fetch` is relayed back over IPC to the `SandboxFetchProxy` bound in the
host, so egress stays audited in one place. A run that outlives its time limit by `graceMs`, counted from when its process says it serves (start-up is never charged
to a run), has its process killed (`sandbox_limit_exceeded`, limit `time`); a process that dies mid-run refuses that
run only (`sandbox_code_failed`) and is replaced (ADR 0434). A new process that has not said it serves within
`startupMs` (a deployment setting, 30 seconds when absent) is killed and replaced, and the run queued on it is refused
(`sandbox_code_failed`, `The sandbox process did not start within <n> ms`).

## Python steps

```ts
const { output, logs, codeMs } = await pool.run({
  ...request,
  language: "python",
  code: step.code,
});
```

- **Code**: the body of `async def step(input)`; what it returns is the output (`None` gives `null`). It is wrapped
  as a syntax tree, so strings and line numbers stay as the tenant wrote them. `print` lines come back in `logs`;
  `await fetch(url, {"method", "headers", "body"})` gives a dict `{status, headers, body}` through the same allow-list
  and proxy. Only the Python standard library is there; no package is installed and no host file is mounted.
- **Only in the pool**: `Sandbox.run` refuses `language: "python"`. A process loads Pyodide (once, taking seconds) when
  its first Python request arrives and then says it serves again; the run's clock starts there, so the load is never
  charged to the run. Until then `startupMs` bounds the load: a process that does not load it in time is killed and
  the run refused (`sandbox_code_failed`, `The Python engine did not load within <n> ms`).
- **One run per process**: one interpreter cannot keep runs apart (shared modules and builtins), and Pyodide's FFI can
  reach the process's JavaScript, so the process is the boundary. After a Python run the pool replaces the process.
  Processes start with an empty environment, the pool checks every relayed fetch's origin again, uses the run's own
  `reference` for the audit, and lets a process restart its run's clock only once. A host can tighten a process
  further with Node's permission flags through `execArgv`, and should give the pool's processes no direct egress.
- **Same limits**: `time` stops a step while it awaits; a loop that never awaits is stopped by the pool's watchdog at
  the limit plus `graceMs`. `memoryBytes` bounds the growth of WebAssembly memory during the run (`MemoryError` and
  `RecursionError` are `memory` too). `outputBytes` counts the result's JSON and every printed line. A raise, a syntax
  error, or a result with no strict JSON form (`NaN`, a set) is `sandbox_code_failed` with `Type: message`.

## TypeScript steps

`compileTypeScriptStep(source)` erases the types of a step body with Node's own type stripping and keeps every position,
so a failure still points at what the tenant wrote. Store both texts and run the JavaScript. TypeScript that needs code
generated (`enum`, `namespace`, parameter properties) is refused.

## Network

`fetch(url, { method, headers, body })` in the code resolves to a plain `{ status, headers, body }` (the body as text).
The URL's origin must be in the run's `allowedOrigins`, else the call rejects at once with
`fetch: <origin> is not an allowed origin`. An allowed request goes to the `SandboxFetchProxy` the host binds, with the
run's `reference` for the audit and an `AbortSignal` that fires when the run ends first. A proxy rejection reaches the
code as a rejected `fetch`.

## Tenant container sandboxes

ADR 0543 lets an agent acting for a tenant run its work in a container sandbox: clone, install, build, test, serve a
preview. The `SandboxHost` port does it: `create(spec)` from a pinned image and a size class in the tenant's region,
`exec` with streamed output, an exit code and a time limit, `readFile`, `writeFile` and `listFiles`, `expose(port)` (an
upstream address for the platform's proxy, never shown to a user), `snapshot` and `restore`, and `destroy`. One sandbox
per task; another tenant's sandbox or snapshot is always `sandbox_host_not_found`.

Which provider runs is Runway configuration, `sandbox.host`:

| Driver                  | Entry      | Where                                                                                         |
| ----------------------- | ---------- | --------------------------------------------------------------------------------------------- |
| `none` (default)        | `.`        | refuses every call with `sandbox_host_unavailable`; on-prem and air-gapped installs keep it  |
| `memory`                | `.`        | unit tests only                                                                               |
| `docker`                | `./node`   | local runs, the conformance suite and CI; needs an `--internal` network (`sandbox.docker`)   |
| `daytona`               | `./node`   | the managed fallback; `SANDBOX_DAYTONA_API_KEY`, `sandbox.daytona.egressCidr` and `sandbox.daytona.timeout` (`PT30S` per control call; an `exec` waits its command's limit plus 30 s); no snapshots |
| `cloudflare_containers` | `./worker` | production on Workers; the Sandbox SDK's class bound as `SANDBOX`, an R2 bucket for snapshots |

Every driver passes `runSandboxHostConformance` from `./testing` (the Daytona driver documents `host.snapshot` as
skipped). Size classes, idle stops, the longest life, snapshot retention and how many sandboxes a tenant may run are
settings rows and plan data, not config (ADR 0543 decision 6); metering and the audit of each call are the caller's.

## Egress gateway

A tenant sandbox has no direct network. `SandboxSpec.egressProxy` is required, and `egressProxyUrl(gateway, task, key)`
builds it: the gateway's address with the task reference and an HMAC token (`SANDBOX_EGRESS_TOKEN_KEY`) as user info.
`serveEgressProxy` (`./node`) runs the gateway as the HTTP forward proxy the sandbox's `HTTP_PROXY` and `HTTPS_PROXY`
point at. For each request, `EgressGateway`:

- refuses the platform floor whatever the policy says: loopback, private, carrier-grade NAT, link-local and cloud
  metadata addresses, multicast and reserved ranges, IPv4 inside IPv6, `localhost`, `*.local`, `*.internal`, and the
  deployment's `sandbox.egress.floorHosts` (its control plane); the proxy also refuses a name that resolves there;
- refuses a host not on the task's `EgressPolicy.allow` (exact names or `*.` subdomain wildcards; deny by default);
- sets the credential of a host the policy names, from `EgressCredentialSource`, over the sandbox's own headers. A
  sandbox calls a credentialed host over plain HTTP through the proxy (`git config url."http://github.com/".insteadOf
  "https://github.com/"`) and the gateway starts TLS, so the secret never enters the sandbox. A `CONNECT` tunnel is
  checked and audited but carries TLS end to end, so it gets no credential;
- returns redirects instead of following them, caps the response at `sandbox.egress.maxResponseBytes` and the time at
  `sandbox.egress.timeoutMs` (through `outboundFetch` for the wait for the response headers, and what is left of it
  for the body; a request is sent once, and a timeout is `request_timed_out`, audited like any upstream failure);
- writes one `EgressAuditEntry` per request, allowed or denied (tenant, task, sandbox, actor and the human it acts for,
  host, method, path without the query, status, bytes, duration; never a body, query, header or credential). A failed
  audit write fails the request.

The same gateway backs the code step: `sandbox.fetchProxy` is `egress_gateway` by default, so a step's `fetch` is checked
against the policy its run reference names (`EgressPolicySource`; none means denied). The policy, credential and audit
ports default to `memory` (nothing registered denies everything), `none` (no credential) and `log` (one
`sandbox_egress` log line per entry).

The gateway cannot see DNS for a `fetch` it sends itself: the deployment runs it in a network with no route to a private
range, so a public name that resolves to one goes nowhere.
