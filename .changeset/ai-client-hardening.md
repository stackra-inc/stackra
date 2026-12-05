---
"@stackra/ai": minor
---

The assistant client, hardened after review (ADR 0538 amendment of 2026-12-05). The SSE fallback starts after two
failed socket attempts, counted from the transports' own `attempt` notices. A new thread learns its id from `ready` and
resumes by id; opening another thread, or close code 4410, starts the `seq` gate over and tells `onReset` listeners. One
refused chunk is skipped instead of resynced forever; resyncs back off, the backoff resets only once a message applies,
and five failed attempts in a row show an error. The socket takes a single-use `ticket` and subprotocols, so no token
sits in the URL. SSE reads CRLF framing, caps its buffer, and reports a failed POST as a `refused` naming the message. A
pressed decision is sent once, expired decisions are dropped, and a refusal naming another message leaves the current
turn alone. `toChatTransport` holds chunks that arrive with no request open and serves them through
`reconnectToStream` (`onOrphan`), and its streams stop listening when cancelled.
