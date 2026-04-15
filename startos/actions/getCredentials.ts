import { sdk } from '../sdk'
import { storeJson } from '../fileModels/store.json'

export const getCredentials = sdk.Action.withoutInput(
  'get-credentials',

  async ({ effects }) => ({
    name: 'Get Generated Secrets',
    description:
      'View the auto-generated secrets used by Documenso (database, encryption, signing certificate passphrase).',
    warning: null,
    allowedStatuses: 'any',
    group: null,
    visibility: 'enabled',
  }),

  async ({ effects }) => {
    const store = await storeJson.read().const(effects)
    if (!store) throw new Error('Store does not exist')

    const field = (name: string, value: string, masked = true) => ({
      type: 'single' as const,
      name,
      description: null,
      value,
      masked,
      copyable: true,
      qr: false,
    })

    return {
      version: '1' as const,
      title: 'Documenso Secrets',
      message:
        'These values are generated on install. They are injected into Documenso at runtime — you do not need to enter them anywhere.',
      result: {
        type: 'group' as const,
        value: [
          field('PostgreSQL password', store.postgresPassword || ''),
          field('NextAuth secret', store.nextauthSecret || ''),
          field('Encryption key', store.encryptionKey || ''),
          field(
            'Encryption secondary key',
            store.encryptionSecondaryKey || '',
          ),
          field(
            'Signing certificate passphrase',
            store.signingPassphrase || '',
          ),
        ],
      },
    }
  },
)
