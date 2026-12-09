# @stackra/realtime

<!--
Stackra file contract:
Purpose: the package's reader guide: the realtime connection, transports, rooms, fan-out, the venue relay, configuration (`maxBackoff` is a `Duration`, was `maxBackoffSeconds`) and the Workers target on Durable Objects (ADR 0542).
Boundary: documentation only; the code and the ADRs win on any difference.
Runtime: none
Governing contract: ADR 0225; ADR 0346; ADR 0294; ADR 0542; owner D10 2026-10-28 (stackra-223: one RetryPolicy, backoffDelay and Duration).
-->

Stackra realtime: live, data-free refreshes from a service to the sessions allowed to see them. A service
broadcasts an integration event that declares `broadcast: { permission, audience }`. Each session that holds the
permission on the matching channel gets the event's wire name and occurrence id, never its payload, and then
refetches through its own queries.

**Tier:** `tier:lib` (`packages/runtime/realtime`). Entries `.`, `./contracts`, `./node`, `./worker`, `./react` and
`./testing`. Depends
on `@stackra/contracts`, `@stackra/container`, `@stackra/validation`, `@stackra/config`, `@stackra/events`,
`@stackra/transport` and zod. React is an optional peer for `./react`.

## What is here

| Entry         | Symbol                                                                                                | Use                                                                           |
| ------------- | ----------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| `.`           | `RealtimeConfig`, `RealtimeConfig$`, `RealtimeOptions`                                                | key `realtime`: server driver, realms, token lifetime, origin, reconnecting   |
| `.`           | `RealtimeStatus`                                                                                      | `connected`, `connecting`, `disconnected`                                     |
| `.`           | `RealtimeHub`                                                                                         | server channel hub: one-time subscribe tokens, joins, permission fan-out      |
| `.`           | `RealtimeBroadcaster`                                                                                 | server: turns a committed event into a refresh on its derived channel         |
| `.`           | `liveQueryRoutes`, `LiveQueryRefresh`                                                                 | server: the routes of a live (or replica) query's refresh, for gen to wire    |
| `.`           | `MemoryRealtimeDriver`, `SseRealtimeDriver`, `WebSocketRealtimeDriver`                                | the three `RealtimeDriver` drivers (`memory`, `sse`, `websocket`)             |
| `.`           | `RealtimeConnection`                                                                                  | client: one connection, reconnect with backoff, background suspension         |
| `.`           | `WebsocketRealtimeTransportDriver`, `MemoryRealtimeTransportDriver`                                   | the two `RealtimeTransport` drivers (`websocket` with SSE fallback, `memory`) |
| `.`           | `REALTIME_PATH`                                                                                       | `/realtime`, the endpoint the client and the generated raw endpoint share     |
| `.`           | `ProcessRealtimeTokenSealDriver`                                                                      | the default `RealtimeTokenSeal` driver (`process`): tokens stay in the hub    |
| `./node`      | `LanRealtimeLocalRelayDriver`, `ValkeyRealtimeFanoutDriver`                                           | the venue relay on the local network; the Valkey fan-out between instances    |
| `./worker`    | `DurableObjectRealtimeDriver`, `RealtimeRoomObject`, `routeRealtimeUpgrade`                           | Workers: sockets in Durable Objects with hibernation, and the upgrade hook    |
| `./worker`    | `HmacRealtimeTokenSealDriver`                                                                         | Workers: the `hmac` token seal, so any isolate can redeem a token             |
| `./contracts` | `RealtimeDriver`, `RealtimeTransport`, `RealtimeMessage`, `RealtimeSession`, `RealtimeBroadcast`, ... | the two ports and the types they speak                                        |
| `./react`     | `useRealtimeConnection`, `useSubscription`                                                            | the connection's state; a listener for one event class                        |
| `./testing`   | `fakeRealtime`                                                                                        | a `RealtimeFake` connection a test emits events on                            |
| `./testing`   | `runRealtimeDriverConformance`, `REALTIME_CONFORMANCE_PERMISSION`                                     | the shared suite every `RealtimeDriver` driver passes                         |

## Channels and audience

The channel is derived from the event's broadcast, never written by hand:

- `audience: BroadcastAudience.Scope` goes to `tenant.{scopeId}.<module>`, using the occurrence's tenant. It
  reaches every session of that tenant that holds the permission and whose realm is in `channelRealms`.
