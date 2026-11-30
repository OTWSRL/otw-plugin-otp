---
'@otwdesign/plugin-otp': minor
---

The engine, the code that keeps secrets, the QR code and the admin's screens load on their first
use, not when the server starts.

A site imports a plugin's entry when it starts, and OTP's entry imported everything: 57 KB of
code on every start, for site pages that never ask for a code. The entry now holds the settings,
the channels and the providers its registries need, 20 KB. The engine (17 KB) loads with the
first sign-in, OTP screen or form's code; the admin's screens with the first Profile, Edit User or
Status page. Memory at start is 0.3 MB more than without the plugin, where it was 0.7 MB.

Nothing changes in what people see or in how codes work. For another plugin: `internalsOf()`
gives `engine()` and `key()` as functions that return promises, where they were values; the `otp`
service, the registries and `<OtpField>` are as they were.

Measured on sites built from npm with OTW CMS 1.11: site pages and the sign-in pages are byte for
byte the same with the plugin and without, and admin screens carry its menu, 0.75 KB (0.15 KB
compressed). A test now keeps the two entries from importing the engine, the secrets or the
screens, and the browser tests check that the admin's other screens ask nothing of it.
