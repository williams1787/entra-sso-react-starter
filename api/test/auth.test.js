// Signs real tokens with a throwaway key pair and checks what the API accepts.
import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { SignJWT, createLocalJWKSet, exportJWK, generateKeyPair } from 'jose';
import { createApp } from '../src/app.js';
import { createVerifier } from '../src/auth.js';

const TENANT = '00000000-0000-0000-0000-000000000001';
const AUDIENCE = 'api://00000000-0000-0000-0000-000000000002';
const ISSUER = `https://login.microsoftonline.com/${TENANT}/v2.0`;

let server, base, key, otherKey;

async function token(claims = {}, { signWith = key, exp = '10m', alg = 'RS256' } = {}) {
  return new SignJWT({ scp: 'access_as_user', name: 'Test User', oid: 'user-1', roles: [], ...claims })
    .setProtectedHeader({ alg, kid: 'test' })
    .setIssuer(claims.iss ?? ISSUER)
    .setAudience(claims.aud ?? AUDIENCE)
    .setIssuedAt()
    .setExpirationTime(exp)
    .sign(signWith);
}

async function get(path, bearer) {
  const res = await fetch(base + path, { headers: bearer ? { authorization: `Bearer ${bearer}` } : {} });
  return { status: res.status, body: await res.json(), headers: res.headers };
}

before(async () => {
  const pair = await generateKeyPair('RS256');
  key = pair.privateKey;
  otherKey = (await generateKeyPair('RS256')).privateKey;
  const jwk = { ...(await exportJWK(pair.publicKey)), kid: 'test', alg: 'RS256' };
  const verify = createVerifier({
    tenantId: TENANT, audience: AUDIENCE, requiredScope: 'access_as_user', keys: createLocalJWKSet({ keys: [jwk] }),
  });
  server = createApp(verify).listen(0);
  base = `http://127.0.0.1:${server.address().port}`;
});

after(() => server.close());

describe('public routes', () => {
  it('health needs no token', async () => {
    const r = await get('/api/health');
    assert.equal(r.status, 200);
    assert.equal(r.headers.get('x-powered-by'), null);
  });
});

describe('access tokens', () => {
  it('accepts a valid token and returns the user', async () => {
    const r = await get('/api/me', await token({ roles: ['Staff'] }));
    assert.equal(r.status, 200);
    assert.deepEqual(r.body, { id: 'user-1', name: 'Test User', roles: ['Staff'] });
  });

  it('rejects a request with no token', async () => {
    assert.equal((await get('/api/me')).status, 401);
  });

  it('rejects a token for a different API', async () => {
    const r = await get('/api/me', await token({ aud: 'api://someone-else' }));
    assert.equal(r.status, 401);
    assert.equal(r.body.error, 'invalid_token');
  });

  it('rejects a token from a different tenant', async () => {
    const r = await get('/api/me', await token({ iss: 'https://login.microsoftonline.com/other-tenant/v2.0' }));
    assert.equal(r.status, 401);
  });

  it('rejects a token signed with a key the tenant never published', async () => {
    assert.equal((await get('/api/me', await token({}, { signWith: otherKey }))).status, 401);
  });

  it('rejects an expired token and says so', async () => {
    const r = await get('/api/me', await token({}, { exp: Math.floor(Date.now() / 1000) - 300 }));
    assert.equal(r.status, 401);
    assert.equal(r.body.error, 'token_expired');
  });

  it('rejects an unsigned token', async () => {
    const parts = (await token()).split('.');
    const header = Buffer.from(JSON.stringify({ alg: 'none', typ: 'JWT' })).toString('base64url');
    assert.equal((await get('/api/me', `${header}.${parts[1]}.`)).status, 401);
  });

  it('answers 403 when the token lacks the API scope', async () => {
    const r = await get('/api/me', await token({ scp: 'User.Read' }));
    assert.equal(r.status, 403);
    assert.equal(r.body.error, 'insufficient_scope');
  });

  it('never echoes token details in errors', async () => {
    const r = await get('/api/me', 'not-a-jwt');
    assert.deepEqual(Object.keys(r.body).sort(), ['error', 'message']);
    assert.doesNotMatch(r.body.message, /not-a-jwt/);
  });
});

describe('app roles', () => {
  it('lets an Admin into the admin route', async () => {
    assert.equal((await get('/api/admin/summary', await token({ roles: ['Admin'] }))).status, 200);
  });

  it('keeps everyone else out with a 403', async () => {
    const r = await get('/api/admin/summary', await token({ roles: ['Staff'] }));
    assert.equal(r.status, 403);
    assert.equal(r.body.error, 'forbidden');
  });
});

describe('not configured', () => {
  it('fails closed: protected routes answer 401 when sign-in is not set up', async () => {
    const s = createApp(createVerifier({})).listen(0);
    try {
      const res = await fetch(`http://127.0.0.1:${s.address().port}/api/me`, {
        headers: { authorization: `Bearer ${await token()}` },
      });
      assert.equal(res.status, 401);
      assert.equal((await res.json()).error, 'auth_not_configured');
    } finally {
      s.close();
    }
  });
});
