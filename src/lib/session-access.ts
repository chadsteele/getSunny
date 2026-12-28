import bigDreams from './sessions/assess/clarity/big-dreams';
import { masterMoneyUrl } from './dashboard-link';
import { isLocalSessionHost } from './session-manager/select-session';
import { stytch } from './stytch-client';

export function isLocalSignIn(): boolean {
  return typeof window !== 'undefined' && isLocalSessionHost(window.location.hostname);
}

export function canAccessSession(path: string, signedIn: boolean): boolean {
  return path === bigDreams.path || signedIn;
}

export async function checkSessionSignIn(): Promise<boolean> {
  if (isLocalSignIn()) {
    const session = stytch().session;
    if (!session.getTokens()) return false;
    await session.authenticate();
    return true;
  }
  const response = await fetch(new URL('/api/session-status', masterMoneyUrl()), {
    credentials: 'include',
    cache: 'no-store',
  });
  if (!response.ok) throw new Error(`Sign-in verification failed (HTTP ${response.status}).`);
  const body: unknown = await response.json();
  if (
    !body ||
    typeof body !== 'object' ||
    !('signedIn' in body) ||
    typeof body.signedIn !== 'boolean'
  ) {
    throw new Error('Invalid sign-in verification response.');
  }
  return body.signedIn;
}
