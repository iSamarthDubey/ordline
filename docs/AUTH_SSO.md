# Multi-Organization SSO & RBAC

Ordline uses OIDC SSO (Google / Microsoft Entra ID / Sign in with Apple) with opaque, hashed server-side sessions, organization tenancy, and role-based access control. SSO users never store passwords in Ordline.

## Configuration

Copy `infra/.env.example` to `infra/.env` and set:

| Variable | Purpose |
| --- | --- |
| `AUTH_SECRET` | 32+ random bytes signing PKCE `state`/`nonce` cookies (`python3 -c "import secrets; print(secrets.token_urlsafe(48))"`). Required for OIDC login. |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | Google OAuth Web Client credentials. |
| `MICROSOFT_CLIENT_ID` / `MICROSOFT_CLIENT_SECRET` / `MICROSOFT_TENANT` | Entra ID app registration (`common` by default). |
| `APPLE_CLIENT_ID` / `APPLE_TEAM_ID` / `APPLE_KEY_ID` / `APPLE_PRIVATE_KEY` | Apple Services ID, Team ID, Sign in with Apple Key ID, and the `.p8` private key contents. Ordline mints the short-lived ES256 `client_secret` JWT automatically. |
| `WEB_BASE_URL` | Browser-facing base URL where users land after login. |
| `API_BASE_URL` | Browser-facing base URL for OIDC `redirect_uri` (`{API_BASE_URL}/api/v1/auth/callback/{provider}`). |
| `AUTH_COOKIE_SECURE` | `true` behind HTTPS; adds `Secure` to all session cookies. |
| `AUTH_DEV_LOGIN_ENABLED` | `true` only for local E2E when `ENVIRONMENT=development`; ignored otherwise. |

Register these exact redirect URIs with the identity providers:

- `https://your-host/api/v1/auth/callback/google`
- `https://your-host/api/v1/auth/callback/microsoft`
- `https://your-host/api/v1/auth/callback/apple`

### Local TLS

For `HttpOnly; Secure; SameSite=Lax` cookies locally, run the optional Caddy TLS profile:

```bash
AUTH_COOKIE_SECURE=true WEB_BASE_URL=https://localhost:8443 \
API_BASE_URL=https://localhost:8443 \
docker compose -f infra/docker-compose.yml --profile tls up -d --build
```

Caddy uses a locally trusted internal CA (`tls internal`); accept the local certificate in your browser once. HSTS is emitted on all responses.

### Activate SSO (step by step)

Use HTTPS on a single public origin so the OIDC callback cookies land on the same origin as the UI. For local testing use the Caddy TLS profile above (`https://localhost:8443`); for a real deployment put `WEB_BASE_URL` and `API_BASE_URL` on the same HTTPS domain (e.g. `https://ordline.yourfirm.com`).

1. **Google Cloud** (console.cloud.google.com → APIs & Services):
   - **OAuth consent screen** → User Type `External` → fill app name/support email → add your test users while in Testing (or publish for production).
   - **Credentials → Create credentials → OAuth client ID → Web application** → Authorized redirect URI:
     `https://localhost:8443/api/v1/auth/callback/google` (or your real host).
   - Copy the **Client ID** and **Client secret**.
2. **Microsoft Entra ID** (portal.azure.com → Microsoft Entra ID → App registrations → New registration):
   - Supported account types: **Accounts in any organizational directory and personal Microsoft accounts** (`common`) for mixed tenants, or single-tenant with your tenant ID in `MICROSOFT_TENANT`.
   - **Authentication → Add a platform → Web** → Redirect URI:
     `https://localhost:8443/api/v1/auth/callback/microsoft` (or your real host).
   - **Certificates & secrets → New client secret** → copy the **Value** immediately.
   - Copy the **Application (client) ID**.
3. **Apple** (developer.apple.com → Certificates, Identifiers & Profiles):
   - **Identifiers → Services ID** → create a Services ID (e.g. `com.yourfirm.ordline.web`), enable **Sign in with Apple**, and configure the Web domain + Return URL:
     `https://your-host/api/v1/auth/callback/apple`.
   - **Keys → Create a key → Sign in with Apple** → download the `.p8` file and note the **Key ID** and your **Team ID** (top-right of the Apple Developer membership page). Keep the `.p8` file secret.
   - Apple only accepts a **publicly reachable HTTPS domain** (not `localhost` or a self-signed cert), so for local Apple testing expose the TLS stack through a tunnel (e.g. `ngrok http --domain=... https://localhost:8443`) and set `WEB_BASE_URL` / `API_BASE_URL` to that HTTPS hostname. Google and Microsoft work with `https://localhost:8443` directly.
