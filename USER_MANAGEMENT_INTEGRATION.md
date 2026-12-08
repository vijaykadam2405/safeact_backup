# User management: backend and Vijay's frontend

Implemented: 8 December 2026.

Database update: the local application now runs on PostgreSQL, with all prior
user records retained. See [POSTGRESQL_SETUP.md](POSTGRESQL_SETUP.md) for startup
and backups. Frontend API paths and payloads below are unchanged.

The backend now stores centrally managed users in the existing `app_user` and
`membership` tables. An authorized administrator creates the account through the
API. The new user then signs in through the existing backend login API.

Vijay must connect his Add User form to these endpoints. A successful local
browser registration does not create a backend user. There is no public signup
endpoint, browser-storage import, email invitation or password-recovery flow in
this slice. Demo login can remain a separately identified presentation mode.

## API contract

Use the shared API base URL, currently `http://192.168.20.51:5001` while that
address remains reachable. Send the administrator's bearer token on every
administrative request. Do not embed an administrator token or password in code.

Identity payloads use **snake_case**; camera payloads keep their existing casing.

| Method and path | Behavior |
|---|---|
| `GET /api/v1/user-management/options` | Authorized organisations, sites and assignable role names for the form |
| `GET /api/v1/users?limit=50&cursor=0` | `{items,nextCursor}`; follow every page; optional `is_active=true/false` |
| `POST /api/v1/users` | Create user and initial memberships atomically; 201, Location and ETag |
| `GET /api/v1/users/{id}` | Read user and current quoted ETag |
| `PATCH /api/v1/users/{id}` | Edit email, full_name, password or is_active; requires If-Match |
| `PUT /api/v1/users/{id}/memberships` | Replace the complete membership set; requires If-Match |
| `POST /api/auth/login` | Existing JSON email/password login; returns access_token and token_type |
| `GET /api/auth/me`, `GET /api/sites` | Existing token-authenticated identity and authorized directory |

Fetch options first. Use its actual numeric organisation/site IDs; a frontend
plant slug is not the numeric site ID expected in a membership. An organisation
administrator can operate even if their organisation has no sites yet. This
slice does not add plant creation or manufacture a plant for a new user.

Example create payload (IDs are illustrative; replace them from options):

```json
{
  "email": "new.user@example.com",
  "full_name": "New User",
  "password": "Replace-with-user-initial-password",
  "is_active": true,
  "memberships": [
    {"organisation_id": 1, "site_id": 1, "role": "operator"}
  ]
}
```

The initial password must contain 12–128 characters. Existing seeded passwords
are unaffected. Email is normalized to lowercase and must be unique. The
backend stores an Argon2 password hash. No API response exposes the password,
hash, auth_version or external identity subject.

A successful user record includes `id`, `email`, `full_name`, `is_active`, UTC
`created_at`, `revision` and memberships. Each membership includes
`organisation_id`, `site_id`, `site_slug`, `role` and server-derived permissions.

Example profile update:

```http
PATCH /api/v1/users/17
Authorization: Bearer <administrator access token>
Content-Type: application/json
If-Match: "1"

{"full_name":"Updated Name"}
```

The returned record and ETag are authoritative. Use its new ETag for the next
edit. Missing If-Match returns 428; stale data returns 412. A duplicate email
returns 409. Do not retry a conflicting save using a guessed revision.

Replace memberships using the full desired list:

```json
{"memberships":[{"organisation_id":1,"site_id":1,"role":"supervisor"}]}
```

Omitted old grants are removed. An empty replacement revokes all memberships
while retaining the identity; it does not delete the user. Use activation state
to disable login. Hard deletion is not exposed, preserving references and audit.

## Authorization

- Platform administrators can manage users across organisations and grant any
  supported role.
- Organisation administrators with an organisation-wide grant can create and
  manage identities belonging entirely to their managed organisations. They
  cannot grant platform_admin or alter a global/cross-organisation identity.
  Such identities are hidden from their user directory; a platform administrator
  handles changes to them.
- Plant managers, supervisors, operators and annotators cannot manage users.
- platform_admin and org_admin must use `site_id:null`. Other supported roles
  may be site-scoped, or organisation-wide when deliberately granted with null.
