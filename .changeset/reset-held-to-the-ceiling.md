---
'@otwdesign/plugin-otp': minor
---

Resetting someone else's two-step sign-in is held to the ceiling on managing users.

The Edit User section and its **Reset Two-Step Sign-In** button asked only for
`core.manage_users`. On a site where a plugin gives that to a role below administrator (a shop
manager), such a user could take the second step off an administrator's account. They now ask
`core.edit_user` for that user, which OTW CMS 1.13 adds: the viewer's role must allow everything
the other's does. Administrators reset anyone, as before.

Needs OTW CMS 1.13 or later.
