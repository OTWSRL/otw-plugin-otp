// Names the plugin's parts share, in a module that imports nothing: the entry can name them
// without loading the engine or the code that keeps secrets.

/** The method id of an authenticator app, which isn't a channel. */
export const APP = 'app'
/** What the plugin's own codes are for; a form names its own purpose. */
export const SIGN_IN = 'sign-in'
export const SETUP = 'setup'
/** The environment variable that holds the site's key: any long random string. */
export const KEY_ENV = 'OTP_SECRET_KEY'

/** What a person may do to their own two-step sign-in: the admin's form actions, by name. */
export const OWN_ACTIONS = [
  'start-app',
  'confirm-app',
  'start-channel',
  'confirm-channel',
  'cancel-setup',
  'remove-way',
  'new-backup-codes',
  'dismiss-backup-codes',
  'forget-devices',
] as const
export type OwnAction = (typeof OWN_ACTIONS)[number]
