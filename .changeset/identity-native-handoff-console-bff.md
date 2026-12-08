---
"@stackra/identity": minor
---

Native sign-in handoff and the email-code-only console BFF (STA-3684, STA-3699, lifted from Tanel's phone sign-in).

- `NativeBffService` (`./node`) lets an Expo app sign in with Google, GitHub or any provider through the existing web
  OAuth clients: `login?client=native&challenge=<S256>` binds the app's PKCE challenge, the unchanged callback mints a
  one-time code (hashed at rest in the new `NativeSignInCodes` port, 60 seconds, single use) and redirects only to
  `BffConfig.nativeCallbackUrl`, and `POST exchange { code, verifier }` answers the session cookie and the user. A
  replayed code, a wrong verifier or an expired code is the one `native_sign_in_refused` and ends the session at the
  provider. `exchange` requires the CSRF header (`IdentityConfig.csrfHeader`, 403 without it, the code left unspent),
  so a cross-site form cannot sign a browser in to another account. `nativeCallbackUrl` must be an https Universal Link or App Link (the schema refuses a custom scheme);
  Runway already serves `apple-app-site-association` and `assetlinks.json` for the app's `identity.links` hosts.
  `signInWithProviderNatively` (`./native`) is the app half, and `MemoryNativeSignInCodesDriver` the one-process store.
- `ConsoleBffService` (`./node`) is the operator and staff console's BFF: it refuses a start that selects an external
  provider and a callback whose ID token's `amr` lacks the emailed code (`CONSOLE_SIGN_IN_METHODS`), so a social
  sign-in is refused on the server. It has no setting a stray value could flip.
- `BffService` gains three protected hooks (`admitLogin`, `admitClaims`, `completed`) the two subclasses use; its
  routes and answers are unchanged.
