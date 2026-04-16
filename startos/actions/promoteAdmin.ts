import { sdk } from '../sdk'
import { storeJson } from '../fileModels/store.json'
import { i18n } from '../i18n'
import { postgresDb, postgresPort, postgresUser } from '../utils'

const { InputSpec, Value } = sdk

const inputSpec = InputSpec.of({
  email: Value.text({
    name: i18n('User email'),
    description: i18n(
      'Email address of an existing Documenso user to promote to the ADMIN role. The user must have already signed up.',
    ),
    default: null,
    required: true,
    placeholder: 'you@example.com',
    patterns: [
      {
        regex: '^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$',
        description: i18n('Must be a valid email address.'),
      },
    ],
  }),
})

// psql skips `:var` substitution with `-c`, so pipe SQL via stdin with `-f -`.
// `:'email'` is client-side escaped by psql - equivalent to a parameterized query.
const SQL = `
  UPDATE "User"
  SET "roles" = (
    SELECT ARRAY(SELECT DISTINCT unnest("roles" || ARRAY['ADMIN']::"Role"[]))
  )
  WHERE lower("email") = lower(:'email')
  RETURNING "email", "roles";
`

export const promoteAdmin = sdk.Action.withInput(
  // id
  'promote-admin',

  // metadata
  async ({ effects }) => ({
    name: i18n('Promote User to Admin'),
    description: i18n(
      'Grant the ADMIN role to an existing user. Use this to make the first admin after signing up, or to add additional admins. Documenso must be running.',
    ),
    warning: i18n(
      'Admins can manage all users, documents, and settings. Only promote users you trust.',
    ),
    allowedStatuses: 'only-running',
    group: null,
    visibility: 'enabled',
  }),

  // form input specification
  inputSpec,

  // optionally pre-fill the input form
  async () => ({ email: '' }),

  // the execution function
  async ({ effects, input }) => {
    const store = await storeJson.read().const(effects)
    if (!store?.postgresPassword) {
      throw new Error(
        i18n('PostgreSQL password not found - reinstall the service.'),
      )
    }

    const res = await sdk.SubContainer.withTemp(
      effects,
      { imageId: 'postgres' },
      sdk.Mounts.of(),
      'promote-admin',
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
            '-A',
            '-t',
            '-f',
            '-',
          ],
          {
            env: { PGPASSWORD: store.postgresPassword },
            input: SQL,
          },
        ),
    )

    const stdout = res.stdout.toString().trim()
    const stderr = res.stderr.toString().trim()

    if (res.exitCode !== 0) {
      return {
        version: '1' as const,
        title: i18n('Failed to promote user'),
        message:
          stderr ||
          i18n('psql exited with code ${code}.', {
            code: String(res.exitCode),
          }),
        result: null,
      }
    }

    if (!stdout) {
      return {
        version: '1' as const,
        title: i18n('User not found'),
        message: i18n(
          'No user with email "${email}" exists. The user must sign up or be created before being promoted.',
          { email: input.email },
        ),
        result: null,
      }
    }

    return {
      version: '1' as const,
      title: i18n('User promoted'),
      message: i18n(
        '${email} now has the ADMIN role. They may need to sign out and back in to see admin features.',
        { email: input.email },
      ),
      result: null,
    }
  },
)
