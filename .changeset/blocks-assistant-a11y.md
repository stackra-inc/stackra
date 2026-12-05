---
"@stackra/blocks": minor
---

The assistant's accessibility pass (STA-3317): a streamed answer is no longer read word by word; a polite status says
"<name> answered." once when each answer ends, in seven languages. Tests run axe-core over the open widget (English
and Arabic) and every catalogue block, and check the keyboard path: the launcher opens the panel, focus moves in, and
Escape closes it and gives focus back. `axe-core` joins the `e2e` catalogue for these jsdom checks.