- A referenced site must belong to the specified organisation. Duplicate grants
  are rejected. Email spelling and frontend Admin/User labels grant no access.
- Administrators cannot deactivate themselves or remove their own administrator
  grants through these endpoints.

Password/email changes, activation changes and membership replacements revoke
existing user tokens. The user signs in again. Name-only edits keep sessions.
Deactivation immediately blocks authentication after the updated API is loaded.
No refresh-token endpoint is introduced. Existing pre-upgrade tokens remain valid
until expiry or a protected account change.

## What Vijay implements

1. Configure `VITE_SAFEACT_API_URL` and use the HTTP auth adapter in operational
   mode. Local account data does not migrate automatically.
2. Sign in with a backend administrator account and load administration options.
   Show permission errors; do not switch to local writes after an API failure.
3. Replace local Add User persistence with authenticated `POST /api/v1/users`.
   Map UI fields to this contract and require selection of an approved scope and
   role. Never submit an arbitrary role based on an email or display label.
4. On 201, render the returned record and refresh the server directory. Clear
   password inputs. On failure, display the safe error and requestId.
5. Use the returned user ID and exact ETag for edits and access changes. Keep the
   draft when a 412 conflict requires reloading.
6. Test the new account in a separate browser session: login, me, sites and an
   allowed site operation. A new user should see only their authorized sites.
7. Clear stale session state on a 401 after account or access changes. Token
   persistence/restoration on page reload remains a frontend responsibility.

Creating an operational account requires an existing authorized administrator
session. An unauthenticated local "create my account" screen must be redesigned
or backed by a separately agreed invitation/enrollment flow.

## Database and startup

Migration `003_user_management` adds revision and auth_version to app_user,
case-insensitive email uniqueness, and uniqueness for organisation-wide role
grants. It preserves existing users, hashes and memberships. Duplicate legacy
identities/grants cause a preflight failure before schema changes; they are
never silently merged or deleted. No new application table is added.

The initial user-management migration backed up SQLite under ignored
`platform/.venv/backups/`. After the PostgreSQL cutover, use
`python -m app.local_postgres backup` before future schema upgrades.
Use a versioned DB upgrade, not adoption or seed reset:

```powershell
Set-Location 'D:\safeact\safeact_vision\platform'
.\.venv\Scripts\python.exe -m app.migrate upgrade
.\.venv\Scripts\python.exe -m app.migrate status
.\.venv\Scripts\python.exe -m app.migrate check
```

Stop the current API with Ctrl+C and start one API instance to load the changes:

```powershell
.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 0.0.0.0 --port 5001
```

Then open `http://127.0.0.1:5001/docs`. Swagger Authorize uses an existing backend
administrator email in its username field and that account's password. It does
not create a user. Get options, then POST a user using actual IDs. Test the new
login in a separate session so the administrator token is not overwritten.

Existing CORS and network access must still allow Vijay's browser origin.
Do not upload the local database, .env, password lists or agent tokens to GitHub.
This source change is local until Nishita commits/pushes it herself.

## Validation and limits

Local verification completed on 8 December 2026:

- 72 tests passed; one optional real-RTSP decoding test was skipped.
- The existing local DB is at `003_user_management`. All prior records in its
  26 application tables were preserved, verified against the automatic backup.
  A later PostgreSQL cutover preserved these records again; see its setup guide.
- Updated-code startup, original administrator login, user directory and options
  returned successful responses. No sample user was created in the local DB.
- PostgreSQL migration SQL compiled offline; a live PostgreSQL database was not
  used during the initial user-management slice. Subsequent PostgreSQL migration
  and live database checks are documented in the PostgreSQL setup guide.

SQLite/Alembic emits a warning that expression indexes cannot be reflected by
its schema comparison. The normalized email index was verified separately;
tests confirm that it rejects case variants, and adoption explicitly checks its SQL.

Tests use disposable databases for create/login/persistence, hashing and safe
validation errors, scoped administration, duplicate and cross-site rejection,
ETag conflicts, concurrent edits, deactivation and token revocation. Migration
tests cover original-account preservation and duplicate-data preflight.

This is account administration using initial passwords, not an invitation,
self-service password reset, SSO or MFA implementation. Organisation boundaries
are enforced by the API; the schema's existing membership/site relationship is
retained. Production deployment and load testing remain separate checks.
