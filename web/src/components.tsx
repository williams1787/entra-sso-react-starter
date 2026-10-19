import { Component, useState, type ReactNode } from 'react';
import { ApiError, callApi } from './api';
import { useAuth } from './auth/AuthContext';
import { config } from './auth/config';
import { APP_ROLES, type AppRole } from './auth/roles';
import { Link } from './router';

export function Header() {
  const { user, mock, status, signIn, signOut } = useAuth();
  return (
    <header className="header">
      <Link href="/" className="brand">
        {config.appName}
      </Link>
      <nav>
        <Link href="/">Home</Link>
        {user?.roles.includes('Admin') && <Link href="/admin">Admin</Link>}
      </nav>
      <div className="account">
        {status === 'signed-in' && user && <span className="user">{user.name}</span>}
        {!mock && status === 'signed-in' && (
          <button type="button" className="secondary" onClick={signOut}>
            Sign out
          </button>
        )}
        {!mock && status === 'signed-out' && (
          <button type="button" onClick={signIn}>
            Sign in
          </button>
        )}
      </div>
    </header>
  );
}

/** Mock mode only: a banner with a role switcher, so every view can be tried without Entra. */
export function MockBanner() {
  const { mock, user, setMockRoles } = useAuth();
  if (!mock || !user) return null;
  const toggle = (role: AppRole) =>
    setMockRoles(user.roles.includes(role) ? user.roles.filter((r) => r !== role) : [...user.roles, role]);
  return (
    <div className="mock-banner" role="note">
      <strong>Mock mode:</strong> Entra sign-in is off. Pretend to have:
      {APP_ROLES.map((role) => (
        <label key={role}>
          <input type="checkbox" checked={user.roles.includes(role)} onChange={() => toggle(role)} /> {role}
        </label>
      ))}
    </div>
  );
}

export function RequireRole({ role, children }: { role: AppRole; children: ReactNode }) {
  const { user } = useAuth();
  if (!user?.roles.includes(role)) {
    return (
      <section role="alert">
        <h1>You don't have access to this page</h1>
        <p>
          It needs the <strong>{role}</strong> role. Ask IT to add you to the right group.
        </p>
        <Link href="/">Back to home</Link>
      </section>
    );
  }
  return <>{children}</>;
}

/** Calls an API route and shows each state: loading, failed (with Try again), or the answer. */
export function ApiCall({ path, label }: { path: string; label: string }) {
  const { getApiToken } = useAuth();
  const [state, setState] = useState<
    { kind: 'idle' } | { kind: 'loading' } | { kind: 'ok'; data: unknown } | { kind: 'error'; message: string; status: number }
  >({ kind: 'idle' });

  const run = async () => {
    setState({ kind: 'loading' });
    try {
      const data = await callApi(path, await getApiToken());
      setState({ kind: 'ok', data });
    } catch (err) {
      const e = err instanceof ApiError ? err : new ApiError((err as Error).message, 0);
      setState({ kind: 'error', message: e.message, status: e.status });
    }
  };

  return (
    <div className="api-call">
      <button type="button" onClick={run} disabled={state.kind === 'loading'}>
        {label}
      </button>
      {state.kind === 'loading' && <p role="status">Calling the API…</p>}
      {state.kind === 'error' && (
        <div role="alert" className="error">
          <p>
            Could not call {path} ({state.status || 'no response'}): {state.message}
          </p>
          <button type="button" className="secondary" onClick={run}>
            Try again
          </button>
        </div>
      )}
      {state.kind === 'ok' && <pre className="result">{JSON.stringify(state.data, null, 2)}</pre>}
    </div>
  );
}

export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <main className="page" role="alert">
        <h1>Something went wrong</h1>
        <p>The page hit an unexpected error.</p>
        <button type="button" onClick={() => window.location.reload()}>
          Reload
        </button>
      </main>
    );
  }
}