4. **Set credentials** in `infra/.env` (never commit this file):
   ```dotenv
   AUTH_SECRET=<32+ random bytes from: python3 -c "import secrets; print(secrets.token_urlsafe(48))">
   AUTH_COOKIE_SECURE=true
   WEB_BASE_URL=https://localhost:8443
   API_BASE_URL=https://localhost:8443
   AUTH_DEV_LOGIN_ENABLED=false
   GOOGLE_CLIENT_ID=...
   GOOGLE_CLIENT_SECRET=...
   MICROSOFT_CLIENT_ID=...
   MICROSOFT_CLIENT_SECRET=...
   MICROSOFT_TENANT=common
   APPLE_CLIENT_ID=com.yourfirm.ordline.web
   APPLE_TEAM_ID=...
   APPLE_KEY_ID=...
   APPLE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\n...\n-----END PRIVATE KEY-----\n"
   ```
   Only configure the providers you actually want; unconfigured providers are hidden on `/signup`.
5. **Restart** so the API picks up the new settings:
   ```bash
   docker compose -f infra/docker-compose.yml --profile tls up -d --build api web
   ```
6. **Verify**: `GET /api/core/api/v1/auth/providers` should return `configured: true` for the providers you set. Open `/signup` and click **Continue with Google / Microsoft / Apple**.

`/signup` starts the same SSO flow with an optional work-email `login_hint` (Google and Microsoft), explains invitation activation, and offers no password form. On the first successful SSO callback, Ordline either accepts a pending invitation for that verified email or bootstraps a new organization with the user as `owner`. Org creation, member roles, and invitations are then managed from the authenticated workspace.

### Local E2E without OIDC credentials

With `AUTH_DEV_LOGIN_ENABLED=true` and `ENVIRONMENT=development`, `/signup` offers a development-only sign-in form. The first dev user adopts the backfilled `local-dev` organization as `owner` so existing local data remains reachable. This endpoint returns 404 in any non-development environment and should never be enabled in production.

## Authentication flow

1. `GET /api/v1/auth/providers` lists configured providers.
2. `GET /api/v1/auth/login/{provider}` (optional `login_hint` for Google/Microsoft) generates PKCE `S256` verifier/challenge, random `state` and `nonce`, stores an HMAC-signed `HttpOnly` state cookie (`SameSite=Lax`, or `SameSite=None; Secure` for Apple's cross-site `form_post`), and redirects to the provider authorization endpoint. Apple uses `response_mode=form_post` and `scope=openid email name`, and its ES256 `client_secret` JWT is generated on demand from the `.p8` key.
3. `GET` (Google/Microsoft) or `POST` (Apple `form_post`) `/api/v1/auth/callback/{provider}` verifies the signed state, exchanges the authorization code with PKCE, validates the ID token signature via JWKS (`RS256`), `iss`, `aud`, `exp`, `nonce`, and requires a verified email. Apple's first-authorization `user` payload supplies the display name if the ID token has none.
4. Identity resolution maps `(provider, sub)` to a user, accepts pending email invitations, and bootstraps a personal organization with `owner` role if none exists.
5. `POST /api/v1/auth/refresh` rotates both opaque tokens (only SHA-256 hashes are stored) and reissues cookies.
6. `POST /api/v1/auth/logout` revokes the session and clears cookies.

All session endpoints are proxied through the Next.js BFF (`/api/core`), which forwards only `ordline_*` cookies, enforces same-origin checks on writes, preserves multiple `Set-Cookie` headers, and does not attach a shared service token.

## Roles and tenancy

| Role | Read org data | Ingest / draft / sync | Approve or reject vouchers | Invite & manage members |
| --- | --- | --- | --- | --- |
| `owner` | Yes | Yes | Yes | Yes |
| `admin` | Yes | Yes | Yes | Yes |
| `preparer` | Yes | Yes | No | No |
| `reviewer` | Yes | No | Yes | No |

- Every client workspace (`clients.org_id`) belongs to one organization. All workbench API routes require an active session and organization, and any `client_id` in path, query, or JSON body is checked against that organization.
- Sessions bind to an active organization; `POST /api/v1/auth/switch-org` switches only among memberships the user holds.
- `POST /api/v1/auth/organizations` creates a new org with the caller as `owner`.
- `GET/POST /api/v1/auth/members` and `/api/v1/auth/invitations` manage org membership. Invitations are accepted automatically when the invited email signs in via SSO. The last `owner` cannot be demoted or removed.
- Security-relevant actions are recorded in `audit_events` (login, logout, org switch/create, invite, role change, member removal).
- The AI service (`apps/ai`) is called only through the BFF with `AI_SERVICE_TOKEN` and does not hold client/org work product; shared statutory knowledge packs remain org-independent.

## Known boundaries (next hardening steps)

- Break-glass owner recovery and admin-initiated session revocation are not yet exposed in the UI.
- Rate limiting on auth initiation is in-process; use Redis for multi-replica deployments.
- Connector device tokens per client will replace the optional static `API_AUTH_TOKEN` fallback on `/api/v1/connectors/*`.
