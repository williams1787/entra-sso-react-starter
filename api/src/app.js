import express from 'express';
import { requireAuth, requireRole } from './auth.js';

/** @param {((token: string) => Promise<object>) | null} verify */
export function createApp(verify) {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 'loopback'); // only the web container's nginx sits in front

  app.use((_req, res, next) => {
    res.set('Cache-Control', 'no-store');
    res.set('X-Content-Type-Options', 'nosniff');
    next();
  });

  // Unauthenticated: used by the container health check and the load balancer.
  app.get('/api/health', (_req, res) => res.json({ status: 'ok' }));

  const auth = requireAuth(verify);

  app.get('/api/me', auth, (req, res) => res.json(req.user));

  app.get('/api/admin/summary', auth, requireRole('Admin'), (req, res) =>
    res.json({ message: `Hello ${req.user.name}, you have the Admin role.` }),
  );

  app.use('/api', (_req, res) => res.status(404).json({ error: 'not_found' }));

  // Never send a stack trace to the browser.
  // eslint-disable-next-line no-unused-vars
  app.use((err, _req, res, _next) => {
    console.error(err);
    res.status(500).json({ error: 'server_error' });
  });

  return app;
}
