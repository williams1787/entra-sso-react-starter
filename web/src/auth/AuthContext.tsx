import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { config, entraEnabled, mockMode } from './config';
import { getApiToken, initialiseSignIn, signIn, signOut } from './msal';
import { rolesFromClaims, type AppRole } from './roles';

export interface User {
  name: string;
  username: string;
  roles: AppRole[];
}

interface AuthState {
  status: 'loading' | 'signed-in' | 'signed-out' | 'error';
  user: User | null;
  error?: string;
  groupsOverage: boolean;
  mock: boolean;
  signIn: () => void;
  signOut: () => void;
  getApiToken: () => Promise<string | null>;
  /** Mock mode only: pretend to be a user with these roles. */
  setMockRoles: (roles: AppRole[]) => void;
}

const AuthContext = createContext<AuthState | null>(null);

const MOCK_KEY = 'mock-roles';

function readMockRoles(): AppRole[] {
  try {
    return JSON.parse(sessionStorage.getItem(MOCK_KEY) ?? '["Staff"]');
  } catch {
    return ['Staff'];
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<AuthState['status']>('loading');
  const [user, setUser] = useState<User | null>(null);
  const [error, setError] = useState<string>();
  const [groupsOverage, setGroupsOverage] = useState(false);
  const [mockRoles, setMockRolesState] = useState<AppRole[]>(readMockRoles);

  useEffect(() => {
    if (!entraEnabled) {
      if (mockMode) {
        setStatus('signed-in');
      } else {
        setError('Sign-in is not configured for this build. Set the VITE_ENTRA_* values and rebuild.');
        setStatus('error');
      }
      return;
    }
    initialiseSignIn()
      .then((account) => {
        if (!account) return setStatus('signed-out');
        const result = rolesFromClaims(account.idTokenClaims, config);
        setGroupsOverage(result.groupsOverage);
        setUser({ name: account.name ?? account.username, username: account.username, roles: result.roles });
        setStatus('signed-in');
      })
      .catch((err: Error) => {
        setError(err.message);
        setStatus('error');
      });
  }, []);

  const value = useMemo<AuthState>(() => {
    const mockUser: User = { name: 'Mock User', username: 'mock.user@example.com', roles: mockRoles };
    return {
      status,
      user: mockMode ? mockUser : user,
      error,
      groupsOverage,
      mock: mockMode,
      signIn: () => void signIn(),
      signOut: () => void signOut(),
      getApiToken,
      setMockRoles: (roles) => {
        sessionStorage.setItem(MOCK_KEY, JSON.stringify(roles));
        setMockRolesState(roles);
      },
    };
  }, [status, user, error, groupsOverage, mockRoles]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
