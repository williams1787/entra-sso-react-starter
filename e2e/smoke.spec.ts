// Browser smoke tests against the real containers (web + API), built in mock mode.
// Run: docker compose up -d --build (with VITE_MOCK_MODE=true), then npx playwright test
import { expect, test } from '@playwright/test';

test.describe('pages', () => {
  test('home loads for the mock user with a page title', async ({ page }) => {
    await page.goto('/');
    await expect(page).toHaveTitle('Home · Contoso Portal');
    await expect(page.getByRole('heading', { name: 'Hello, Mock User' })).toBeVisible();
  });

  test('the Admin link and page follow the Admin role', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('link', { name: 'Admin' })).toHaveCount(0);

    await page.goto('/admin');
    await expect(page.getByRole('heading', { name: "You don't have access to this page" })).toBeVisible();

    await page.getByLabel('Admin').check();
    await expect(page.getByRole('heading', { name: 'Admin', exact: true })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Admin' })).toBeVisible();
  });

  test('an unknown address shows Page not found', async ({ page }) => {
    await page.goto('/no-such-page');
    await expect(page).toHaveTitle('Page not found · Contoso Portal');
    await expect(page.getByRole('heading', { name: 'Page not found' })).toBeVisible();
  });

  test('a failed API call says why and offers Try again', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: /Who am I/ }).click();
    const alert = page.getByRole('alert');
    await expect(alert).toContainText('(401)');
    await expect(alert.getByRole('button', { name: 'Try again' })).toBeVisible();
  });

  test('no sideways scrolling on a phone', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });

  test('no Content-Security-Policy violations', async ({ page }) => {
    const violations: string[] = [];
    page.on('console', (m) => {
      if (m.text().includes('Content Security Policy')) violations.push(m.text());
    });
    await page.goto('/');
    await page.getByLabel('Admin').check();
    await page.goto('/admin');
    expect(violations).toEqual([]);
  });
});

test.describe('server', () => {
  test('security headers are on every response', async ({ request }) => {
    for (const path of ['/', '/admin', '/favicon.svg']) {
      const res = await request.get(path);
      const h = res.headers();
      expect(h['content-security-policy'], path).toContain("default-src 'self'");
      expect(h['x-content-type-options'], path).toBe('nosniff');
      expect(h['x-frame-options'], path).toBe('SAMEORIGIN');
      expect(h['server'], path).toBe('nginx'); // no version number
    }
  });

  test('a missing asset is a 404, not the app page', async ({ request }) => {
    expect((await request.get('/assets/missing.js')).status()).toBe(404);
  });

  test('the API is reachable only through the web server, and protects itself', async ({ request }) => {
    const health = await request.get('/api/health');
    expect(health.status()).toBe(200);
    expect(health.headers()['x-powered-by']).toBeUndefined();

    const me = await request.get('/api/me');
    expect(me.status()).toBe(401);

    const forged = await request.get('/api/me', { headers: { Authorization: 'Bearer not.a.token' } });
    expect(forged.status()).toBe(401);
  });
});
