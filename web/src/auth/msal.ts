// Silent single sign-on with MSAL.
//
// On load: initialise, finish any redirect that brought us back here, then try ssoSilent()
// before ever showing a sign-in button. Someone already signed in to Microsoft 365 in this
// browser lands straight in the app with no prompt.

import {
  InteractionRequiredAuthError,
  PublicClientApplication,
  type AccountInfo,
} from '@azure/msal-browser';
import { config, entraEnabled } from './config';

const SIGN_IN_SCOPES = ['openid', 'profile'];

let msal: PublicClientApplication | null = null;

function client(): PublicClientApplication {
  if (!msal) {
    msal = new PublicClientApplication({
      auth: {
        clientId: config.clientId,
        authority: `https://login.microsoftonline.com/${config.tenantId}`,
        redirectUri: config.redirectUri,
        postLogoutRedirectUri: config.redirectUri,
      },
      // sessionStorage: tokens go when the tab closes, which suits shared PCs.
      cache: { cacheLocation: 'sessionStorage' },
    });
  }
  return msal;
}

/** Returns the signed-in account, or null if the user needs to press "Sign in". */
export async function initialiseSignIn(): Promise<AccountInfo | null> {
  if (!entraEnabled) return null;
  const app = client();
  await app.initialize();

  const redirect = await app.handleRedirectPromise();
  let account: AccountInfo | null =
    redirect?.account ?? app.getActiveAccount() ?? app.getAllAccounts()[0] ?? null;

  if (!account) {
    try {
      account = (await app.ssoSilent({ scopes: SIGN_IN_SCOPES })).account;
    } catch {
      // No Microsoft session in this browser (or third-party cookies blocked): show the button.
      account = null;
    }
  }
  if (account) app.setActiveAccount(account);
  return account;
}

export function signIn(): Promise<void> {
  return client().loginRedirect({ scopes: SIGN_IN_SCOPES });
}

export function signOut(): Promise<void> {
  return client().logoutRedirect();
}

/**
 * Access token for our own API. Silent first; if Entra needs the user (consent, MFA,
 * expired session) we redirect, and this page load ends there.
 */
export async function getApiToken(): Promise<string | null> {
  if (!entraEnabled || !config.apiScope) return null;
  const app = client();
  const account = app.getActiveAccount();
  if (!account) return null;
  const request = { scopes: [config.apiScope], account };
  try {
    return (await app.acquireTokenSilent(request)).accessToken;
  } catch (err) {
    if (err instanceof InteractionRequiredAuthError) {
      await app.acquireTokenRedirect(request);
      return null;
    }
    throw err;
  }
}
