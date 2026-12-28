import { createStytchClient } from '@stytch/vanilla-js/headless';

let client: ReturnType<typeof createStytchClient> | undefined;

export function stytch() {
  const token = import.meta.env.VITE_STYTCH_PUBLIC_TOKEN;
  if (!token) throw new Error('Sign-in is not configured.');
  client ??= createStytchClient(token);
  return client;
}