- `audience: BroadcastAudience.Principal` (the default) goes to `principal.{principalId}.<module>`. The principal is
  the event's own `principalId` field, or else the user the call acted for. It reaches only that principal's
  sessions that hold the permission.

A broadcast whose channel cannot be filled throws. It never falls back to a wider audience.

### Branch sessions (subtree paths)

A session restricted below its tenant (a grant at a branch) carries `scopePath`, set by the server from the verified
call's scope: `hub.issueToken({ principalId, scopeId, scopePath, realm, permissions })`. A broadcast carries the
record's path when the occurrence has a `scopePath` field (a `BelongsToScope` record's event). Such a session then hears
a tenant channel's broadcast only when the record's path is at or below its own, and never a broadcast without a path.
A session without `scopePath` hears its whole tenant. The path rides beside the frame and never reaches the client
(ADR 0225, amendment of 2026-12-09, STA-3980).

## Server

```ts
// the authenticated token endpoint (generated): the session comes from the verified actor
const { token, expiresAt } = hub.issueToken({ principalId, scopeId, realm, permissions });

// the raw endpoint at REALTIME_PATH (generated)
return sseDriver.open(request); // GET with Accept: text/event-stream
webSocketDriver.accept(socket, request.url); // after the runtime upgraded the request

// after the outbox relay, one route per broadcasting event, read from the manifest
await broadcaster.broadcast(record, {
  name: "orders.order.paid.v1",
  module: "orders",
  permission: "orders.order.read",
  audience: BroadcastAudience.Scope,
});
```

A live query (one that declares `cache.invalidateOn`, every `replica:` query among them) refreshes on its own routes,
which `liveQueryRoutes` derives: one per invalidating event, on that event's module channel, under the query's
permission and audience (ADR 0315 decision 1). Gen hands them to the broadcaster after the relay, beside the event
routes. The client's `@stackra/query` refetches the query, or refreshes the replica by its change cursor (ADR 0338
decision 3), when the refresh arrives.

```ts
const routes = liveQueryRoutes({
  permission: "sales.sale.read",
  audience: BroadcastAudience.Scope,
  invalidateOn: [SaleCompleted],
});
for (const route of routes) await broadcaster.broadcast(record, route); // for the events these routes name
```

Tokens are one-time. A connection is closed when its token expires (`subscribeTokenTtl`, 15 minutes by default),
so the client reconnects with a fresh token and the session's permissions are read again.

## Client

```ts
// the realtime context (createApp): after sign-in, and again on a tenant switch
connection.start(() => session.realtimeToken());

// a component or data hook
useSubscription(OrderPaid, () => query.refetch());
const status = useRealtimeConnection()?.status ?? RealtimeStatus.Disconnected;
```

The `websocket` transport opens a socket. When the socket closes before it ever opened, the transport uses a
server-sent-events stream with the same token. With `reconnectOnForeground`, the connection is suspended after
`backgroundGraceSeconds` in the background and reconnects as soon as the app is in the foreground again; the host
calls `connection.background()` and `connection.foreground()`.

## Overriding

```ts
// services/commerce/src/config/realtime.config.ts
export class RealtimeConfig extends BaseRealtimeConfig {
  override channelRealms: Realm[] = [Realm.Staff];
  override subscribeTokenTtl = Duration.minutes(5);
}

// apps/mobile/src/config/realtime.config.ts
export class RealtimeConfig extends BaseRealtimeConfig {
  override reconnectOnForeground = true;
  override backgroundGraceSeconds = 30;
  override maxBackoff = Duration.seconds(60);
}
```

The origin comes from the host's env configuration (`realtimeOrigin` feeds `realtime.origin`).

## Health check

`RealtimeHealthIndicatorDriver` (`.`) is this package's `HealthIndicator` driver, named `realtime`: it publishes a zero member count for the probe room `health:probe` through the `RealtimeFanout`, which every receiver drops. Bind it and
`@stackra/app`'s `/readyz` runs it with the other bound indicators. `health` in this package's config tunes it:

| Field      | Default | Meaning                                                                   |
| ---------- | ------- | ------------------------------------------------------------------------- |
| `timeout`  | `PT2S`  | How long the probe may take before it counts as failed.                   |
| `critical` | `true`  | A failed probe is `down` and fails `/readyz`; `false` reports `degraded`. |

A failed probe never throws; its detail names the error type only.

## Testing

```ts
const realtime = fakeRealtime();
renderRoute(Routes.orders, { realtime });
await act(() => realtime.emit(OrderPaid, { orderId }));
```

