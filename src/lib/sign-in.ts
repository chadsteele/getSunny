import { createStytchClient } from '@stytch/vanilla-js/headless';
import { masterMoneyUrl } from './dashboard-link';
import { assertSignInAvailable, checkSessionSignIn } from './session-access';

let client: ReturnType<typeof createStytchClient> | undefined;

function stytch() {
  const token = import.meta.env.VITE_STYTCH_PUBLIC_TOKEN;
  if (!token) throw new Error('Sign-in is not configured.');
  client ??= createStytchClient(token);
  return client;
}

export async function sendSignInCode(email: string): Promise<string> {
  assertSignInAvailable();
  const response = await stytch().otps.email.loginOrCreate(email.trim(), {
    expiration_minutes: 10,
  });
  return response.method_id;
}

export async function verifySignInCode(methodId: string, code: string): Promise<void> {
  assertSignInAvailable();
  const auth = stytch();
  await auth.otps.authenticate(code.trim(), methodId, { session_duration_minutes: 60 });
  const tokens = auth.session.getTokens();
  const token = tokens?.session_token ?? tokens?.session_jwt;
  if (!token) throw new Error('Authentication did not create a session.');

  const response = await fetch(new URL('/api/auth/session', masterMoneyUrl()), {
    method: 'POST',
    credentials: 'include',
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!response.ok)
    throw new Error(`Unable to establish shared sign-in (HTTP ${response.status}).`);
  if (!(await checkSessionSignIn())) {
    throw new Error('Unable to verify your shared sign-in. Please check your browser settings.');
  }
}
