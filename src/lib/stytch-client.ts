import { createStytchClient } from '@stytch/vanilla-js/headless';

let client: ReturnType<typeof createStytchClient> | undefined;

export function stytch() {
  const token = import.meta.env.VITE_STYTCH_PUBLIC_TOKEN;
  const stytchOptions = { customBaseUrl: import.meta.env.VITE_STYTCH_API_URL }
  if (!token) throw new Error('Sign-in is not configured.');
  console.log({ stytch: token, stytchOptions })
  client ??= createStytchClient(token, stytchOptions);
  return client;
}
