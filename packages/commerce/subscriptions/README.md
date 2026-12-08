# @stackra/subscriptions

Stackra subscriptions: recurring plans and prices, the subscription lifecycle (trialing, active, past due, paused, canceled), renewals, dunning with a retry schedule and a grace period, the customer portal session and credit packs, over the SubscriptionGateway port with Stripe and memory drivers

**Tier:** `tier:lib` (`packages/commerce/subscriptions`). Laid out in the programming model v3 (ADR 0294, 0295).

## Entry points

| Import                             | Holds                                                                                                       |
| ---------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| `@stackra/subscriptions`           | `SubscriptionsSettings`, `SubscriptionService`, `CreditService`, `addInterval`, `isSubscriptionEntitled`, the errors, the `payments` and memory drivers |
| `@stackra/subscriptions/contracts` | the `SubscriptionPlans`, `Subscriptions`, `SubscriptionPayments` and `CreditBalances` ports, the words and types |
| `@stackra/subscriptions/node`      | `SubscriptionsModule`; the customer portal's actions and queries, the renewal sweep, credit packs           |
| `@stackra/subscriptions/testing`   | `FakeSubscriptionPayments`                                                                                  |
| `@stackra/subscriptions/assets/*`  | `assets/lang/{en,ar}/subscriptions.json`                                                                    |

## The subscription lifecycle

Plans are prices in the catalogue (`SubscriptionPlans`, data a dashboard edits): an amount per period (`day`,
`week`, `month` or `year` times a count) and optional trial days. Credit packs sit in the same catalogue.

| State        | How it gets there                                                                                 | Access               |
| ------------ | ------------------------------------------------------------------------------------------------- | -------------------- |
| `incomplete` | started without a trial; waiting for the first payment on the hosted page                         | no                   |
| `trialing`   | started on a price with trial days                                                                 | yes                  |
| `active`     | the first payment, a renewal or a recovered retry succeeded                                        | yes                  |
| `past_due`   | a renewal failed (or a trial ended with no saved method); dunning retries it                       | for the grace days   |
| `paused`     | the customer paused it; nothing renews; resuming moves the period's end by the paused time          | no                   |
| `canceled`   | canceled now, at the period's end, or after the last dunning retry failed                          | no                   |

- **Money moves through @stackra/payments.** The `payments` driver of `SubscriptionPayments` opens hosted pages with
  `PaymentService#checkout` (the first payment saves the method) and renews with `PaymentService#charge` as a
  merchant-initiated charge on the saved token. The provider is the Market's payments Connection (Stripe, Tap,
  Moyasar), so nothing here names one. Every renewal has a reference stable per period and attempt
  (`sub_<id>:<period end>:<attempt>`), so a lost answer is looked up, never charged twice.
- **Renewals and dunning.** The host's scheduler calls `subscriptions.subscription.renew` every few minutes. A due
  subscription is charged at its period's end; a paid one starts its next period at the old end. A failed one falls
  `past_due` and is retried on `subscriptions.dunningRetryDays` after the first failure (default `1, 3, 5, 7`); when
  the last retry fails it is canceled. A pending answer is asked again an hour later under the same reference.
- **Plan changes** take effect at the next renewal (no proration): the current period stays as paid.
- **Trials.** A price with trial days starts `trialing` with no payment, once per customer: a customer who had a
  trial before (on any subscription, ended ones included, through `Subscriptions#hasTrialed`) starts `incomplete` and
  pays the first period on the hosted page.
- **A page paid late.** A hosted page opened before the last dunning retry or a cancellation can still be paid; the
  customer was charged, so `paymentSucceeded` activates the canceled subscription for a fresh period.
- **Credit packs.** `subscriptions.credit.purchase` opens a hosted page whose reference names the pack and the buyer
  (`crp_<random>:<pack>:<customer>`). When the payment is confirmed the host calls
  `CreditService#grantPurchase(reference)`, which grants that pack to that customer once per reference with the
  pack's expiry, so nothing a client sends decides what is granted. `CreditService#spend(customer, credits, key)`
  spends a positive whole number of credits once per key from the grants that expire first.

### The customer portal

The portal is the app's own billing page over these calls, so it looks like the app and speaks its languages:
`subscriptions.subscription.list` (the customer's subscriptions with whether each grants access now), `start`,
`change_plan` (from the next renewal, and refused while the first or a past-due payment is owed), `cancel` (at the period's end by default), `resume`, `pay_due` (a past-due period on a hosted page,
with a new card if the customer likes), `subscriptions.credit.purchase` and `subscriptions.credit.balance`. Every
action is the caller's own: another customer's subscription answers not found. The saved token is never returned.

### What the host provides

- A payments Connection per Market with the `tokens` capability (merchant-initiated charges), through
  @stackra/payments.
- Its payments webhook (or `PaymentService#reconcile`) calls `SubscriptionService#paymentSucceeded(id, method)` for a
  subscription's hosted payment and `CreditService#grantPurchase(reference)` for a pack's.
- The scheduler entry that calls `subscriptions.subscription.renew`.
- Durable drivers for `Subscriptions`, `SubscriptionPlans` and `CreditBalances` (the memory drivers keep nothing
  across a restart). `Subscriptions#hasTrialed` reads ended subscriptions too.

### Settings (dashboard)

| Setting                          | Default      | What it does                                                                  |
| -------------------------------- | ------------ | ----------------------------------------------------------------------------- |
| `subscriptions.dunningRetryDays` | `1, 3, 5, 7` | Days after the first failed renewal on which payment is retried.             |
| `subscriptions.graceDays`        | 7            | Days a past-due customer keeps access while payment is retried.              |

## Tasks

| Task            | Command                                         |
| --------------- | ----------------------------------------------- |
| `build`         | `tsdown`                                        |
| `typecheck`     | `tsc --noEmit`                                  |
| `lint`          | `oxlint .`                                      |
| `test`          | `vitest run`                                    |
| `test:coverage` | `vitest run --coverage` (shared gate: 80/80/70) |
| `format`        | `oxfmt --write .`                               |
| `format:check`  | `oxfmt --check .`                               |
| `clean`         | `rm -rf dist coverage .turbo`                   |

Run one with `pnpm turbo run <task> --filter=@stackra/subscriptions`.