The fake is a real `RealtimeConnection`, live by default. `emit` delivers the same data-free refresh the server
would and drops the payload. `fakeRealtime({ status })` starts it at another status, and `stop()` signs it out.

A driver of `RealtimeDriver` proves itself with the shared suite. `make` gives a fresh driver, a way to connect a
subscriber (a session holding `REALTIME_CONFORMANCE_PERMISSION`) and, for `realtime.across-instances`, a second
driver over the same store:

```ts
const results = await runRealtimeDriverConformance(async () => ({ driver, connect, sibling }));
expect(results.flatMap((result) => result.mismatches)).toEqual([]);
```

The cases are `realtime.delivers`, `realtime.channels-apart`, `realtime.closed` and `realtime.across-instances`. The
memory driver and the `durable_object` driver (over an in-memory Durable Object) run it in the unit tier.

## More than one instance

`RealtimeFanout` (`./contracts`) carries broadcasts and room frames between the instances of one service. Config
`realtime.fanout` picks `local` (one instance, the default), `memory` (the same, with a `published` log for tests,
STA-1308) or `valkey` (`ValkeyRealtimeFanoutDriver` in `./node`, over
Valkey pub/sub on `fanoutChannel`, with the `REALTIME_VALKEY_URL` secret). `RealtimeRelay.start()` delivers what any
instance fanned out to this instance's sessions and room members; gen wires `RealtimeRelay.broadcast` in place of the
broadcaster when the fanout is not `local`.

## Rooms (ADR 0346)

A room is a two-way channel per document, in the session's tenant. The room-token endpoint checks the document's view
permission, visibility and the live-collaboration entitlement, then calls `RealtimeRooms.issueToken({ session,
document, mayEdit })`; the raw endpoint at `REALTIME_ROOM_PATH` calls `rooms.accept(socket, request.url)`. Members send
`{ t: "presence" | "awareness" | "update", data }`; the server stamps the sender, relays to the others (and through the
fanout), answers a viewer's `update` with `{ t: "refused", code: "forbidden" }`, and drops a member over a cap with
`room_limit_reached` (`RoomLimitReachedError`, close code 4429). The caps are `realtime.rooms` (members, message bytes,
messages per second, idle seconds). A grant may carry `recheckEdit`: the room asks it before relaying each
`update`, and a `false` answer (or a failed check) refuses that update and every later one with `forbidden`, so a right
revoked mid-session drops the member's next edit (`@stackra/collaboration`'s room-token action sets it).

Where a socket cannot open, the member streams the room instead: the raw endpoint answers a plain GET of
`REALTIME_ROOM_PATH` with `rooms.stream(request)`, a `text/event-stream` of `event: frame` lines (401 for a bad token,
426 for an upgrade, which leaves the token unused, 429 for a full room; a dropped member gets `event: close` with the
code and reason). Every `welcome` carries the membership's publish `key`; a stream member sends through the
`collaboration.room.publish` action, which calls `rooms.publishFrom(key, principalId, message)`. A member on this
instance publishes at once (a refusal is thrown to the action); one on another instance is reached through the fanout
(`room-publish`), and a refusal there goes to the member as a `refused` frame. A key works only for its own principal.

The member cap counts every instance when `rooms.countAcrossInstances` is on (the default): each instance announces
its count on a join (`room-members`) and stamps it on every room frame it fans out, and a count not refreshed for two
idle periods is dropped. It is eventually consistent: two joins on two instances at the same moment can both pass.
Off, each instance counts its own members.

## Venue relay (local network)

`RealtimeLocalRelay` (`./contracts`) keeps the devices of one venue (tills, floor tablets, kitchen displays) exchanging
refreshes while the internet link is down. The `lan` driver (`LanRealtimeLocalRelayDriver`, `./node`) serves it over
node:http:

```ts
const relay = (await localRelay.discover()) ?? (await localRelay.host());
transport.open(relay, handlers); // the websocket transport falls back to the relay's event stream
await fetch(`${relay.origin}${REALTIME_PATH}`, {
  method: "POST",
  headers: { authorization: `Bearer ${relay.token}` },
  body: JSON.stringify(message), // a data-free refresh
});
```

