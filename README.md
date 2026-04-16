<p align="center">
  <img src="icon.svg" alt="Documenso Logo" width="21%">
</p>

# Documenso on StartOS

> **Upstream docs:** <https://docs.documenso.com/>
>
> Everything not listed in this document should behave the same as upstream
> Documenso. If a feature, setting, or behavior is not mentioned here, the
> upstream documentation is accurate and fully applicable.

[Documenso](https://github.com/documenso/documenso) is an open source alternative to DocuSign. Prepare, sign, and manage documents with a self-hosted signing platform. Supports templated agreements, multi-recipient workflows, and cryptographically signed PDFs using your own signing certificate.

---

## Table of Contents

- [Image and Container Runtime](#image-and-container-runtime)
- [Volume and Data Layout](#volume-and-data-layout)
- [Installation and First-Run Flow](#installation-and-first-run-flow)
- [Configuration Management](#configuration-management)
- [Network Access and Interfaces](#network-access-and-interfaces)
- [Actions (StartOS UI)](#actions-startos-ui)
- [Dependencies](#dependencies)
- [Backups and Restore](#backups-and-restore)
- [Health Checks](#health-checks)
- [Limitations and Differences](#limitations-and-differences)
- [What Is Unchanged from Upstream](#what-is-unchanged-from-upstream)
- [Contributing](#contributing)
- [Quick Reference for AI Consumers](#quick-reference-for-ai-consumers)

---

## Image and Container Runtime

| Property      | Value                                                |
| ------------- | ---------------------------------------------------- |
| Main Image    | `documenso/documenso:v2.8.1` (upstream unmodified)   |
| DB Image      | `postgres:16-alpine` (upstream unmodified)           |
| Architectures | x86_64, aarch64                                      |
| Runtime       | Two containers (Documenso + PostgreSQL)              |

**StartOS runs Documenso with a co-located PostgreSQL database.** Both containers are managed automatically; users do not interact with PostgreSQL directly. Documenso runs the upstream `start.sh` entrypoint, which applies `prisma migrate deploy` on every boot.

---

## Volume and Data Layout

| Volume    | Mount Point        | Purpose                                       |
| --------- | ------------------ | --------------------------------------------- |
| `startos` | —                  | StartOS-managed state (`store.json`)          |
| `db`      | `/var/lib/postgresql` | PostgreSQL data directory                  |
| `main`    | `/opt/documenso`   | Generated PDF signing certificate (`cert.p12`) |

**StartOS-specific files:**

- `store.json` (in `startos` volume) — primary URL, auto-generated secrets (PostgreSQL password, NextAuth secret, encryption keys, signing passphrase), signup policy, SMTP selection
- `cert.p12` (in `main` volume) — self-signed PKCS#12 bundle generated on first boot, used for cryptographic PDF signing

---

## Installation and First-Run Flow

| Step                    | Upstream                                  | StartOS                                                     |
| ----------------------- | ----------------------------------------- | ----------------------------------------------------------- |
| Database setup          | Manual PostgreSQL configuration           | Automatic PostgreSQL provisioning                           |
| Secrets                 | Set `NEXTAUTH_SECRET`, encryption keys by hand | Auto-generated on install                              |
| Signing certificate     | Run `openssl` manually and mount `.p12`   | Self-signed certificate generated on first boot              |
| Primary URL             | Set `NEXT_PUBLIC_WEBAPP_URL` in `.env`    | Select via **critical** "Set Primary URL" task on install    |
| First admin             | Sign up + manually edit DB                | Create via "Create / Reset User" + "Promote User to Admin" actions |
| Database migrations     | `npm run prisma:migrate-deploy`           | Run automatically by upstream entrypoint on every boot       |

**Key differences:**

1. On install, StartOS creates a **critical task** requiring the user to pick a primary URL before the service can run. Documenso bakes this URL into its browser bundle and uses it for every API call, so it is not optional — the service refuses to start until it is set (see [Limitations](#limitations-and-differences)).
2. All required secrets (database password, NextAuth secret, two encryption keys, and signing passphrase) are auto-generated and injected into Documenso at runtime. They can be viewed via the "Get Generated Secrets" action if needed.
3. On first boot, a self-signed PDF signing certificate is created inside the `main` volume at `/opt/documenso/cert.p12`, encrypted with the generated passphrase. Subsequent boots reuse the same certificate.
4. Public signup is **disabled by default**. The first user is created via the "Create / Reset User" action; they are granted the `ADMIN` role via "Promote User to Admin".

---

## Configuration Management

### Environment Variables (Managed by StartOS)

| Variable                                 | Source                                                          |
| ---------------------------------------- | --------------------------------------------------------------- |
| `NEXT_PRIVATE_DATABASE_URL`              | Built from auto-generated PostgreSQL password                   |
| `NEXT_PRIVATE_DIRECT_DATABASE_URL`       | Same as above                                                   |
| `NEXTAUTH_SECRET`                        | Auto-generated (40 chars)                                       |
| `NEXT_PRIVATE_ENCRYPTION_KEY`            | Auto-generated (40 chars)                                       |
| `NEXT_PRIVATE_ENCRYPTION_SECONDARY_KEY`  | Auto-generated (40 chars)                                       |
| `NEXT_PRIVATE_SIGNING_PASSPHRASE`        | Auto-generated (32 chars)                                       |
| `NEXT_PRIVATE_SIGNING_LOCAL_FILE_PATH`   | Fixed: `/opt/documenso/cert.p12`                                |
| `NEXT_PUBLIC_WEBAPP_URL`                 | Set via "Set Primary URL" action                                |
| `NEXT_PRIVATE_INTERNAL_WEBAPP_URL`       | Fixed: `http://localhost:3000`                                  |
| `NEXT_PUBLIC_DISABLE_SIGNUP`             | Set via "Set Signup Policy" action (default `true`)             |
| `NEXT_PRIVATE_ALLOWED_SIGNUP_DOMAINS`    | Set via "Set Signup Policy" action                              |
| `NEXT_PRIVATE_SMTP_*`                    | Set via "Configure SMTP" action (disabled / system / custom)    |
| `NEXT_TELEMETRY_DISABLED`                | Fixed: `1`                                                      |

### Configuration NOT Exposed on StartOS

| Feature                          | Upstream Support                    | StartOS            |
| -------------------------------- | ----------------------------------- | ------------------ |
| External database                | Supported                           | Not available      |
| S3 / cloud document storage      | Supported                           | Not available      |
| Google Cloud HSM signing         | Supported                           | Not available — local `.p12` only |
| Resend / MailChannels transports | Supported                           | Not available — SMTP only |
| OAuth providers (Google, Microsoft, OIDC) | Supported                  | Not configured     |
| Stripe billing                   | Supported (SaaS)                    | Not applicable (self-hosted) |
| Inngest / BullMQ background jobs | Supported                           | Local only         |
| PostHog analytics                | Configurable                        | Not configured     |

---

## Network Access and Interfaces

| Interface | ID   | Type | Port | Protocol | Purpose                  |
| --------- | ---- | ---- | ---- | -------- | ------------------------ |
| Web UI    | `ui` | ui   | 3000 | HTTP     | Documenso web application |

**Access methods (StartOS 0.4.0):**

- LAN IP with unique port
- `<hostname>.local` with unique port
- Tor `.onion` address
- Custom domains (if configured)

> Documenso will only work when accessed through the URL selected in the "Set Primary URL" action. Visiting any other bound URL will break sign-in and document signing. See [Limitations](#limitations-and-differences).

---

## Actions (StartOS UI)

### Create / Reset User

| Property     | Value                                                                 |
| ------------ | --------------------------------------------------------------------- |
| ID           | `reset-user`                                                          |
| Visibility   | Enabled                                                               |
| Availability | Only while running                                                    |
| Purpose      | Create a new user, or reset the password of an existing one           |

**Inputs:** email, password (min 8 chars), optional display name

**Behavior:**

- If the email is unknown, inserts a new user with the `USER` role, `emailVerified = NOW()`, and `disabled = false`.
- If the email exists, resets the password and marks the account verified + enabled. Existing roles are preserved.
- Use "Promote User to Admin" afterwards if the new user should be an admin.

**Implementation:** password is hashed with `@node-rs/bcrypt` at cost 12 (matching upstream) inside a temporary main subcontainer, then upserted via `psql` against the running PostgreSQL daemon.

### Promote User to Admin

| Property     | Value                                                     |
| ------------ | --------------------------------------------------------- |
| ID           | `promote-admin`                                           |
| Visibility   | Enabled                                                   |
| Availability | Only while running                                        |
| Purpose      | Grant the `ADMIN` role to an existing user                |

**Inputs:** email

**Behavior:** appends `ADMIN` to the user's `roles` array via `psql`. Leaves password, `USER` role, and other fields untouched. Returns "User not found" if no row matches.

### Set Primary URL

| Property     | Value                                                                  |
| ------------ | ---------------------------------------------------------------------- |
| ID           | `set-primary-url`                                                      |
| Visibility   | Enabled                                                                |
| Availability | Any status                                                             |
| Purpose      | Pick the single public URL Documenso serves itself on                  |

**Inputs:** dropdown of the service's bound non-local URLs

**Behavior:** writes the selected URL to `store.json.webappUrl`. Restart to apply. A critical task is created on install and any time the stored URL is no longer available (e.g. an onion regenerated).

### Set Signup Policy

| Property     | Value                                                              |
| ------------ | ------------------------------------------------------------------ |
| ID           | `set-signup-policy`                                                |
| Visibility   | Enabled                                                            |
| Availability | Any status                                                         |
| Purpose      | Control who can register                                           |

**Inputs:** `disableSignup` toggle (default `true`), optional `allowedSignupDomains` (comma-separated)

**Behavior:** sets `NEXT_PUBLIC_DISABLE_SIGNUP` and `NEXT_PRIVATE_ALLOWED_SIGNUP_DOMAINS`. Restart to apply. Public signup is disabled by default; turn off the toggle to allow self-registration.

### Configure SMTP

| Property     | Value                                                              |
| ------------ | ------------------------------------------------------------------ |
| ID           | `set-smtp`                                                         |
| Visibility   | Enabled                                                            |
| Availability | Any status                                                         |
| Purpose      | Enable outbound email for signing requests and notifications       |

**Options (standard SDK SMTP composite):**

- **Disabled** — No email sending
- **System SMTP** — Use the StartOS system SMTP server (with optional per-service `from` override)
- **Custom** — Enter your own SMTP host, port, credentials, and security mode (TLS / STARTTLS)

### Get Generated Secrets

| Property     | Value                                                                  |
| ------------ | ---------------------------------------------------------------------- |
| ID           | `get-credentials`                                                      |
| Visibility   | Enabled                                                                |
| Availability | Any status                                                             |
| Purpose      | View the auto-generated PostgreSQL password, NextAuth secret, encryption keys, and signing passphrase |

These values are injected into Documenso at runtime and do not need to be entered anywhere.

---

## Dependencies

None. Documenso runs with its own co-located PostgreSQL database.

---

## Backups and Restore

**Database:** captured via `pg_dump` / restored via `pg_restore` (not raw volume copy).

**Volumes backed up via rsync:**

- `startos` volume — `store.json` (secrets, primary URL, SMTP selection, signup policy)
- `main` volume — signing certificate (`cert.p12`)

**NOT included in backup:**

- `db` volume — not rsynced directly; the database is captured via `pg_dump`

**Restore behavior:**

- All users, documents, templates, and signature history are restored
- The signing certificate is restored in place, so previously-signed PDFs continue to verify against it
- Secrets and primary URL in `store.json` are restored verbatim

---

## Health Checks

| Check         | Daemon    | Method                                                         | Grace Period |
| ------------- | --------- | -------------------------------------------------------------- | ------------ |
| Database      | postgres  | `pg_isready` against 127.0.0.1                                 | —            |
| Web Interface | documenso | Port listening (3000)                                          | 120 seconds  |

**Startup sequence:**

1. `postgres` daemon — PostgreSQL bound to 127.0.0.1 only
2. `documenso` daemon (requires `postgres`) — runs upstream `start.sh`, which performs `prisma migrate deploy` and then launches the Remix server

**Messages:**

- Postgres loading: "Waiting for PostgreSQL to be ready"
- Postgres success: "PostgreSQL is ready"
- Documenso success: "Documenso is ready"
- Documenso error: "Documenso is not ready"

---

## Limitations and Differences

1. **No riscv64 support** — only x86_64 and aarch64 are published.
2. **Single public URL only** — Documenso bakes `NEXT_PUBLIC_WEBAPP_URL` into its browser bundle and makes absolute-URL API calls to it. Visiting the service on any bound URL other than the one selected in "Set Primary URL" will break sign-in and signing. This is an upstream limitation, not a packaging choice.
3. **Public signup disabled by default** — use "Create / Reset User" + "Promote User to Admin" to bootstrap the first admin, or enable signup via "Set Signup Policy".
4. **Self-signed signing certificate** — a passphrase-encrypted PKCS#12 certificate is generated on first boot. Documents signed with it will verify but will not be trusted by third parties out of the box. To use a CA-issued certificate, replace `/opt/documenso/cert.p12` in the `main` volume and keep the generated passphrase (or run the StartOS-packaged service without one and mount your own — this is not wired through an action yet).
5. **Local signing transport only** — Google Cloud HSM signing is not wired up.
6. **SMTP transport only** — Resend and MailChannels transports are not exposed; use the system SMTP pattern or custom SMTP via the action.
7. **No external database** — cannot connect to remote PostgreSQL servers.
8. **No S3 / cloud document storage** — attachments and documents live in the database.
9. **No OAuth / OIDC providers** — email + password only.
10. **Telemetry disabled** — `NEXT_TELEMETRY_DISABLED` is forced to `1`.

---

## What Is Unchanged from Upstream

- Document preparation, templates, and multi-recipient signing flows
- Cryptographic PDF signing with the provisioned certificate
- Email-link signing for external recipients (requires SMTP)
- Prisma migrations on boot (runs `prisma migrate deploy` via upstream entrypoint)
- The full Documenso admin panel and settings UI
- Webhooks and API tokens
- Team and organisation management
- Folder organisation and envelope workflows
- Document audit logs and security audit logs
- PDF upload, preview, and download
- Signature placement and field types
- Complete REST/tRPC APIs

---

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) for build instructions and development workflow.

---

## Quick Reference for AI Consumers

```yaml
package_id: documenso
images:
  main: documenso/documenso:v2.8.1
  postgres: postgres:16-alpine
architectures: [x86_64, aarch64]
volumes:
  startos: store.json
  db: /var/lib/postgresql
  main: /opt/documenso (cert.p12)
ports:
  ui: 3000
dependencies: none
forced_config:
  NEXT_PRIVATE_INTERNAL_WEBAPP_URL: http://localhost:3000
  NEXT_PRIVATE_SIGNING_LOCAL_FILE_PATH: /opt/documenso/cert.p12
  NEXT_TELEMETRY_DISABLED: '1'
  postgres listen_addresses: 127.0.0.1
auto_generated_secrets:
  - postgresPassword (22 chars)
  - nextauthSecret (40 chars)
  - encryptionKey (40 chars)
  - encryptionSecondaryKey (40 chars)
  - signingPassphrase (32 chars)
startos_managed_config:
  - webappUrl (via set-primary-url action, critical task on install)
  - disableSignup (via set-signup-policy action, default true)
  - allowedSignupDomains (via set-signup-policy action)
  - smtp (via set-smtp action, disabled | system | custom)
actions:
  - reset-user (enabled, only-running)
  - promote-admin (enabled, only-running)
  - set-primary-url (enabled, any)
  - set-signup-policy (enabled, any)
  - set-smtp (enabled, any)
  - get-credentials (enabled, any)
startup_sequence:
  - postgres (daemon, listen_addresses=127.0.0.1)
  - documenso (daemon, requires postgres; upstream start.sh runs prisma migrate deploy then launches Remix)
  - cert.p12 generated synchronously in main.ts before daemons start, if missing
health_checks:
  - postgres: pg_isready (Database)
  - documenso: port 3000 listening (Web Interface, 120s grace)
backup_strategy: pg_dump (db) + volume rsync (startos, main)
not_available:
  - External database connections
  - S3 / cloud document storage
  - Google Cloud HSM signing
  - Resend / MailChannels SMTP transports
  - OAuth / OIDC providers
  - Stripe billing
  - PostHog analytics
  - Public signup (disabled by default)
  - Telemetry
upstream_limitations:
  - Single public URL (NEXT_PUBLIC_WEBAPP_URL) baked into browser bundle; service only works from that exact origin
```
