# @otwdesign/plugin-otp

## 1.3.0

### Minor Changes

- cb847f9: Resetting someone else's two-step sign-in is held to the ceiling on managing users.

  The Edit User section and its **Reset Two-Step Sign-In** button asked only for
  `core.manage_users`. On a site where a plugin gives that to a role below administrator (a shop
  manager), such a user could take the second step off an administrator's account. They now ask
  `core.edit_user` for that user, which OTW CMS 1.13 adds: the viewer's role must allow everything
  the other's does. Administrators reset anyone, as before.

  Needs OTW CMS 1.13 or later.

## 1.2.0

### Minor Changes

- 1f598db: The engine, the code that keeps secrets, the QR code and the admin's screens load on their first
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

## 1.1.0

### Minor Changes

- 190bf7b: A settings page that shows only what applies, a custom HTTP request for any SMS service, and
  WhatsApp. It needs OTW CMS 1.8.

  - **Roles that must use a code** are ticked from the site's own roles, plugins' included. A
    list saved as text by 1.0 is read as it was.
  - **A provider's settings show once it's chosen**, and a channel's section once the channel is
    ticked. Twilio's account shows for whichever of text messages and WhatsApp uses it.
  - **The HTTP request can be your service's own**: `POST` or `GET`, a bearer token or custom
    headers (as many rows as it needs, a value `env:NAME` read from the environment), and a body
    that is JSON, a form, or your own template with `{{to}}` and `{{text}}`, escaped for its
    content type.
  - **WhatsApp**: a new way people set up with their number, sent as an approved authentication
    template through Meta's WhatsApp Cloud API or Twilio, or a provider added to the new
    `otp.whatsapp` registry.
  - **OTP › Status** has a test for each of text messages and WhatsApp, linked from Settings.

  Changed: **Send text messages through** no longer has "Automatic". Choose Twilio, the HTTP
  request, or "A provider another plugin adds"; a site that had saved Automatic now uses Twilio
  until another is chosen.
