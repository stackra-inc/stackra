---
"@stackra/gen": patch
---

A generated Fumadocs site meets WCAG AA contrast and names its language switch by what it shows. `app/app.css`
darkens the light-mode muted text (`--color-fd-muted-foreground`, 45.1% to 38%: 5.4:1 or better on every light
background) and replaces the github-light and github-dark code token colours that fall under 4.5:1 on the code block
background with the nearest GitHub shade that passes. On a multi-language site the language switch's accessible name
starts with the language it shows (`English — choose a language`, `العربية — اختر اللغة`), so its visible text is part
of its name (WCAG 2.5.3).
