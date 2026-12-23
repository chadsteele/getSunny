<script lang="ts">
  import { goto } from '$app/navigation';
  import { page } from '$app/state';
  import { onMount } from 'svelte';
  import Layout from '../../components/Layout.svelte';
  import { sendSignInCode, verifySignInCode } from '../../lib/sign-in';
  import { assertSignInAvailable, SignInUnavailableError } from '../../lib/session-access';
  import outline from '../../lib/sessions/outline';
  import '../../styles.css';

  let step = $state<'email' | 'code'>('email');
  let email = $state('');
  let code = $state('');
  let methodId = '';
  let submitting = $state(false);
  let error = $state('');
  let unavailable = $state(false);

  onMount(() => {
    try {
      assertSignInAvailable();
    } catch (configurationError) {
      if (!(configurationError instanceof SignInUnavailableError)) {
        console.error('[Sunny] Sign-in is unavailable:', configurationError);
      }
      error = configurationError instanceof Error ? configurationError.message : 'Sign-in is unavailable.';
      unavailable = true;
    }
  });

  async function requestCode(event: SubmitEvent) {
    event.preventDefault();
    submitting = true;
    error = '';
    try {
      methodId = await sendSignInCode(email);
      email = email.trim();
      step = 'code';
    } catch (requestError) {
      console.error('[Sunny] Unable to send sign-in code:', requestError);
      error =
        requestError instanceof Error ? requestError.message : 'Unable to send your sign-in code.';
    } finally {
      submitting = false;
    }
  }

  async function authenticate(event: SubmitEvent) {
    event.preventDefault();
    submitting = true;
    error = '';
    try {
      await verifySignInCode(methodId, code);
      const requestedPath = page.url.searchParams.get('session');
      const session = outline.find((item) => item.path === requestedPath);
      await goto(session ? `/sessions?open=${encodeURIComponent(session.path)}` : '/', {
        replace: true,
      });
    } catch (requestError) {
      console.error('[Sunny] Sign-in failed:', requestError);
      error =
        requestError instanceof Error ? requestError.message : 'That code could not be verified.';
    } finally {
      submitting = false;
    }
  }
</script>

<svelte:head>
  <title>Sign in | Sunny</title>
</svelte:head>

<Layout>
  <header class="signin-header"><a href="/sessions">← Back to sessions</a></header>
  <main class="signin-main">
    <h1>Sign in with email</h1>
    <p>Sign in to continue your Sunny sessions.</p>
    {#if step === 'email'}
      <form onsubmit={requestCode}>
        <label for="signin-email">Email address</label>
        <input id="signin-email" type="email" bind:value={email} required autocomplete="email" />
        <button type="submit" disabled={submitting || unavailable}>
          {submitting ? 'Sending...' : 'Send code'}
        </button>
      </form>
    {:else}
      <form onsubmit={authenticate}>
        <p>A code was sent to <strong>{email}</strong>.</p>
        <label for="signin-code">One-time code</label>
        <input
          id="signin-code"
          type="text"
          bind:value={code}
          required
          inputmode="numeric"
          autocomplete="one-time-code"
        />
        <button type="submit" disabled={submitting}>
          {submitting ? 'Signing in...' : 'Sign in'}
        </button>
        <button
          type="button"
          disabled={submitting}
          onclick={() => {
            step = 'email';
            code = '';
            error = '';
          }}
        >
          Use a different email
        </button>
      </form>
    {/if}
    {#if error}<p class="error" role="alert">{error}</p>{/if}
  </main>
</Layout>

<style>
  .signin-header a {
    color: #eeb64e;
    font-size: 13px;
  }
  .signin-main {
    min-height: 0;
    overflow-y: auto;
    color: #f3cf82;
  }
  h1 {
    margin: 24px 0 12px;
    font-family: 'Playfair Display', serif;
    font-size: 27px;
  }
  p {
    line-height: 1.5;
    font-size: 14px;
  }
  form {
    display: grid;
    gap: 12px;
    margin-top: 24px;
  }
  label {
    font-size: 14px;
  }
  input,
  button {
    font: inherit;
    border: 1px solid #9a6a22;
    border-radius: 8px;
    padding: 10px 12px;
  }
  input {
    min-width: 0;
    color: #fff0bd;
    background: #100b05;
  }
  button {
    color: #fff0bd;
    background: #33200a;
    cursor: pointer;
  }
  button:disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }
  .error {
    color: #ff9a87;
  }
</style>
