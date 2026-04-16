import { utils } from '@start9labs/start-sdk'
import { sdk } from '../sdk'
import { storeJson } from '../fileModels/store.json'

const genSecret = (len = 40) =>
  utils.getDefaultString({ charset: 'a-z,A-Z,0-9', len })

export const initializeService = sdk.setupOnInit(async (effects, kind) => {
  if (kind === 'install') {
    await storeJson.merge(effects, {
      postgresPassword: genSecret(22),
      nextauthSecret: genSecret(40),
      encryptionKey: genSecret(40),
      encryptionSecondaryKey: genSecret(40),
      signingPassphrase: genSecret(32),
      disableSignup: true,
      smtp: { selection: 'disabled', value: {} },
    })
  } else {
    await storeJson.merge(effects, {})
  }
})
