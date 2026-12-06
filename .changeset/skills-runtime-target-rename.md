---
"@stackra/skills": minor
---

Breaking for anyone who names the skill: `backend-gen-and-encore-target` is renamed `backend-gen-and-runtime-target`.
Update any reference to the old name (an assistant's skill list, a `stackra://skills/` URI, a document that links it);
the old name is no longer shipped. The shipped rules and skills now say "the runtime" or "the generated app" where they
named the engine underneath, with the same technical meaning: authors never write the runtime's own imports, app file or
service files in a member, and `stackra gen` writes them into the gitignored `.stackra/` folder. A loader test keeps
the engine's name out of every shipped document.

Upgrade entry: `skills-runtime-target-rename`