`host()` serves `REALTIME_PATH` on `localRelayPort` and answers `http://<localRelayAddress or the first local IPv4>:port`
with the venue key as the token; `discover()` probes `localRelayPeers` in order with a keyed `HEAD`, waiting
`localRelayProbeMs` for each, and answers null when none answers. Every request needs the venue key, the
`REALTIME_LOCAL_RELAY_KEY` secret. The relay keeps nothing and does not filter channels: every linked device is in the
venue's one scope. Which device hosts, and the peer list, are settings per venue.

## Limits today

- Pub/sub is at most once: a refresh or room frame published while an instance reconnects is lost to it, and the
  cross-instance member count is eventually consistent.
- The generated raw room endpoint (`@stackra/collaboration`'s `RoomController`) serves `rooms.stream(request)`; the
  generated Encore adapter cannot upgrade a socket, so members there use the stream.
- The venue relay finds peers from a configured list; there is no multicast discovery, and the relay does not queue
  messages for a device that is away.
- On Workers (`durable_object`): server-sent events are not served (a plain GET of the realtime paths falls through to
  the route table, and a client whose network blocks sockets cannot connect there); `collaboration.room.publish`
  (`publishFrom`) does not reach a member, because no isolate holds one; a room grant's `recheckEdit` cannot travel in
  a sealed token, so a member's edit right holds until its token expires (keep `subscribeTokenTtl` short where edit
  rights change often); the member cap is exact, because one object holds the whole room; a subscribe token carries
  the session's permissions in its URL, so a session with very many permissions makes a long URL.

## On Cloudflare Workers (ADR 0542)

Select the Workers drivers in the environment's config and set the token key as a Worker secret:

```yaml
# runway.yaml, an environment that sends the service to cloudflare-workers
config:
  realtime:
    driver: durable_object # DurableObjectRealtimeDriver
    tokenSeal: hmac # HmacRealtimeTokenSealDriver; the REALTIME_TOKEN_KEY secret, 32 characters or more
    durableObject: { binding: REALTIME_ROOMS, path: /realtime } # the defaults
```

A Worker isolate keeps no socket, so `RealtimeHub`'s and `RealtimeRooms`' in-process maps are not used there:

- **Tokens.** With `tokenSeal: hmac`, `RealtimeHub.issueToken` and `RealtimeRooms.issueToken` seal the session (and, for
  a room, the document and `mayEdit`) into the token with HMAC-SHA256, so the isolate that redeems it need not be the
  one that issued it. The default `process` seal keeps today's in-process map, so the engine target is unchanged.
  The two settings go together: `driver: durable_object` without `tokenSeal: hmac` (no room object could redeem a
  token), or `hmac` beside an engine driver (which redeems only from the hub's map), fails the boot with a
  `TypeError` that names both settings, instead of refusing every connect with 4401.
- **Upgrades.** The generated Workers entry passes `routeRealtimeUpgrade` as its upgrade hook. For `Upgrade:
  websocket` on `realtime.durableObject.path` (refresh channels) or that path plus `/room` (document rooms) it opens
  the token, checks its kind and expiry, and forwards the upgrade to the `RealtimeRoomObject` that serves it; a bad
  token gets a socket closed with 4401, as on the engine. Any other request is left to the route table.
- **Objects.** `RealtimeRoomObject` (re-exported by the entry and bound by Runway as `REALTIME_ROOMS`) holds sockets
  with the WebSocket hibernation API. A tenant's subscribers share one object (`tenant.<id>`), so one socket hears
  every module's channel; a session without a tenant joins `principal.<id>`. A document room is one object
  (`room:<scope>:<document>`) speaking the same protocol as `RealtimeRooms`: `welcome`, relayed frames, `refused`,
  `left`, the `realtime.rooms` caps and the close codes (`REALTIME_CLOSE`), proven equal by a parity table. The object
  redeems each token id once, keeps presence in socket attachments (and sessions in its storage) across hibernation,
  and closes expired tokens (4001) and idle members (4408) from one alarm.
- **Publishing.** `DurableObjectRealtimeDriver.publish` posts a broadcast to its channel's audience object, which
  delivers it to the sessions that may receive it (the hub's rule, with `realtime.channelRealms`) and answers the
  count. A principal's own channel also reaches that principal's subscribers in their tenant objects, which the
  upgrade hook registered with the principal's object; a tenant object that no longer holds the principal is
  forgotten.

The Workers-only limits are listed under "Limits today". `runRealtimeDriverConformance` (`./testing`) passes on the
`durable_object` driver in the unit tier; the `worker` tier runs `src/worker/__tests__/realtime-room.worker.test.ts` on
workerd once its harness bundles the fixture Worker.
