---
"@stackra/runway": minor
---

Print the after-cutover checklist of a host or domain move (STA-3688).

- `runway cutover checklist --from <old host> --to <new host> [--env <env>] [--summary <file>]` reads the root
  runway's `providers.oauth` (each external sign-in provider's callback path), the identity seed's redirect and
  post-logout URIs and Sign in with Apple, and every member manifest's webhook-receiving `integrations`, and prints
  each URL once with its old and new form and where to change it, plus the fixed steps: deploy the prep before the
  flip, create DNS early, list both host sets for Turnstile, the Stripe portal return link, and the CSP errors of tabs
  left open. `--summary "$GITHUB_STEP_SUMMARY"` writes it to the run summary too.
- New exports: `cutoverChecklist`, `renderCutoverChecklist`, `CUTOVER_CONSOLES` and the types `CutoverChecklistItem`
  and `CutoverSources`.
- Docs: a new "Moving an app to a new host" runbook that explains `state_not_found` after a move.
