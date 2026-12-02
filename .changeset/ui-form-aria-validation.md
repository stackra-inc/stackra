---
"@stackra/ui": patch
"@stackra/tenancy": patch
---

The web `Form` now validates through ARIA (`validationBehavior="aria"`) by default, with or without a schema `form`.
Before, only the form given a schema `form` set it, so a form without one kept React Aria's `native` default and every
consumer had to pass `validationBehavior="aria"` itself. **Behaviour change:** a `Form` without `form` no longer
blocks its submit on `isRequired`, `type`, `minLength` or `pattern`. React Aria marks a required field with
`aria-required` only and shows no error for an empty one, so `onSubmit` must check the values itself, or the form
passes `validationBehavior="native"` to keep the browser's own validation. An explicit value always wins over the
default. The native `Form` is unchanged: it is a `View` with no browser validation.

`@stackra/tenancy`: the `MembersPage` invite form and the `OrganizationPage` profile form do not check their values
themselves, so each now passes `validationBehavior="native"` and keeps blocking an empty or malformed submit as before.
