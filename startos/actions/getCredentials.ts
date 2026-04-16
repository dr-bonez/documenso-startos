import { sdk } from '../sdk'
import { storeJson } from '../fileModels/store.json'
import { i18n } from '../i18n'

export const getCredentials = sdk.Action.withoutInput(
  // id
  'get-credentials',

  // metadata
  async ({ effects }) => ({
    name: i18n('Get Generated Secrets'),
    description: i18n(
      'View the auto-generated secrets used by Documenso (database password, encryption keys, signing certificate passphrase).',
    ),
    warning: null,
    allowedStatuses: 'any',
    group: null,
    visibility: 'enabled',
  }),

  // the execution function
  async ({ effects }) => {
    const store = await storeJson.read().const(effects)
    if (!store) {
      throw new Error(i18n('Missing required secrets in store.json - reinstall the service to regenerate.'))
    }

    const field = (name: string, value: string) => ({
      type: 'single' as const,
      name,
      description: null,
      value,
      masked: true,
      copyable: true,
      qr: false,
    })

    return {
      version: '1' as const,
      title: i18n('Documenso Secrets'),
      message: i18n(
        'These values are generated on install and injected into Documenso at runtime - you do not need to enter them anywhere.',
      ),
      result: {
        type: 'group' as const,
        value: [
          field(i18n('PostgreSQL password'), store.postgresPassword || ''),
          field(i18n('NextAuth secret'), store.nextauthSecret || ''),
          field(i18n('Encryption key'), store.encryptionKey || ''),
          field(
            i18n('Encryption secondary key'),
            store.encryptionSecondaryKey || '',
          ),
          field(
            i18n('Signing certificate passphrase'),
            store.signingPassphrase || '',
          ),
        ],
      },
    }
  },
)
