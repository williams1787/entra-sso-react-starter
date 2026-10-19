import { createApp } from './app.js';
import { createVerifier } from './auth.js';

const verify = createVerifier({
  tenantId: process.env.ENTRA_TENANT_ID,
  audience: process.env.ENTRA_API_AUDIENCE,
  requiredScope: process.env.ENTRA_API_SCOPE || 'access_as_user',
});

if (!verify) {
  console.warn('Entra sign-in is not configured: every protected route will answer 401.');
}

const port = Number(process.env.PORT || 3000);
const server = createApp(verify).listen(port, () => console.log(`API listening on ${port}`));

// docker stop sends SIGTERM: finish in-flight requests, then exit.
process.on('SIGTERM', () => server.close(() => process.exit(0)));
