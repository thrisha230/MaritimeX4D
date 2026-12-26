# API authentication

Production business endpoints require a database-backed JWT.

For this repository's local development server only, `LOCAL_DEVELOPMENT_AUTH_BYPASS=true`
maps requests originating from the loopback interface to the database user named by
`LOCAL_DEVELOPMENT_AUTH_USERNAME`. This lets Swagger **Try it out** work without repeatedly
copying a token. The configured user must exist, be active, and still receives only its
database-backed RBAC permissions. Configuration validation rejects this bypass in every
environment other than `development`, and non-loopback requests never qualify.

## Swagger UI

1. Open `http://127.0.0.1:8000/docs`.
2. Select **Authorize**.
3. Enter the database username and password. Leave client ID and client secret empty.
4. Select **Authorize**, then close the dialog.

Authorization through the dialog remains available, but is optional on the loopback-only
development server when the local development bypass is enabled.

## Active role switching

`POST /api/v1/auth/switch-role` accepts `{"role": "ROLE_NAME"}` and returns a newly
signed JWT whose `active_role` is used for subsequent permission checks. The requested
role must already be assigned to the user in PostgreSQL; a client cannot grant itself a
new role. The local demo user has the non-administrative roles needed to exercise the UI,
but does not have `ADMIN` or `SUPER_ADMIN`.

Swagger submits the OAuth2 form to `POST /api/v1/auth/token` and automatically adds `Authorization: Bearer <token>` to protected requests. Authorization is retained while the browser tab is open.

## JSON login

Frontend and programmatic clients can continue using `POST /api/v1/auth/login`:

```json
{
  "username": "your-user",
  "password": "your-password"
}
```

The response contains `access_token`, `token_type`, and `expires_in`. Roles are always reloaded from PostgreSQL; client headers cannot grant additional permissions.
