import { FileHelper, z } from '@start9labs/start-sdk'
import { sdk } from '../sdk'

const shape = z.object({
  postgresPassword: z.string().optional().catch(undefined),
  nextauthSecret: z.string().optional().catch(undefined),
  encryptionKey: z.string().optional().catch(undefined),
  encryptionSecondaryKey: z.string().optional().catch(undefined),
  signingPassphrase: z.string().optional().catch(undefined),
  webappUrl: z.string().optional().catch(undefined),
  smtpFromName: z.string().optional().catch(undefined),
  smtpFromAddress: z.string().optional().catch(undefined),
  smtpHost: z.string().optional().catch(undefined),
  smtpPort: z.number().optional().catch(undefined),
  smtpUser: z.string().optional().catch(undefined),
  smtpPassword: z.string().optional().catch(undefined),
  smtpSecure: z.boolean().optional().catch(undefined),
})

export const storeJson = FileHelper.json(
  { base: sdk.volumes.startos, subpath: 'store.json' },
  shape,
)
