import { browserCredential } from './anonymous-sync';
import { getInitialUid } from './initial-uid';
import { isLocalSessionHost } from './session-manager/select-session';

export function masterMoneyUrl(): URL {
  const url = new URL(import.meta.env.VITE_MASTERMONEY_URL || 'https://mastermoney.ai');
  if (url.protocol !== 'https:' && !(url.protocol === 'http:' && url.hostname === 'localhost')) {
    throw new Error('MasterMoney must use HTTPS.');
  }
  return url;
}

export async function connectDashboard(): Promise<void> {
  if (typeof window !== 'undefined' && isLocalSessionHost(window.location.hostname)) {
    throw new Error('Dashboard linking is unavailable on localhost. Use the deployed Sunny site.');
  }
  const response = await fetch(new URL('/api/dashboard/link', masterMoneyUrl()), {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ initialUid: getInitialUid(), credential: browserCredential() }),
  });
  const body: unknown = await response.json();
  if (!response.ok) {
    throw new Error(
      body && typeof body === 'object' && 'message' in body && typeof body.message === 'string'
        ? body.message
        : 'Unable to connect this browser.',
    );
  }
}
