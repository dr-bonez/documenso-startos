import { sdk } from '../sdk'
import { storeJson } from '../fileModels/store.json'
import { i18n } from '../i18n'

const { InputSpec, Value } = sdk

const inputSpec = InputSpec.of({
  disableSignup: Value.toggle({
    name: i18n('Disable public signup'),
    description: i18n(
      'When enabled, the /signup page is disabled and new users can only be created by an admin (via the Create / Reset User action or from the admin panel). Enabled by default - turn off to allow public registration.',
    ),
    default: true,
  }),
  allowedSignupDomains: Value.text({
    name: i18n('Allowed signup email domains'),
    description: i18n(
      'Comma-separated list of email domains allowed to sign up (e.g. example.com,acme.org). Leave blank to allow any domain. Ignored if signup is disabled.',
    ),
    default: null,
    required: false,
    placeholder: 'example.com,acme.org',
  }),
})

export const setSignupPolicy = sdk.Action.withInput(
  // id
  'set-signup-policy',

  // metadata
  async ({ effects }) => ({
    name: i18n('Set Signup Policy'),
    description: i18n(
      'Control who can register for an account. Either disable public signup entirely, or restrict it to specific email domains.',
    ),
    warning: i18n('Restart Documenso for changes to take effect.'),
    allowedStatuses: 'any',
    group: null,
    visibility: 'enabled',
  }),

  // form input specification
  inputSpec,

  // optionally pre-fill the input form
  async ({ effects }) => {
    const s = await storeJson.read().const(effects)
    return {
      disableSignup: s?.disableSignup ?? true,
      allowedSignupDomains: s?.allowedSignupDomains ?? '',
    }
  },

  // the execution function
  async ({ effects, input }) => {
    const domains = input.allowedSignupDomains
      ?.split(',')
      .map((d) => d.trim())
      .filter(Boolean)
      .join(',')
    await storeJson.merge(effects, {
      disableSignup: input.disableSignup,
      allowedSignupDomains: domains || undefined,
    })
  },
)
