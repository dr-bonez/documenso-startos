import { sdk } from '../sdk'
import { storeJson } from '../fileModels/store.json'

const { InputSpec, Value } = sdk

const input = InputSpec.of({
  smtpFromName: Value.text({
    name: 'From name',
    description: 'Display name for outgoing email (e.g. "Documenso").',
    default: 'Documenso',
    required: false,
  }),
  smtpFromAddress: Value.text({
    name: 'From address',
    description: 'Email address used as sender.',
    default: null,
    required: false,
    placeholder: 'noreply@example.com',
  }),
  smtpHost: Value.text({
    name: 'SMTP host',
    description: 'SMTP server hostname.',
    default: null,
    required: false,
    placeholder: 'smtp.example.com',
  }),
  smtpPort: Value.number({
    name: 'SMTP port',
    description: 'SMTP server port (commonly 465 for TLS, 587 for STARTTLS).',
    default: null,
    required: false,
    integer: true,
    min: 1,
    max: 65535,
  }),
  smtpUser: Value.text({
    name: 'SMTP username',
    description: 'SMTP authentication username.',
    default: null,
    required: false,
  }),
  smtpPassword: Value.text({
    name: 'SMTP password',
    description: 'SMTP authentication password.',
    default: null,
    required: false,
    masked: true,
  }),
  smtpSecure: Value.toggle({
    name: 'Use TLS',
    description: 'Connect using implicit TLS (typically port 465).',
    default: false,
  }),
})

export const setSmtp = sdk.Action.withInput(
  'set-smtp',

  async () => ({
    name: 'Configure SMTP',
    description:
      'Configure outbound email for document signing requests and notifications.',
    warning: 'Restart Documenso for changes to take effect.',
    allowedStatuses: 'any',
    group: null,
    visibility: 'enabled',
  }),

  input,

  async ({ effects }) => {
    const s = await storeJson.read().const(effects)
    return {
      smtpFromName: s?.smtpFromName ?? 'Documenso',
      smtpFromAddress: s?.smtpFromAddress ?? '',
      smtpHost: s?.smtpHost ?? '',
      smtpPort: s?.smtpPort ?? null,
      smtpUser: s?.smtpUser ?? '',
      smtpPassword: s?.smtpPassword ?? '',
      smtpSecure: s?.smtpSecure ?? false,
    }
  },

  async ({ effects, input }) => {
    await storeJson.merge(effects, {
      smtpFromName: input.smtpFromName?.trim() || undefined,
      smtpFromAddress: input.smtpFromAddress?.trim() || undefined,
      smtpHost: input.smtpHost?.trim() || undefined,
      smtpPort: input.smtpPort ?? undefined,
      smtpUser: input.smtpUser?.trim() || undefined,
      smtpPassword: input.smtpPassword || undefined,
      smtpSecure: input.smtpSecure,
    })
  },
)
