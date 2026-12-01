---
"@stackra/repo-checks": minor
---

`stackra check` gains the `approval-concurrency` rule: a workflow with a job in the `production` environment (the
owner's approval, ADR 0468) must not hold a workflow-level concurrency group that does not cancel, because a run
waiting for the approval holds that group and every later run queues behind it until GitHub cancels it. The approval
job holds its own group with `cancel-in-progress: true`, and each job that needs it holds its own group with
`cancel-in-progress: false` (STA-2953).

Compatibility: a repository whose deploy workflow puts a `production` approval job under a workflow-level
non-cancelling group now gets a finding; move the group onto the jobs as the message says.
