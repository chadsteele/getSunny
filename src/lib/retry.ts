import { logger as console } from './logger';

/** Runs a task up to three times so transient failures never reach the user. */
export async function withRetries<T>(
  task: () => Promise<T>,
  label: string,
  isCancelled: () => boolean = () => false,
  delayMs = 500,
): Promise<T> {
  for (let attempt = 1; ; attempt += 1) {
    try {
      return await task();
    } catch (error) {
      if (attempt >= 3 || isCancelled()) throw error;
      console.warn(`[Sunny] ${label} failed; retrying automatically (${attempt} of 3).`, error);
      await new Promise((resolve) => setTimeout(resolve, delayMs * attempt));
      if (isCancelled()) throw error;
    }
  }
}
