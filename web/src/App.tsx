import { useAuth } from './auth/AuthContext';
import { config, entraEnabled } from './auth/config';
import { ApiCall, Header, MockBanner, RequireRole } from './components';
import { Link, usePath, useTitle } from './router';

function Home() {
  const { user, mock, groupsOverage } = useAuth();
  useTitle('Home', config.appName);
  return (
    <section>
      <h1>Hello, {user?.name}</h1>
      <p>
        Signed in as <code>{user?.username}</code>
        {mock && ' (mock user)'}.
      </p>
      <h2>Your roles</h2>
      {user?.roles.length ? (
        <ul className="chips">
          {user.roles.map((r) => (
            <li key={r}>{r}</li>
          ))}
        </ul>
      ) : (
        <p>No roles. You can see this page, but not the admin area.</p>
      )}
      {groupsOverage && (
        <p role="alert" className="error">
          You're in too many groups for them to fit in the sign-in token. Ask IT to use app roles.
        </p>
      )}
      <h2>Call the API</h2>
      <p>
        The API only answers requests that carry a valid Entra access token.
        {mock && ' In mock mode there is no token, so expect a 401: that is the API protecting itself.'}
      </p>
      <ApiCall path="/api/me" label="Who am I, according to the API?" />
    </section>
  );
}

function Admin() {
  useTitle('Admin', config.appName);
  return (
    <RequireRole role="Admin">
      <section>
        <h1>Admin</h1>
        <p>Only users with the Admin app role see this page. The API checks the role again on its side.</p>
        <ApiCall path="/api/admin/summary" label="Call the admin-only API route" />
      </section>
    </RequireRole>
  );
}

function NotFound() {
  useTitle('Page not found', config.appName);
  return (
    <section>
      <h1>Page not found</h1>
      <p>
        <Link href="/">Go to the home page</Link>
      </p>
    </section>
  );
}

export function App() {
  const { status, error, signIn } = useAuth();
  const path = usePath();

  let page;
  if (status === 'loading') page = <p role="status">Signing you in…</p>;
  else if (status === 'error')
    page = (
      <section role="alert">
        <h1>{entraEnabled ? 'Sign-in failed' : 'Sign-in is not configured'}</h1>
        <p>{error}</p>
        {entraEnabled && (
          <button type="button" onClick={signIn}>
            Try again
          </button>
        )}
      </section>
    );
  else if (status === 'signed-out')
    page = (
      <section>
        <h1>{config.appName}</h1>
        <p>Sign in with your work account to continue.</p>
        <button type="button" onClick={signIn}>
          Sign in
        </button>
      </section>
    );
  else page = path === '/' ? <Home /> : path === '/admin' ? <Admin /> : <NotFound />;

  return (
    <>
      <Header />
      <MockBanner />
      <main className="page">{page}</main>
    </>
  );
}
