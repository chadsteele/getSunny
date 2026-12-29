<script lang="ts">
  import { afterNavigate } from '$app/navigation';
  import { updateSessionDebug } from '../lib/session-debug';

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
