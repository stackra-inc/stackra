---
"@stackra/integrations": minor
---

Add the dev-tool connector contracts to `@stackra/integrations/contracts` (STA-3551): `SourceControlConnector`
(repositories, branches, commits written through the host's API with an expected head, pull requests, comments and
verified webhooks) and `IssueTrackerConnector` (projects, incremental issue lists, create, update and comment, verified
webhooks), with their record, page and event types and the `PullRequestState`, `SourceControlEventKind`,
`TrackedIssueState` and `IssueTrackerEventKind` words. `ConnectorKind` gains `source_control` and `issue_tracker`,
`IntegrationCategory` gains the `developer_tools` shelf, and `ConnectorGateway` gains `sourceControl()` and
`issueTracker()`, so a GitHub sync or a two-way board can change provider without new code.
