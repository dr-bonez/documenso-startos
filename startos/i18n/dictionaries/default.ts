export const DEFAULT_LANG = 'en_US'

const dict = {
  // main.ts
  'Starting Documenso!': 0,
  Database: 1,
  'Waiting for PostgreSQL to be ready': 2,
  'PostgreSQL is ready': 3,
  'Web Interface': 4,
  'Documenso is ready': 5,
  'Documenso is not ready': 6,
  'Missing required secrets in store.json - reinstall the service to regenerate.': 7,
  'Primary URL is not set. Resolve the "Set Primary URL" task before starting the service.': 8,
  'Failed to generate signing certificate': 9,
  'Generated new Documenso signing certificate': 10,

  // interfaces.ts
  'Web UI': 11,
  'The Documenso web interface for managing signable documents': 12,

  // tasks
  "Choose Documenso's primary URL. Documenso only works when accessed from this exact origin - every other bound URL will break sign-in and signing.": 13,
  "Documenso's previous primary URL is no longer available. Select a new one before starting the service.": 14,

  // setPrimaryUrl action
  'Primary URL': 15,
  'API requests from the browser are made against this URL (not relative paths), so you MUST access Documenso from this exact origin - loading it on any other bound URL will break sign-in, document signing, and every API call.': 16,
  'Set Primary URL': 17,
  'Pick the single public URL Documenso will serve itself on. Documenso uses absolute URLs for all client-side API calls, so this is the only origin from which Documenso will actually work.': 18,
  'Documenso does not support multiple public URLs and does not use relative URLs. If you visit Documenso on any origin other than the one selected here, API calls will fail and you will not be able to sign in or sign documents. Restart the service after changing this.': 19,

  // setSignupPolicy action
  'Disable public signup': 20,
  'When enabled, the /signup page is disabled and new users can only be created by an admin (via the Create / Reset User action or from the admin panel). Enabled by default - turn off to allow public registration.': 21,
  'Allowed signup email domains': 22,
  'Comma-separated list of email domains allowed to sign up (e.g. example.com,acme.org). Leave blank to allow any domain. Ignored if signup is disabled.': 23,
  'Set Signup Policy': 24,
  'Control who can register for an account. Either disable public signup entirely, or restrict it to specific email domains.': 25,
  'Restart Documenso for changes to take effect.': 26,

  // setSmtp action
  'Configure SMTP': 27,
  'Configure outbound email for document signing requests and notifications. Prefer StartOS system SMTP so your credentials are managed once at the OS level; use custom for a service-specific sender.': 28,

  // promoteAdmin action
  'User email': 29,
  'Email address of an existing Documenso user to promote to the ADMIN role. The user must have already signed up.': 30,
  'Must be a valid email address.': 31,
  'Promote User to Admin': 32,
  'Grant the ADMIN role to an existing user. Use this to make the first admin after signing up, or to add additional admins. Documenso must be running.': 33,
  'Admins can manage all users, documents, and settings. Only promote users you trust.': 34,
  'PostgreSQL password not found - reinstall the service.': 35,
  'Failed to promote user': 36,
  'psql exited with code ${code}.': 37,
  'User not found': 38,
  'No user with email "${email}" exists. The user must sign up or be created before being promoted.': 39,
  'User promoted': 40,
  '${email} now has the ADMIN role. They may need to sign out and back in to see admin features.': 41,

  // resetUser action
  Email: 42,
  'Email address for the user. Used to sign in.': 43,
  Password: 44,
  'Password for the user. Will replace any existing password for this email.': 45,
  'Display name': 46,
  'Optional display name. Leave blank to keep existing name.': 47,
  'Create / Reset User': 48,
  'Create a new user or reset the password of an existing one. Grants only the USER role on create; to make someone an admin, run "Promote User to Admin" afterwards. Documenso must be running.': 49,
  'The provided password will overwrite any existing password for this email.': 50,
  'Failed to hash password': 51,
  'Hashing exited with code ${code}.': 52,
  'Unexpected bcrypt output: ${output}': 53,
  'Failed to create user': 54,
  'The Documenso database schema has not been created yet. Wait for the service to finish its first startup (it runs migrations on boot) and try again.': 55,
  'User created': 56,
  'Password reset': 57,
  '${email} was created. If this user should be an admin, run "Promote User to Admin" next.': 58,
  "${email}'s password has been reset. Sign in with the new password.": 59,

  // getCredentials action
  'Get Generated Secrets': 60,
  'View the auto-generated secrets used by Documenso (database password, encryption keys, signing certificate passphrase).': 61,
  'Documenso Secrets': 62,
  'These values are generated on install and injected into Documenso at runtime - you do not need to enter them anywhere.': 63,
  'PostgreSQL password': 64,
  'NextAuth secret': 65,
  'Encryption key': 66,
  'Encryption secondary key': 67,
  'Signing certificate passphrase': 68,
} as const

/**
 * Plumbing. DO NOT EDIT.
 */
export type I18nKey = keyof typeof dict
export type LangDict = Record<(typeof dict)[I18nKey], string>
export default dict
