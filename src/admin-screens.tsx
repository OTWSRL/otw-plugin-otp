import { FormButton, FormField, FormTable, Notice } from '@otwdesign/admin-ui'
import { ActionError, ForbiddenError, type PluginContext, type User } from '@otwdesign/sdk'
import { normalizePhone } from './addresses'
import { internalsOf } from './index'
import { APP, KEY_ENV, type OwnAction } from './names'
import { TwoStepSection } from './section'

function field(form: FormData, name: string): string {
  const value = form.get(name)
  return typeof value === 'string' ? value : ''
}

/** "an app and Email", for a sentence about the ways someone has. */
export function listWays(labels: readonly string[]): string {
  if (labels.length <= 1) return labels[0] ?? ''
  return `${labels.slice(0, -1).join(', ')} and ${labels.at(-1)}`
}

/**
 * The admin's screens and actions, bound to the site: each person's own two-step sign-in on their
 * Profile, an administrator's reset on Edit User, and the Status page. Loaded the first time one
 * of them is shown or posted to, never when the server starts and never for another screen.
 */
export async function bind(cms: PluginContext) {
  const service = cms.services.get('otp')
  const { policy, smsProvider, whatsAppProvider, ...lazy } = internalsOf(service)
  const [engine, key] = await Promise.all([lazy.engine(), lazy.key()])
  /** A way as a sentence names it: "an authenticator app", "email", "text message". */
  const label = (method: string) =>
    method === APP
      ? 'an authenticator app'
      : (service.channels().find((way) => way.id === method)?.label ?? method).toLowerCase()

  /** What a person does to their own two-step sign-in; each returns what to tell them, if anything. */
  const own: Record<OwnAction, (user: User, form: FormData) => Promise<string | void>> = {
    'start-app': async (user) => engine.startApp(user),
    'confirm-app': async (user, form) => {
      await engine.confirmApp(user, field(form, 'code'))
      return 'Your authenticator app is set up: you’ll be asked for its code when you sign in.'
    },
    'start-channel': async (user, form) => {
      const sent = await engine.startChannel(user, field(form, 'channel'), field(form, 'to'))
      return `We sent a code to ${sent.to}.`
    },
    'confirm-channel': async (user, form) => {
      const channel = field(form, 'channel')
      await engine.confirmChannel(user, channel, field(form, 'code'))
      return `Codes by ${label(channel)} are on: you’ll be sent one when you sign in.`
    },
    'cancel-setup': async (user, form) => engine.cancelSetup(user, field(form, 'method')),
    'remove-way': async (user, form) => {
      const method = field(form, 'method')
      await engine.remove(user, method, field(form, 'password'))
      return method === APP
        ? 'Your authenticator app was removed.'
        : `Codes by ${label(method)} were turned off.`
    },
    'new-backup-codes': async (user) => {
      await engine.newBackupCodes(user)
      return 'New backup codes were made. The old ones no longer work.'
    },
    'dismiss-backup-codes': async (user) => engine.dismissBackupCodes(user),
    'forget-devices': async (user) => {
      await engine.forgetDevices(user.id)
      return 'Every browser will ask for a code again.'
    },
  }

  const loadStatus = async () => ({
    stats: await engine.stats(),
    channels: service.channels(),
    policy: policy(),
    // Which provider each channel's messages go through now, by channel.
    providers: {
      sms: smsProvider()?.label ?? null,
      whatsapp: whatsAppProvider()?.label ?? null,
    } as Record<string, string | null>,
  })

  return {
    own,

    /** A person's own two-step sign-in, on their Profile. */
    profile: async (user: User) => (
      <TwoStepSection
        overview={await engine.overview(user)}
        action={(name) => cms.admin.actionUrl(name)}
        look="admin"
      />
    ),

    /** Someone else's, on Edit User, for whoever may manage users. */
    userSection: async (target: User) => {
      const { methods, backupCodes } = await service.status(target.id)
      const who = target.name || target.email
      return (
        <>
          <h2>Two-step sign-in</h2>
          <FormTable>
            <FormField
              label="Status"
              description={
                methods.length > 0
                  ? `Reset it if ${who} has lost their phone and their backup codes: they then sign in with their password alone, and can set it up again.`
                  : undefined
              }
            >
              {methods.length === 0 ? (
                <p>
                  {policy().requiredRoles.has(target.role)
                    ? `${who} hasn’t set up a way of their own; their role’s codes go to their email address.`
                    : `${who} hasn’t set it up.`}
                </p>
              ) : (
                <>
                  <p>
                    On, with {listWays(methods.map(label))}. {backupCodes} backup{' '}
                    {backupCodes === 1 ? 'code' : 'codes'} left.
                  </p>
                  <FormButton
                    action={cms.admin.actionUrl('reset-user')}
                    fields={{ user: target.id }}
                  >
                    Reset Two-Step Sign-In
                  </FormButton>
                </>
              )}
            </FormField>
          </FormTable>
        </>
      )
    },

    resetUser: async (form: FormData, by: User) => {
      const target = await cms.users.get(field(form, 'user'))
      if (!target) throw new ActionError('That user no longer exists.')
      // The form is only shown to someone who may change this user; the post is held to the same.
      if (!cms.auth.can(by, 'core.edit_user', target)) throw new ForbiddenError()
      await engine.reset(target.id)
      return { notice: `Two-step sign-in was reset for ${target.name || target.email}.` }
    },

    status: {
      load: loadStatus,
      component: ({
        data: { stats, channels, policy: rules, providers },
      }: {
        data: Awaited<ReturnType<typeof loadStatus>>
      }) => {
        const roles = [...rules.requiredRoles]
        return (
          <>
            {rules.disabled && (
              <Notice type="warning">
                <p>
                  <code>OTP_DISABLED</code> is set on the server: nobody is asked for a code. Remove
                  it once you’re back in.
                </p>
              </Notice>
            )}
            {key.problem && (
              <Notice type="error">
                <p>{key.problem}, so it isn’t used.</p>
              </Notice>
            )}
            <p>
              After a correct password, people who have set up two-step sign-in are asked for a
              code. <a href={cms.admin.url('/settings')}>Settings</a>
            </p>
            <FormTable>
              <FormField label="People using it">
                {stats.people === 0
                  ? 'No one yet'
                  : `${stats.people}: ${
                      Object.entries(stats.byMethod)
                        .map(([method, people]) => `${people} with ${label(method)}`)
                        .join(', ') || '—'
                    }`}
              </FormField>
              <FormField
                label="Must use it"
                description="People with these roles get codes by email until they set up a way of their own."
              >
                {roles.length > 0 ? roles.join(', ') : 'No role: each person decides'}
              </FormField>
              <FormField label="Authenticator app">
                {rules.allowed(APP) ? 'On' : 'Turned off in Settings'}
              </FormField>
              {channels.map((way) => (
                <FormField key={way.id} label={way.label}>
                  {way.ready
                    ? providers[way.id]
                      ? `Ready, through ${providers[way.id]}`
                      : 'Ready'
                    : !rules.allowed(way.id)
                      ? 'Turned off in Settings'
                      : way.kind === 'email'
                        ? 'Needs a mail plugin, such as Mailer, to send email'
                        : 'Its provider isn’t fully set up: finish it in Settings'}
                </FormField>
              ))}
              <FormField
                label="App secrets"
                description={
                  key.encrypted
                    ? undefined
                    : `Set ${KEY_ENV} on the server, to 32 or more random characters, and new secrets are encrypted with it. Keep it: without it they can’t be read.`
                }
              >
                {key.encrypted
                  ? `Encrypted with ${KEY_ENV}`
                  : 'Stored as they are: a copy of the database could make codes'}
              </FormField>
            </FormTable>

            {channels
              .filter((way) => way.kind === 'phone' && rules.allowed(way.id))
              .map((way) => (
                <section key={way.id} id={`test-${way.id}`}>
                  <h2>Send a test by {way.label}</h2>
                  <form method="post" action={cms.admin.actionUrl('test-message')}>
                    <input type="hidden" name="channel" value={way.id} />
                    <FormTable>
                      <FormField
                        label="Mobile number"
                        htmlFor={`otp-test-${way.id}`}
                        description={`With its country code. It’s sent the code 123456 through your ${way.label} provider.`}
                      >
                        <input
                          id={`otp-test-${way.id}`}
                          name="to"
                          type="tel"
                          className="regular-text"
                          autoComplete="tel"
                          placeholder="+39 333 123 4567"
                          required
                        />
                      </FormField>
                    </FormTable>
                    <p className="submit">
                      <button type="submit" className="button">
                        Send Test by {way.label}
                      </button>
                    </p>
                  </form>
                </section>
              ))}

            <h2>Locked out?</h2>
            <p>
              Another administrator can reset someone’s two-step sign-in from Users, on that
              person’s Edit User screen. If no one can sign in, set <code>OTP_DISABLED=true</code>{' '}
              on the server and restart it: nobody is asked for a code until it’s removed.
            </p>
          </>
        )
      },
    },

    testMessage: async (form: FormData) => {
      const way = cms.registries
        .get('otp.channels')
        .list()
        .find((channel) => channel.id === field(form, 'channel') && channel.kind === 'phone')
      if (!way || !policy().allowed(way.id)) throw new ActionError('That way isn’t turned on.')
      const to = normalizePhone(field(form, 'to'))
      if (!to) {
        throw new ActionError('Enter the number with its country code, such as +39 333 123 4567.')
      }
      if (!way.ready()) {
        throw new ActionError(
          `${way.label} has no provider that is fully set up. Finish it in Settings.`,
        )
      }
      const site = cms.settings.get('site.title') || 'My Site'
      try {
        await way.send(to, { code: '123456', minutes: 10, site, purpose: 'test' })
      } catch (error) {
        // The provider's own words: which setting is missing, or what the service answered.
        cms.logger.error('OTP: the test message could not be sent', { channel: way.id, error })
        const why = error instanceof Error ? error.message : 'see the server log'
        throw new ActionError(`The ${way.label} test couldn’t be sent: ${why}`)
      }
      return { notice: `A ${way.label} test was accepted for ${to}.` }
    },
  }
}
