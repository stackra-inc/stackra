---
"@stackra/ai": minor
---

The assistant server's decision service (ADR 0538 decisions 23 and 24). A run that parks on an approval ends with a
`DecisionRequest` whose token is the run approval id, bound to a hash of the tool, the stored arguments and the
preview, valid for `tools.approvals.ttlSeconds` (900 seconds by default). A press is accepted once, from an accepted
press source, by the asker for an `approval` and only by a named approver other than the asker for a `named_approval`;
inside the write the service re-checks that the run is still parked on that approval, the approval still pending and
the arguments and preview unchanged. An accepted press resumes the run through `AgentRuntime.resume`; a `change` runs
its edit request as the next turn. `AssistantServer.decide` takes presses from other surfaces, and `DecisionPolicy`
lets the host name approvers, previews and undoable actions from its configuration.
