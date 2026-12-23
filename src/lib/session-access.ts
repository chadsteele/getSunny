import bigDreams from './sessions/assess/clarity/big-dreams';
import { masterMoneyUrl } from './dashboard-link';
import { isLocalSessionHost } from './session-manager/select-session';

export class SignInUnavailableError extends Error {}

export function assertSignInAvailable(): void {
  if (
    typeof window !== 'undefined' &&
    isLocalSessionHost(window.location.hostname) &&
    window.location.hostname !== masterMoneyUrl().hostname
  ) {
    throw new SignInUnavailableError(
      'Sign-in is unavailable on localhost with a different MasterMoney host. Open Sunny on the same site as MasterMoney to sign in.',
    );
  }
}

export function canAccessSession(path: string, signedIn: boolean): boolean {
  return path === bigDreams.path || signedIn;
}

export async function checkSessionSignIn(): Promise<boolean> {
  assertSignInAvailable();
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
