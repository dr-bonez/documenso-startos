import { FileHelper, smtpShape, z } from '@start9labs/start-sdk'
import { sdk } from '../sdk'

const shape = z
  .object({
    postgresPassword: z.string().optional().catch(undefined),
    nextauthSecret: z.string().optional().catch(undefined),
    encryptionKey: z.string().optional().catch(undefined),
    encryptionSecondaryKey: z.string().optional().catch(undefined),
    signingPassphrase: z.string().optional().catch(undefined),
    webappUrl: z.string().optional().catch(undefined),
    smtp: smtpShape,
    disableSignup: z.boolean().optional().catch(undefined),
    allowedSignupDomains: z.string().optional().catch(undefined),
  })
  .strip()

export const storeJson = FileHelper.json(
  { base: sdk.volumes.startos, subpath: 'store.json' },
  shape,
)
