import { defineAdmin } from '@otwdesign/sdk'
import type * as Screens from './admin-screens'
import otp from './index'
import { OWN_ACTIONS } from './names'

const MANAGE = 'otp.manage'
const SMS_ON = { setting: 'otp.method_sms', is: true } as const
const WHATSAPP_ON = { setting: 'otp.method_whatsapp', is: true } as const
/** Every role has it: anyone signed in may set up their own two-step sign-in. */
const OWN = 'core.read'

type Bound = Awaited<ReturnType<typeof Screens.bind>>

/**
 * The admin entry: each person's own two-step sign-in on their Profile, an administrator's reset
 * on Edit User, the Status page and the settings, by name, path and menu only. Next.js loads
 * every route's code when the server starts, the admin's included, so the screens, the engine and
 * the QR code are in a module of their own, loaded the first time one of these is shown or posted
 * to. Nothing here runs on another screen.
 */
export default defineAdmin(otp, (cms) => {
  let bound: Promise<Bound> | undefined
  const screens = () =>
    (bound ??= import('./admin-screens').then(
      (module) => module.bind(cms),
      (error: unknown) => {
        bound = undefined
        throw error
      },
    ))

  // ── A person's own ───────────────────────────────────────────────────────────

  cms.slots.fill('admin.profile', {
    component: async ({ user }) => (await screens()).profile(user),
  })

  for (const name of OWN_ACTIONS) {
    cms.admin.action({
      name,
      capability: OWN,
      handler: async ({ user, form }) => {
        const notice = await (await screens()).own[name](user, form)
        return notice ? { notice } : {}
      },
    })
  }

  // ── Someone else's: Edit User ────────────────────────────────────────────────

  cms.slots.fill('admin.user', {
    // Checked here, so someone who may not change this user never loads the screens for it.
    // `core.edit_user` asks for more than managing users: a role that covers the other's, so a
    // user manager below an administrator can't take the second step off an administrator.
    component: async ({ user, target }) =>
      cms.auth.can(user, 'core.edit_user', target) ? (await screens()).userSection(target) : null,
  })

  cms.admin.action({
    name: 'reset-user',
    capability: 'core.manage_users',
    handler: async ({ form, user }) => (await screens()).resetUser(form, user),
  })

  // ── Status and settings ──────────────────────────────────────────────────────

  cms.admin.page({
    name: 'status',
    path: '/',
    title: 'OTP',
    capability: MANAGE,
    menu: { label: 'Status', order: 10 },
    load: async () => (await screens()).status.load(),
    component: async ({ data }) => (await screens()).status.component({ data }),
  })

  cms.admin.action({
    name: 'test-message',
    capability: MANAGE,
    handler: async ({ form }) => (await screens()).testMessage(form),
  })

  cms.admin.settingsPage({
    name: 'settings',
    path: '/settings',
    title: 'OTP Settings',
    capability: MANAGE,
    menu: { label: 'Settings', parent: 'otp', order: 20 },
  })
  cms.admin.settingsSection({
    name: 'who',
    page: 'otp.settings',
    title: 'Who is asked for a code',
    fields: ['otp.required_roles', 'otp.remember_days'],
  })
  cms.admin.settingsSection({
    name: 'ways',
    page: 'otp.settings',
    title: 'Ways to get a code',
    description: 'What people can set up for themselves, on their Profile and their account page.',
    order: 20,
    fields: [
      'otp.method_app',
      'otp.method_email',
      'otp.method_sms',
      'otp.method_whatsapp',
      'otp.code_minutes',
    ],
  })
  cms.admin.settingsSection({
    name: 'sms',
    page: 'otp.settings',
    title: 'Text messages',
    order: 30,
    fields: [
      'otp.sms_provider',
      'otp.twilio_from',
      'otp.sms_http_url',
      'otp.sms_http_method',
      'otp.sms_http_auth',
      'otp.sms_http_token',
      'otp.sms_http_headers',
      'otp.sms_http_body',
      'otp.sms_http_template',
      'otp.sms_http_content_type',
    ],
    showWhen: SMS_ON,
    link: { label: 'Send a Test Message', url: `${cms.admin.url('/')}#test-sms` },
  })
  cms.admin.settingsSection({
    name: 'whatsapp',
    page: 'otp.settings',
    title: 'WhatsApp',
    order: 40,
    fields: [
      'otp.whatsapp_provider',
      'otp.whatsapp_phone_id',
      'otp.whatsapp_token',
      'otp.whatsapp_template',
      'otp.whatsapp_language',
      'otp.twilio_whatsapp_from',
      'otp.twilio_whatsapp_template',
    ],
    showWhen: WHATSAPP_ON,
    link: { label: 'Send a Test by WhatsApp', url: `${cms.admin.url('/')}#test-whatsapp` },
  })
  cms.admin.settingsSection({
    name: 'twilio',
    page: 'otp.settings',
    title: 'Twilio account',
    description:
      'One account for text messages and WhatsApp alike. Its secrets come from the server’s environment.',
    order: 50,
    fields: [
      'otp.twilio_account_sid',
      'otp.twilio_auth_token',
      'otp.twilio_api_key',
      'otp.twilio_api_secret',
    ],
    // Whichever of the two is on and goes through Twilio.
    showWhen: {
      any: [
        [SMS_ON, { setting: 'otp.sms_provider', is: 'twilio' }],
        [WHATSAPP_ON, { setting: 'otp.whatsapp_provider', is: 'twilio' }],
      ],
    },
  })
  cms.admin.settingsSection({
    name: 'forms',
    page: 'otp.settings',
    title: 'Codes for forms',
    description: 'For the site’s own forms that check an email address or a phone number.',
    order: 60,
    fields: ['otp.hourly_limit'],
  })
})
