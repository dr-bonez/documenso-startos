import { T } from '@start9labs/start-sdk'
import { storeJson } from './fileModels/store.json'
import { i18n } from './i18n'
import { sdk } from './sdk'
import {
  certMountpoint,
  certPath,
  postgresDb,
  postgresPort,
  postgresUser,
  uiPort,
} from './utils'

// Split an RFC 5322 `Name <addr@host>` string into name + address parts, so
// Documenso's separate NEXT_PRIVATE_SMTP_FROM_NAME / _FROM_ADDRESS vars can be
// populated from the SDK's single `from` field.
function splitFrom(from: string): { name: string; address: string } {
  const m = from.match(/^\s*(.*?)\s*<(.+?)>\s*$/)
  if (m) return { name: m[1] || 'Documenso', address: m[2] }
  return { name: 'Documenso', address: from.trim() }
}

function smtpEnv(smtp: T.SmtpValue): Record<string, string> {
  const { name, address } = splitFrom(smtp.from)
  const env: Record<string, string> = {
    NEXT_PRIVATE_SMTP_TRANSPORT: 'smtp-auth',
    NEXT_PRIVATE_SMTP_HOST: smtp.host,
    NEXT_PRIVATE_SMTP_PORT: String(smtp.port),
    NEXT_PRIVATE_SMTP_USERNAME: smtp.username,
    NEXT_PRIVATE_SMTP_FROM_NAME: name,
    NEXT_PRIVATE_SMTP_FROM_ADDRESS: address,
    NEXT_PRIVATE_SMTP_SECURE: smtp.security === 'tls' ? 'true' : 'false',
  }
  if (smtp.password) env.NEXT_PRIVATE_SMTP_PASSWORD = smtp.password
  return env
}

