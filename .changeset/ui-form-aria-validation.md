---
"@stackra/ui": minor
"@stackra/tenancy": patch
---

The web `Form` now validates through ARIA (`validationBehavior="aria"`) by default, with or without a schema `form`.
Before, only the form given a schema `form` set it, so a form without one kept React Aria's `native` default and every
consumer had to pass `validationBehavior="aria"` itself.

**Behaviour change for a `Form` without a schema handle (`form`):** before this release the browser blocked its
submit when a field was empty but `isRequired`, or broke its `type`, `minLength` or `pattern`, and showed the
browser's own message. Now the submit goes through: React Aria marks a required field with `aria-required` only and
shows no error for an empty one, so `onSubmit` receives the empty or malformed values. To keep the old behaviour, pass
`validationBehavior="native"` to that `Form`; otherwise check the values in `onSubmit`. An explicit value always wins
over the default. A `Form` with a schema handle already validated through ARIA and is unchanged. The native `Form` is
unchanged: it is a `View` with no browser validation.

`@stackra/tenancy`: the `MembersPage` invite form and the `OrganizationPage` profile form do not check their values
themselves, so each now passes `validationBehavior="native"` and keeps blocking an empty or malformed submit as before.
