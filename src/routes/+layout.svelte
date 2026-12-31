<script lang="ts">
  import { afterNavigate } from '$app/navigation';
  import { updateSessionDebug } from '../lib/session-debug';
  import { migrateSessionPaths } from '../lib/session-manager/migrate-paths';

  // Runs before any page reads saved progress.
  if (typeof window !== 'undefined') {
    try {
      migrateSessionPaths();
    } catch (error) {
      console.error('[Sunny] Unable to migrate saved sessions:', error);
    }
  }

  afterNavigate(({ to }) => {
    if (!to?.url.searchParams.has('debug')) return;
    try {
      updateSessionDebug(to.url.search);
      window.dispatchEvent(new Event('sunny-session-debug-changed'));
    } catch (error) {
      console.error('[Sunny] Unable to save session debug setting:', error);
    }
  });
</script>

<slot />
