# Setting up Microsoft Entra ID

One app registration does both jobs: it signs users in to the web app, and it exposes the scope
the web app uses to call its own API. No client secret is needed: a browser app can't keep one
safe, so it uses the authorisation code flow with PKCE, which MSAL handles.

## 1. Register the app

Entra admin centre > **App registrations** > **New registration**

- Name: `Contoso Portal`
- Supported account types: **this organisational directory only**
- Redirect URI: platform **Single-page application**, `http://localhost:5173` (add the
  production URL, e.g. `https://portal.example.com`, later)

Copy the **Application (client) ID** and **Directory (tenant) ID**.

## 2. Expose the API scope

**Expose an API**

- Application ID URI: accept `api://<client-id>`
- Add a scope: `access_as_user`, who can consent: **Admins and users**

Then **Manifest**: set `requestedAccessTokenVersion` (under `api`) to `2`. In the older manifest
format it is called `accessTokenAcceptedVersion`. The API only accepts v2.0 tokens.

## 3. Create app roles

**App roles** > **Create app role**, twice:

| Display name | Value | Allowed member types |
| --- | --- | --- |
| Admin | `Admin` | Users/Groups |
| Staff | `Staff` | Users/Groups |

Roles are better than raw group IDs: they have readable names, they work however many groups a
user is in, and the API sees the same roles in its access token.

## 4. Assign people

Entra admin centre > **Enterprise applications** > *Contoso Portal*

- **Properties**: set **Assignment required** to **Yes**, so only assigned users can sign in.
- **Users and groups**: assign security groups to the Admin and Staff roles.

Conditional Access policies (MFA, compliant device) apply to this app like any other, without
any code.

## 5. Configure the app

| Setting | Value |
| --- | --- |
| `VITE_ENTRA_TENANT_ID`, `ENTRA_TENANT_ID` | Directory (tenant) ID |
| `VITE_ENTRA_CLIENT_ID` | Application (client) ID |
| `VITE_ENTRA_REDIRECT_URI` | The URL users open, e.g. `https://portal.example.com` |
| `VITE_API_SCOPE` | `api://<client-id>/access_as_user` |
| `ENTRA_API_AUDIENCE` | `api://<client-id>` |

In GitHub, put the `VITE_*` values in **Settings > Secrets and variables > Actions > Variables**:
the pipeline bakes them into the production image. Put the `ENTRA_*` values in the server's
`.env`.

## Optional: security groups instead of app roles

If you must use group IDs, add a **groups claim** under **Token configuration** (security groups,
ID token) and set `VITE_ENTRA_ADMIN_GROUP_ID` / `VITE_ENTRA_STAFF_GROUP_ID`. Users in more than
about 200 groups won't get the claim at all ("groups overage"). The app warns about this rather
than guessing.
