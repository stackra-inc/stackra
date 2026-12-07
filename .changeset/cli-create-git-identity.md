---
"@stackra/cli": patch
---

`stackra create` no longer blames the app's git hooks when the first commit fails because git has no user identity
on the machine (no `user.name` or `user.email`, such as a fresh build box, where git exits 128 with "unable to
auto-detect email address"). It now says git has no identity, and the next steps print
`git config --global user.name "Your Name"` and `git config --global user.email "you@example.com"` before the commit
to run again. The hooks message stays for a commit a hook actually refused (STA-3462).
