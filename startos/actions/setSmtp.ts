import { smtpPrefill } from '@start9labs/start-sdk'
import { sdk } from '../sdk'
import { storeJson } from '../fileModels/store.json'
import { i18n } from '../i18n'

const { InputSpec } = sdk

const inputSpec = InputSpec.of({
  smtp: sdk.inputSpecConstants.smtpInputSpec,
})

export const setSmtp = sdk.Action.withInput(
  // id
  'set-smtp',

  // metadata
  async ({ effects }) => ({
    name: i18n('Configure SMTP'),
    description: i18n(
      'Configure outbound email for document signing requests and notifications. Prefer StartOS system SMTP so your credentials are managed once at the OS level; use custom for a service-specific sender.',
    ),
    warning: i18n('Restart Documenso for changes to take effect.'),
    allowedStatuses: 'any',
    group: null,
    visibility: 'enabled',
  }),

  // form input specification
  inputSpec,

  // optionally pre-fill the input form
  async ({ effects }) => ({
    smtp: smtpPrefill(await storeJson.read((s) => s.smtp).once()),
  }),

  // the execution function
  async ({ effects, input }) => {
    await storeJson.merge(effects, { smtp: input.smtp })
  },
)
