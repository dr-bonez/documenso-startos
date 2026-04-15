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
      'Missing required secrets in store.json — reinstall the service to regenerate.',
    )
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

  // Generate a self-signed signing certificate on first launch.
  // Documenso needs a .p12 file to sign PDFs.
  const certCheck = await appSub.exec([
    'sh',
    '-c',
    `test -s ${certPath} && echo present || echo missing`,
  ])
  if (certCheck.stdout.toString().trim() !== 'present') {
    console.info('Generating self-signed Documenso signing certificate...')
    await appSub.exec([
      'sh',
      '-c',
      [
        `openssl req -new -x509 -newkey rsa:2048 -sha256`,
        `  -keyout /tmp/documenso.key -out /tmp/documenso.crt`,
        `  -days 3650 -nodes -subj "/CN=Documenso"`,
        `&& openssl pkcs12 -export -inkey /tmp/documenso.key -in /tmp/documenso.crt`,
        `  -out ${certPath} -passout pass:${store.signingPassphrase}`,
        `&& rm -f /tmp/documenso.key /tmp/documenso.crt`,
      ].join(' '),
    ])
  }

  const databaseUrl = `postgresql://${postgresUser}:${store.postgresPassword}@127.0.0.1:${postgresPort}/${postgresDb}`

  const webappUrl = store.webappUrl || `http://localhost:${uiPort}`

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
          NEXT_PUBLIC_WEBAPP_URL: webappUrl,
          NEXT_PRIVATE_SIGNING_PASSPHRASE: store.signingPassphrase,
          NEXT_PRIVATE_SIGNING_LOCAL_FILE_PATH: certPath,
          NEXT_PRIVATE_SMTP_FROM_NAME: store.smtpFromName || 'Documenso',
          NEXT_PRIVATE_SMTP_FROM_ADDRESS:
            store.smtpFromAddress || 'noreply@localhost',
          ...(store.smtpHost ? { NEXT_PRIVATE_SMTP_HOST: store.smtpHost } : {}),
          ...(store.smtpPort !== undefined
            ? { NEXT_PRIVATE_SMTP_PORT: String(store.smtpPort) }
            : {}),
          ...(store.smtpUser
            ? { NEXT_PRIVATE_SMTP_USERNAME: store.smtpUser }
            : {}),
          ...(store.smtpPassword
            ? { NEXT_PRIVATE_SMTP_PASSWORD: store.smtpPassword }
            : {}),
          ...(store.smtpSecure !== undefined
            ? { NEXT_PRIVATE_SMTP_SECURE: store.smtpSecure ? 'true' : 'false' }
            : {}),
          NEXT_TELEMETRY_DISABLED: '1',
          PORT: String(uiPort),
          HOSTNAME: '0.0.0.0',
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
