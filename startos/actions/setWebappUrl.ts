import { sdk } from '../sdk'
import { storeJson } from '../fileModels/store.json'

const { InputSpec, Value } = sdk

const input = InputSpec.of({
  webappUrl: Value.text({
    name: 'Public URL',
    description:
      'The full URL where Documenso is reachable (e.g. https://documenso.example.com or your .onion address). Used for auth callbacks and email links. Leave blank to clear.',
    default: null,
    required: false,
    placeholder: 'https://documenso.example.com',
  }),
})

export const setWebappUrl = sdk.Action.withInput(
  'set-webapp-url',

  async () => ({
    name: 'Set Public URL',
    description:
      'Configure the externally-reachable URL for Documenso. Restart the service to apply.',
    warning:
      'Documenso must be restarted for this change to take effect. Existing email links and auth sessions may reference the previous URL.',
    allowedStatuses: 'any',
    group: null,
    visibility: 'enabled',
  }),

  input,

  async ({ effects }) => {
    const store = await storeJson.read().const(effects)
    return {
      webappUrl: store?.webappUrl ?? '',
    }
  },

  async ({ effects, input }) => {
    const trimmed = input.webappUrl?.trim() || undefined
    await storeJson.merge(effects, { webappUrl: trimmed })
  },
)
