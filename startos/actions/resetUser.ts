import { sdk } from '../sdk'
import { storeJson } from '../fileModels/store.json'
import { i18n } from '../i18n'
import { postgresDb, postgresPort, postgresUser } from '../utils'

const { InputSpec, Value } = sdk

const inputSpec = InputSpec.of({
  email: Value.text({
    name: i18n('Email'),
    description: i18n('Email address for the user. Used to sign in.'),
    default: null,
    required: true,
    placeholder: 'user@example.com',
    patterns: [
      {
        regex: '^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$',
        description: i18n('Must be a valid email address.'),
      },
    ],
  }),
  password: Value.text({
    name: i18n('Password'),
    description: i18n(
      'Password for the user. Will replace any existing password for this email.',
    ),
    default: null,
    required: true,
    masked: true,
    minLength: 8,
  }),
  name: Value.text({
    name: i18n('Display name'),
    description: i18n(
      'Optional display name. Leave blank to keep existing name.',
    ),
    default: null,
    required: false,
  }),
})

// Upsert a user. Creates a new USER-role account if the email is unknown,
// otherwise resets the password and marks the account verified + enabled.
// Existing roles are preserved on update - use the "Promote User to Admin"
// action separately to grant admin access.
const SQL = `
  INSERT INTO "User" (
    "email", "name", "password", "emailVerified", "roles",
    "identityProvider", "createdAt", "updatedAt", "lastSignedIn"
  ) VALUES (
    lower(:'email'),
    NULLIF(:'name', ''),
    :'pw',
    NOW(),
    ARRAY['USER']::"Role"[],
    'DOCUMENSO',
    NOW(), NOW(), NOW()
  )
  ON CONFLICT ("email") DO UPDATE SET
    "password" = EXCLUDED."password",
    "emailVerified" = COALESCE("User"."emailVerified", EXCLUDED."emailVerified"),
    "name" = COALESCE(NULLIF(EXCLUDED."name", ''), "User"."name"),
    "disabled" = false,
    "updatedAt" = NOW()
  RETURNING
    "email",
    (CASE WHEN xmax = 0 THEN 'created' ELSE 'reset' END) AS outcome;
`

export const resetUser = sdk.Action.withInput(
  // id
  'reset-user',

  // metadata
  async ({ effects }) => ({
    name: i18n('Create / Reset User'),
    description: i18n(
      'Create a new user or reset the password of an existing one. Grants only the USER role on create; to make someone an admin, run "Promote User to Admin" afterwards. Documenso must be running.',
    ),
    warning: i18n(
      'The provided password will overwrite any existing password for this email.',
    ),
    allowedStatuses: 'only-running',
    group: null,
    visibility: 'enabled',
  }),

  // form input specification
  inputSpec,

  // optionally pre-fill the input form
  async () => ({ email: '', password: '', name: '' }),

  // the execution function
  async ({ effects, input }) => {
    const store = await storeJson.read().const(effects)
    if (!store?.postgresPassword) {
      throw new Error(
        i18n('PostgreSQL password not found - reinstall the service.'),
      )
    }

    // 1. Hash the password with @node-rs/bcrypt (cost 12, matching upstream
    //    Documenso) inside a temporary main subcontainer - the image has the
    //    bcrypt module installed at /app/node_modules.
    const hashRes = await sdk.SubContainer.withTemp(
      effects,
      { imageId: 'main' },
      sdk.Mounts.of(),
      'reset-user-hash',
      (sub) =>
        sub.exec(
          [
            'node',
            '-e',
            'require("@node-rs/bcrypt").hash(process.env.PW, 12).then(h => process.stdout.write(h))',
          ],
          { env: { PW: input.password }, cwd: '/app' },
        ),
    )

    if (hashRes.exitCode !== 0) {
      return {
        version: '1' as const,
        title: i18n('Failed to hash password'),
        message:
          hashRes.stderr.toString().trim() ||
          i18n('Hashing exited with code ${code}.', {
            code: String(hashRes.exitCode),
          }),
        result: null,
      }
    }

    const hash = hashRes.stdout.toString().trim()
    if (!hash.startsWith('$2')) {
      return {
        version: '1' as const,
        title: i18n('Failed to hash password'),
        message: i18n('Unexpected bcrypt output: ${output}', {
          output: hash.slice(0, 60),
        }),
        result: null,
      }
    }

    // 2. Upsert via psql against the running postgres daemon. `-f -` + stdin
    //    triggers psql's `:'var'` substitution (client-side escaped, i.e.
    //    equivalent to a parameterized query).
    const sqlRes = await sdk.SubContainer.withTemp(
      effects,
      { imageId: 'postgres' },
      sdk.Mounts.of(),
      'reset-user-sql',
      (sub) =>
        sub.exec(
          [
            'psql',
            '-h',
            '127.0.0.1',
            '-p',
            String(postgresPort),
            '-U',
            postgresUser,
            '-d',
            postgresDb,
            '-v',
            'ON_ERROR_STOP=1',
            '-v',
            `email=${input.email}`,
            '-v',
            `name=${input.name ?? ''}`,
            '-v',
            `pw=${hash}`,
            '-A',
            '-t',
            '-F',
            '|',
            '-f',
            '-',
          ],
          {
            env: { PGPASSWORD: store.postgresPassword },
            input: SQL,
          },
        ),
    )

    const stdout = sqlRes.stdout.toString().trim()
    const stderr = sqlRes.stderr.toString().trim()

    if (sqlRes.exitCode !== 0) {
      const isMissingTable = /relation .*"User".* does not exist/i.test(stderr)
      return {
        version: '1' as const,
        title: i18n('Failed to create user'),
        message: isMissingTable
          ? i18n(
              'The Documenso database schema has not been created yet. Wait for the service to finish its first startup (it runs migrations on boot) and try again.',
            )
          : stderr ||
            i18n('psql exited with code ${code}.', {
              code: String(sqlRes.exitCode),
            }),
        result: null,
      }
    }

    const outcome = stdout.split('|')[1] === 'created' ? 'created' : 'reset'

    return {
      version: '1' as const,
      title:
        outcome === 'created' ? i18n('User created') : i18n('Password reset'),
      message:
        outcome === 'created'
          ? i18n(
              '${email} was created. If this user should be an admin, run "Promote User to Admin" next.',
              { email: input.email },
            )
          : i18n(
              "${email}'s password has been reset. Sign in with the new password.",
              { email: input.email },
            ),
      result: null,
    }
  },
)
