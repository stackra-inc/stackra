---
"@stackra/ui": minor
---

New `IdentityCheckDialog`, "Confirm it's you", on web and native (STA-3799). Before a sensitive action, it asks the person to prove it is them:

- with their passkey, offered first;
- or with a code sent to their email, typed into an `OtpInput` that checks itself once it is full.

If the passkey fails, the code can't be sent, or the code is wrong, the dialog says so. It closes once the person is confirmed, or when they give up.

It confirms in place, so the page and the refused request stay. For a re-authentication through the provider's hosted sign-in, `@stackra/identity`'s `StepUpDialog` stays the part to use.

New `retryAfterStepUp(send, confirm, options)` (from `.`) confirms, then retries. When the server refuses with `step_up_required` (`isStepUpRefusal`), it asks `confirm`, then re-sends the request with the same idempotency key. `useStepUpPrompt()` turns the dialog into that `confirm`.

The words are in all seven languages.
