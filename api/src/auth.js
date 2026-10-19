// Checks Microsoft Entra ID access tokens sent by the web app.
//
// Every request to a protected route must carry `Authorization: Bearer <access token>`.
// The token is accepted only if all of these hold:
//   - it is signed by one of the tenant's published keys (RS256 only)
//   - it was issued by this tenant (v2.0 issuer)
//   - it is meant for this API (audience)
//   - it is in date (60 seconds of clock skew allowed)
//   - it carries the delegated scope this API exposes (scp claim)
// Anything else is a 401 (who are you?) or a 403 (you can't do that). If sign-in isn't
// configured at all, every protected route refuses: the API fails closed, never open.

import { createRemoteJWKSet, jwtVerify, errors } from 'jose';

/**
 * @param {object} options
 * @param {string} options.tenantId      Directory (tenant) ID
 * @param {string} options.audience      This API's Application ID URI or client ID
 * @param {string} options.requiredScope Delegated scope the token must contain, e.g. "access_as_user"
 * @param {import('jose').JWTVerifyGetKey} [options.keys] Key set (tests pass a local one)
 */
export function createVerifier({ tenantId, audience, requiredScope, keys }) {
  if (!tenantId || !audience || !requiredScope) return null;
  const jwks =
    keys ?? createRemoteJWKSet(new URL(`https://login.microsoftonline.com/${tenantId}/discovery/v2.0/keys`));
  const issuer = `https://login.microsoftonline.com/${tenantId}/v2.0`;

  return async function verify(token) {
    const { payload } = await jwtVerify(token, jwks, {
      issuer,
      audience,
      algorithms: ['RS256'],
      clockTolerance: 60,
    });
    const scopes = typeof payload.scp === 'string' ? payload.scp.split(' ') : [];
    if (!scopes.includes(requiredScope)) {
      throw new ScopeError(`token does not have the ${requiredScope} scope`);
    }
    return {
      id: payload.oid,
      name: payload.name ?? payload.preferred_username ?? 'Unknown user',
      username: payload.preferred_username,
      roles: Array.isArray(payload.roles) ? payload.roles : [],
    };
  };
}

export class ScopeError extends Error {}

/** Express middleware: puts the verified user on req.user, or answers 401/403. */
export function requireAuth(verify) {
  return async (req, res, next) => {
    if (!verify) {
      return res.status(401).json({ error: 'auth_not_configured', message: 'Sign-in is not configured on this server' });
    }
    const match = /^Bearer (.+)$/.exec(req.get('authorization') ?? '');
    if (!match) {
      return res.status(401).json({ error: 'no_token', message: 'Sign in first' });
    }
    try {
      req.user = await verify(match[1]);
      return next();
    } catch (err) {
      if (err instanceof ScopeError) {
        return res.status(403).json({ error: 'insufficient_scope', message: err.message });
      }
      const expired = err instanceof errors.JWTExpired;
      // Don't echo the token or the library's message back: just say what to do.
      return res.status(401).json({
        error: expired ? 'token_expired' : 'invalid_token',
        message: expired ? 'Your session has expired. Sign in again' : 'The access token was not accepted',
      });
    }
  };
}

/** Express middleware: 403 unless the user has the app role. Use after requireAuth. */
export function requireRole(role) {
  return (req, res, next) =>
    req.user?.roles.includes(role)
      ? next()
      : res.status(403).json({ error: 'forbidden', message: `This needs the ${role} role` });
}