export const main = sdk.setupMain(async ({ effects }) => {
  console.info(i18n('Starting Documenso!'))

  const store = await storeJson.read().const(effects)
  if (
    !store?.postgresPassword ||
    !store.nextauthSecret ||
    !store.encryptionKey ||
    !store.encryptionSecondaryKey ||
    !store.signingPassphrase
  ) {
    throw new Error(
      i18n(
        'Missing required secrets in store.json - reinstall the service to regenerate.',
      ),
    )
  }

  // The "Set Primary URL" critical task blocks startup until webappUrl is
  // set. If it's still missing, fail loudly rather than serving Documenso on
  // localhost where browsers cannot reach it.
  if (!store.webappUrl) {
    throw new Error(
      i18n(
        'Primary URL is not set. Resolve the "Set Primary URL" task before starting the service.',
      ),
    )
  }

  // Resolve SMTP credentials via the canonical SDK pattern: system SMTP
  // reads from the OS-wide config (with an optional per-service `from`
  // override); custom uses the smtpInputSpec union verbatim. `.const()`
  // ensures the service restarts if the OS SMTP config changes.
  let smtpCredentials: T.SmtpValue | null = null
  if (store.smtp.selection === 'system') {
    smtpCredentials = await sdk.getSystemSmtp(effects).const()
    const customFrom = store.smtp.value.customFrom
    if (smtpCredentials && customFrom) smtpCredentials.from = customFrom
  } else if (store.smtp.selection === 'custom') {
    smtpCredentials = store.smtp.value as unknown as T.SmtpValue
  }

  const postgresSub = await sdk.SubContainer.of(
    effects,
    { imageId: 'postgres' },
    sdk.Mounts.of().mountVolume({
      volumeId: 'db',
      subpath: null,
      mountpoint: '/var/lib/postgresql',
      readonly: false,
    }),
    'postgres-sub',
  )

  const appSub = await sdk.SubContainer.of(
    effects,
    { imageId: 'main' },
    sdk.Mounts.of().mountVolume({
      volumeId: 'main',
      subpath: null,
      mountpoint: certMountpoint,
      readonly: false,
    }),
    'documenso-sub',
  )

  // Generate a self-signed PDF signing certificate on first launch. The
  // passphrase is passed via env (`-passout env:PASS`) rather than inlined
  // into the shell command, so special characters cannot break the command.
  const certCheck = await appSub.exec([
    'test',
    '-s',
    certPath,
  ])
  if (certCheck.exitCode !== 0) {
    const gen = await appSub.exec(
      [
        'sh',
        '-c',
        [
          `chmod 755 ${certMountpoint}`,
          '&& openssl req -new -x509 -newkey rsa:2048 -sha256',
          '-keyout /tmp/documenso.key -out /tmp/documenso.crt',
          '-days 3650 -nodes -subj "/CN=Documenso"',
          `&& openssl pkcs12 -export -inkey /tmp/documenso.key -in /tmp/documenso.crt -out ${certPath} -passout env:PASS`,
          // World-readable: the .p12 is already passphrase-encrypted, and
          // idmapped volume mounts can make uid-based ownership unreliable
          // across the root-user cert-gen exec vs the nodejs daemon.
          `&& chmod 644 ${certPath}`,
          '&& rm -f /tmp/documenso.key /tmp/documenso.crt',
        ].join(' '),
      ],
      { env: { PASS: store.signingPassphrase }, user: 'root' },
    )
    if (gen.exitCode !== 0) {
      throw new Error(
        `${i18n('Failed to generate signing certificate')}: ${gen.stderr.toString().trim()}`,
      )
    }
    console.info(i18n('Generated new Documenso signing certificate'))
  }

  // Prisma parses the connection URL, so the password must be URL-encoded
  // in case it ever contains characters with special meaning (`@`, `/`, `#`).
  const databaseUrl = `postgresql://${postgresUser}:${encodeURIComponent(store.postgresPassword)}@127.0.0.1:${postgresPort}/${postgresDb}`

  const internalUrl = `http://localhost:${uiPort}`

  return sdk.Daemons.of(effects)
    .addDaemon('postgres', {
      subcontainer: postgresSub,
      exec: {
        command: sdk.useEntrypoint(['-c', 'listen_addresses=127.0.0.1']),
        env: {
          POSTGRES_USER: postgresUser,
          POSTGRES_PASSWORD: store.postgresPassword,
          POSTGRES_DB: postgresDb,
        },
      },
      ready: {
        display: i18n('Database'),
        fn: async () => {
          const { exitCode } = await postgresSub.exec([
            'pg_isready',
            '-U',
            postgresUser,
            '-d',
            postgresDb,
            '-h',
            '127.0.0.1',
          ])
          if (exitCode !== 0) {
            return {
              result: 'loading',
              message: i18n('Waiting for PostgreSQL to be ready'),
            }
          }
          return {
            result: 'success',
            message: i18n('PostgreSQL is ready'),
          }
        },
      },
      requires: [],
    })
    .addDaemon('documenso', {
      subcontainer: appSub,
      exec: {
        command: sdk.useEntrypoint(),
        env: {
          NEXT_PRIVATE_DATABASE_URL: databaseUrl,
          NEXT_PRIVATE_DIRECT_DATABASE_URL: databaseUrl,
          NEXTAUTH_SECRET: store.nextauthSecret,
          NEXT_PRIVATE_ENCRYPTION_KEY: store.encryptionKey,
          NEXT_PRIVATE_ENCRYPTION_SECONDARY_KEY: store.encryptionSecondaryKey,
          NEXT_PUBLIC_WEBAPP_URL: store.webappUrl,
          NEXT_PRIVATE_INTERNAL_WEBAPP_URL: internalUrl,
          // Default to disabled - only an explicit `false` enables public signup.
          ...(store.disableSignup !== false
            ? { NEXT_PUBLIC_DISABLE_SIGNUP: 'true' }
            : {}),
          ...(store.allowedSignupDomains
            ? {
                NEXT_PRIVATE_ALLOWED_SIGNUP_DOMAINS: store.allowedSignupDomains,
              }
            : {}),
          NEXT_PRIVATE_SIGNING_PASSPHRASE: store.signingPassphrase,
          NEXT_PRIVATE_SIGNING_LOCAL_FILE_PATH: certPath,
          ...(smtpCredentials ? smtpEnv(smtpCredentials) : {}),
          NEXT_TELEMETRY_DISABLED: '1',
        },
      },
      ready: {
        display: i18n('Web Interface'),
        gracePeriod: 120000,
        fn: () =>
          sdk.healthCheck.checkPortListening(effects, uiPort, {
            successMessage: i18n('Documenso is ready'),
            errorMessage: i18n('Documenso is not ready'),
          }),
      },
      requires: ['postgres'],
    })
})
