---
"@stackra/ai-voice": patch
---

The bake-off reads each clip's WAV header (`readWav`): the samples go to the drivers without it, and a clip at another
rate, channel count or encoding is refused instead of being scored as noise (review L9 of STA-3330).
