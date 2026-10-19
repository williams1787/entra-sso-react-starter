# Entra SSO React starter

[![CI](https://github.com/williams1787/entra-sso-react-starter/actions/workflows/ci.yml/badge.svg)](https://github.com/williams1787/entra-sso-react-starter/actions/workflows/ci.yml)

**What it is:** a starting point for an internal web app where staff sign in with their
Microsoft 365 account and usually never see a sign-in screen. It's a React front end plus a
small API, each in a hardened container, with access controlled by Entra ID app roles.

**Why I built it:** I've built several in-house apps for an organisation on Microsoft 365. They
all need the same things: silent single sign-on, roles from Entra, an API that checks every
token, and secure hosting. This is that foundation with the organisation-specific parts removed,
so a new app starts secure on day one.

**What it shows:** Entra ID app registrations, OAuth 2.0 / OpenID Connect, MSAL, token validation,
role-based access, container hardening, security headers, automated testing.

---

![The starter app in mock mode, with the role switcher](docs/screenshot.png)

## How sign-in works

```mermaid
sequenceDiagram
    participant B as Browser (React + MSAL)
    participant E as Microsoft Entra ID
    participant N as nginx (web container)
    participant A as API container
    B->>E: ssoSilent(): already signed in to Microsoft 365?
    E-->>B: ID token (name, app roles), with no prompt
    B->>E: acquireTokenSilent(api://.../access_as_user)
    E-->>B: Access token for the API
    B->>N: GET /api/me with Authorization: Bearer
    N->>A: proxied on the internal network only
    A->>A: check signature, issuer, audience, expiry, scope, role
    A-->>B: 200, or 401/403
```

- **Silent SSO:** `ssoSilent()` runs before any sign-in button appears, so someone already in
  Microsoft 365 lands straight in the app.
- **Roles from Entra:** Admin and Staff are Entra *app roles*, assigned to security groups. The UI
  shows or hides pages, and the API enforces the same roles independently.
- **The API trusts nothing from the browser.** It validates every access token against the
  tenant's published keys and fails closed: if sign-in isn't configured, every protected route
  answers 401.
- **No secrets anywhere.** The web app uses the authorisation code flow with PKCE. The settings
  are identifiers.

## Security in the containers

| Control | Where |
| --- | --- |
| Content-Security-Policy (scripts and styles from this site only; Entra allowed only for sign-in) | `web/security-headers.conf` |
| nosniff, frame and referrer policies, no server version | `web/security-headers.conf`, `web/nginx.conf` |
| nginx runs as a non-root user | `web/Dockerfile` |
| API runs as a non-root user, with npm/yarn removed from the runtime image | `api/Dockerfile` |
| Read-only filesystems, all Linux capabilities dropped, no privilege escalation | `docker-compose.yml` |
| API not published to the host; reachable only through nginx | `docker-compose.yml` |
| Web port bound to localhost, behind a TLS reverse proxy | `docker-compose.yml` |
| Production build without Entra settings refuses to run, instead of falling back to a mock user | `web/src/auth/config.ts` |

When I first scanned this repo, the API image had HIGH vulnerabilities, all in the npm tool
bundled with the Node base image. The app never runs npm, so the final image no longer contains
it, and the scan is clean.

## Try it (no Azure needed)

```bash
VITE_MOCK_MODE=true docker compose up --build
```

Open http://localhost:8080. Mock mode has a role switcher, so you can see the Admin and Staff
views, and the API correctly refuses requests that have no token.

To connect it to a real tenant, follow [docs/entra-setup.md](docs/entra-setup.md) (about 10 minutes).

**Local development:** `npm run dev` in `web/` (mock mode is on in the dev server) and
`npm start` in `api/`.

## Tests

| What | Command | Covers |
| --- | --- | --- |
| API token checks | `cd api && npm test` | Valid token; wrong audience, tenant, key; expired; unsigned; missing scope; roles; fails closed |
| Role mapping | `cd web && npm test` | App roles, group IDs, unknown roles, groups overage |
| Browser smoke tests | `npx playwright test` (containers running) | Pages, role gating, 404 page, API errors, security headers, CSP violations, phone layout |

CI runs all of them, plus secret, dependency and image scans, through
[secure-app-pipeline](https://github.com/williams1787/secure-app-pipeline).

## Notes

- Built with [Claude Code](https://claude.com/claude-code) as an AI pair programmer. I set the
  requirements and security rules and reviewed the code. I'm an infrastructure engineer, and this
  is the pattern behind the internal apps I run.
- All IDs in this repo are placeholders (`00000000-...`). Names like Contoso are fictional.

MIT licence.
