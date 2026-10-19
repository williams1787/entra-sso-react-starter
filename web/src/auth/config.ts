// Entra settings are baked into the bundle at build time (Vite inlines VITE_* variables).
// They are identifiers, not secrets: a single-page app has no client secret.
//
// Mock mode (a pretend user with a role switcher) lets the app be developed and tested with no
// Azure set-up. It is opt-in: the Vite dev server, or a build with VITE_MOCK_MODE=true (the CI
// browser tests). A production build with no Entra settings shows "sign-in is not configured"
// instead of quietly letting everyone in. The API checks tokens either way.

const env = import.meta.env;

export const config = {
  appName: env.VITE_APP_NAME || 'Contoso Portal',
  tenantId: env.VITE_ENTRA_TENANT_ID || '',
  clientId: env.VITE_ENTRA_CLIENT_ID || '',
  redirectUri: env.VITE_ENTRA_REDIRECT_URI || window.location.origin,
  /** Delegated scope the API exposes, e.g. api://<client-id>/access_as_user */
  apiScope: env.VITE_API_SCOPE || '',
  adminGroupId: env.VITE_ENTRA_ADMIN_GROUP_ID || '',
  staffGroupId: env.VITE_ENTRA_STAFF_GROUP_ID || '',
};

export const entraEnabled = Boolean(config.tenantId && config.clientId);
export const mockMode = !entraEnabled && (env.DEV || env.VITE_MOCK_MODE === 'true');
