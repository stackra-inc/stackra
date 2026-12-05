---
"@stackra/ai": minor
"@stackra/ui": patch
---

Dictation adapters hardened (review M1, L1, L2 and L3 of STA-3328). `createDeviceSpeechDictation(module, locale)` is
now async and takes the locale: the app's recogniser must report the locale in `getSupportedLocales().installedLocales`
or no adapter is made, and the app pins a module whose `requiresOnDeviceRecognition` is a hard requirement. Both
adapters refuse a session in another locale than the one checked, never open the microphone for a signal already
aborted, and the web one refuses a browser that does not keep `processLocally` set. `VoiceInput`'s transcript mode
returns to idle when its transcriber changes mid-session.
