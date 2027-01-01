<script lang="ts">
  import { fade, fly } from 'svelte/transition';
  import { cubicOut } from 'svelte/easing';
  import type { BabyStep } from '../lib/sessions/types';
  import { connectDashboard, masterMoneyUrl } from '../lib/dashboard-link';
  import { isSttSetting, sttOptions, type SttSetting } from '../lib/stt';
  import { isTtsSetting, ttsOptions, type TtsSetting } from '../lib/tts';

  interface Props {
    session: BabyStep;
    signedIn: boolean;
    showingLogs: boolean;
    onToggleView: () => void;
    onMenuOpen: () => void;
    onReport: () => void;
    sttSetting: SttSetting;
    ttsSetting: TtsSetting;
    settingsError: string;
    onSttChange: (value: SttSetting) => boolean;
    onTtsChange: (value: TtsSetting) => boolean;
  }

  let {
    session,
    signedIn,
    showingLogs,
    onToggleView,
    onMenuOpen,
    onReport,
    sttSetting,
    ttsSetting,
    settingsError,
    onSttChange,
    onTtsChange,
  }: Props = $props();
  let menuOpen = $state(false);
  let deleteConfirmOpen = $state(false);
  let systemResetConfirmOpen = $state(false);
  let settingsOpen = $state(false);
  let linkOpen = $state(false);
  let linking = $state(false);
  let linked = $state(false);
  let linkError = $state('');
  let menuButton: HTMLButtonElement;

  function closeMenu() {
    menuOpen = false;
    menuButton?.focus();
  }

  function handleKeydown(event: KeyboardEvent) {
    if (event.key === 'Escape' && menuOpen) closeMenu();
  }

  function drawerTransition(node: Element) {
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    return fly(node, {
      x: -node.getBoundingClientRect().width,
      opacity: 1,
      duration: reducedMotion ? 0 : 260,
      easing: cubicOut,
    });
  }

  function backdropTransition(node: Element) {
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    return fade(node, { duration: reducedMotion ? 0 : 260 });
  }

  function requestDeleteChatHistory() {
    deleteConfirmOpen = true;
    menuOpen = false;
  }

  function deleteChatHistory() {
    window.dispatchEvent(new CustomEvent('sunny-chat-cleared'));
    deleteConfirmOpen = false;
  }

  function restoreChatHistory() {
    window.dispatchEvent(new CustomEvent('sunny-chat-restore'));
    menuOpen = false;
  }

  function requestSystemReset() {
    systemResetConfirmOpen = true;
    menuOpen = false;
  }

  function systemReset() {
    window.dispatchEvent(new CustomEvent('sunny-system-reset'));
    systemResetConfirmOpen = false;
  }

  function requestClearCache() {
    window.dispatchEvent(new CustomEvent('sunny-clear-cache'));
    menuOpen = false;
  }

  async function linkDashboard() {
    linking = true;
    linkError = '';
    try {
      await connectDashboard();
      linked = true;
    } catch (error) {
      linkError = error instanceof Error ? error.message : 'Unable to connect this browser.';
    } finally {
      linking = false;
    }
  }
</script>

<svelte:window onkeydown={handleKeydown} />

<header class="topbar">
  <button
    bind:this={menuButton}
    type="button"
    class="menu-button"
    aria-label={menuOpen ? 'Close menu' : 'Open menu'}
    aria-expanded={menuOpen}
    aria-controls="session-menu"
    onclick={() => {
      menuOpen = !menuOpen;
      if (menuOpen) onMenuOpen();
    }}
  >
    <span></span><span></span><span></span>
  </button>
  <div class="brand"><span></span></div>
  <div class="step">{session.phase}: {session.name}</div>
</header>

<div class="drawer-layer" class:open={menuOpen} inert={!menuOpen}>
  {#if menuOpen}
    <button
      class="drawer-backdrop"
      type="button"
      aria-label="Close menu"
      onclick={closeMenu}
      transition:backdropTransition
    ></button>
    <nav
      id="session-menu"
      class="menu-drawer"
      aria-label="Session menu"
      transition:drawerTransition
    >
      {#if signedIn}
        <a href="https://mastermoney.ai/user" target="_blank" rel="noopener noreferrer">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="12" cy="8" r="3.5" />
            <path d="M5 20a7 7 0 0 1 14 0" />
          </svg>
          User profile
        </a>
      {:else}
        <a href="/signin">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M10 6H5v12h5M14 8l4 4-4 4M18 12H9" />
          </svg>
          Sign in
        </a>
      {/if}
      <a href="/sessions">
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M5 4h14v16H5zM8 8h8M8 12h8M8 16h8" />
        </svg>
        Sessions
      </a>
      <a
        href={new URL('/dashboard', masterMoneyUrl()).toString()}
        target="_blank"
        rel="noopener noreferrer"
        onclick={closeMenu}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M3 3h8v8H3zM13 3h8v5h-8zM13 10h8v11h-8zM3 13h8v8H3z" />
        </svg>
        Dashboard
      </a>
      <button type="button" class="menu-action" onclick={() => { linkOpen = true; closeMenu(); }}>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M4 20V10m8 10V4m8 16v-7M2 20h20" />
        </svg>
        Connect dashboard
      </button>
      <button
        type="button"
        class="menu-action"
        onclick={() => {
          settingsOpen = true;
          closeMenu();
        }}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path
            d="m9.5 3 .6 2a7.5 7.5 0 0 1 3.8 0l.6-2 2.2.9-.6 2a7.5 7.5 0 0 1 2.7 2.7l2-.6.9 2.2-2 .6a7.5 7.5 0 0 1 0 3.8l2 .6-.9 2.2-2-.6a7.5 7.5 0 0 1-2.7 2.7l.6 2-2.2.9-.6-2a7.5 7.5 0 0 1-3.8 0l-.6 2-2.2-.9.6-2a7.5 7.5 0 0 1-2.7-2.7l-2 .6-.9-2.2 2-.6a7.5 7.5 0 0 1 0-3.8l-2-.6.9-2.2 2 .6a7.5 7.5 0 0 1 2.7-2.7l-.6-2L9.5 3Z"
          />
          <circle cx="12" cy="12" r="2.5" />
        </svg>
        Settings
      </button>
      <button
        type="button"
        class="menu-action"
        onclick={() => {
          onToggleView();
          closeMenu();
        }}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M4 5h16v14H4zM7 9h10M7 12h10M7 15h7" />
        </svg>
        {showingLogs ? 'Show chat' : 'Show logger'}
      </button>
      <button
        type="button"
        class="menu-action"
        onclick={() => {
          onReport();
          closeMenu();
        }}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M5 3h10l4 4v14H5zM15 3v5h4M8 12h8M8 16h8" />
        </svg>
        Report
      </button>
      <button type="button" class="menu-action" onclick={restoreChatHistory}>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path
            d="M4 5.5A2.5 2.5 0 0 1 6.5 3h11A2.5 2.5 0 0 1 20 5.5v8a2.5 2.5 0 0 1-2.5 2.5H11l-4.5 4v-4h0A2.5 2.5 0 0 1 4 13.5v-8Z"
          />
          <path d="M8 9h8M8 12h5" />
        </svg>
        Restore chat history
      </button>
      <button type="button" class="delete-chat-button" onclick={requestDeleteChatHistory}>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M5 7h14M10 4h4l1 3H9l1-3ZM8 10v7m4-7v7m4-7v7M6 7l1 14h10l1-14" />
        </svg>
        Delete chat history
      </button>
      <button type="button" class="menu-action" onclick={requestClearCache}>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <circle cx="12" cy="12" r="9" />
          <path d="M9 12h6M12 9v6" />
        </svg>
        Clear cache
      </button>
      <div class="system-reset-section">
        <div class="section-label">System Reset</div>
        <button type="button" class="menu-action" onclick={requestSystemReset}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path
              d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74M9 7h6v6M12 2v3m0 12v3"
            />
          </svg>
          Reset everything
        </button>
      </div>
    </nav>
  {/if}
</div>

{#if linkOpen}
  <div class="modal-backdrop" role="presentation">
    <div class="confirm-modal" role="dialog" aria-modal="true" aria-labelledby="link-title">
      <h2 id="link-title">Connect this browser?</h2>
      <p>
        Your past and future Sunny sessions and reports on this browser will be visible to the
        MasterMoney account currently signed in. A browser can be linked to only one account.
        Sign in to the intended account before connecting.
      </p>
      {#if linked}
        <p role="status">This browser is connected.</p>
        <a href={new URL('/dashboard', masterMoneyUrl()).toString()} target="_blank" rel="noopener noreferrer">Open dashboard</a>
      {/if}
      {#if linkError}<p role="alert">{linkError}</p>{/if}
      <div class="modal-actions">
        <button type="button" class="cancel-button" onclick={() => (linkOpen = false)} disabled={linking}>Close</button>
        {#if !linked}
          <button type="button" class="confirm-delete-button" onclick={linkDashboard} disabled={linking}>
            {linking ? 'Connecting...' : 'Connect'}
          </button>
        {/if}
      </div>
    </div>
  </div>
{/if}

{#if settingsOpen}
  <div class="modal-backdrop" role="presentation">
    <div class="confirm-modal" role="dialog" aria-modal="true" aria-labelledby="settings-title">
      <h2 id="settings-title">Settings</h2>
      <label for="stt-setting">Speech recognition</label>
      <select
        id="stt-setting"
        value={sttSetting}
        onchange={(event) => {
          const value = event.currentTarget.value;
          if (!isSttSetting(value) || !onSttChange(value)) {
            event.currentTarget.value = sttSetting;
          }
        }}
      >
        {#each sttOptions as option}
          <option value={option.value}>{option.label}</option>
        {/each}
      </select>
      <p>
        Changes apply the next time you start listening. Browser recognition may send audio to your
        browser provider.
      </p>
      <label for="tts-setting">Speech synthesis</label>
      <select
        id="tts-setting"
        value={ttsSetting}
        onchange={(event) => {
          const value = event.currentTarget.value;
          if (!isTtsSetting(value) || !onTtsChange(value)) event.currentTarget.value = ttsSetting;
        }}
      >
        {#each ttsOptions as option}
          <option value={option.value}>{option.label}</option>
        {/each}
      </select>
      <p>Changes apply to newly queued speech. Browser speech depends on available system voices.</p>
      {#if settingsError}<p role="alert">{settingsError}</p>{/if}
      <div class="modal-actions">
        <button type="button" class="cancel-button" onclick={() => (settingsOpen = false)}>
          Done
        </button>
      </div>
    </div>
  </div>
{/if}

{#if deleteConfirmOpen}
  <div class="modal-backdrop" role="presentation">
    <div
      class="confirm-modal"
      role="dialog"
      aria-modal="true"
      aria-labelledby="delete-chat-title"
      aria-describedby="delete-chat-description"
    >
      <h2 id="delete-chat-title">Delete chat history?</h2>
      <p id="delete-chat-description">
        Conversation history will be marked as deleted and hidden from the chat and future prompts.
        It will remain in storage.
      </p>
      <div class="modal-actions">
        <button type="button" class="cancel-button" onclick={() => (deleteConfirmOpen = false)}>
          Cancel
        </button>
        <button type="button" class="confirm-delete-button" onclick={deleteChatHistory}>
          Delete history
        </button>
      </div>
    </div>
  </div>
{/if}

{#if systemResetConfirmOpen}
  <div class="modal-backdrop" role="presentation">
    <div
      class="confirm-modal"
      role="dialog"
      aria-modal="true"
      aria-labelledby="system-reset-title"
      aria-describedby="system-reset-description"
    >
      <h2 id="system-reset-title">Reset everything?</h2>
      <p id="system-reset-description">
        This will remove all chat history, session state, and browser settings. The site will reset
        to its initial state as if visiting for the first time. This action cannot be undone.
      </p>
      <div class="modal-actions">
        <button
          type="button"
          class="cancel-button"
          onclick={() => (systemResetConfirmOpen = false)}
        >
          Cancel
        </button>
        <button type="button" class="confirm-delete-button" onclick={systemReset}>
          Reset everything
        </button>
      </div>
    </div>
  </div>
{/if}

<style>
  button,
  .menu-drawer a {
    -webkit-tap-highlight-color: transparent;
  }
  .menu-drawer a {
    user-select: none;
    -webkit-user-select: none;
  }
  .topbar {
    position: sticky;
    top: 0;
    display: flex;
    align-items: center;
    justify-content: space-between;
    z-index: 5;
    padding-block: 4px;
    background: #020202e6;
  }
  .menu-button {
    width: 44px;
    height: 44px;
    border: 0;
    background: transparent;
    padding: 9px 5px;
    cursor: pointer;
    display: grid;
    align-content: center;
    gap: 6px;
  }
  .menu-button span {
    display: block;
    width: 31px;
    height: 3px;
    border-radius: 2px;
    background: #eab44d;
    box-shadow: 0 0 8px #d8922f;
    transition:
      transform 260ms cubic-bezier(0.215, 0.61, 0.355, 1),
      opacity 260ms ease;
  }
  .menu-button[aria-expanded='true'] span:first-child {
    transform: translateY(9px) rotate(45deg);
  }
  .menu-button[aria-expanded='true'] span:nth-child(2) {
    opacity: 0;
  }
  .menu-button[aria-expanded='true'] span:last-child {
    transform: translateY(-9px) rotate(-45deg);
  }
  @media (prefers-reduced-motion: reduce) {
    .menu-button span {
      transition: none;
    }
  }
  .brand {
    position: absolute;
    left: 50%;
    transform: translateX(-50%);
    font-family: 'Playfair Display', serif;
    font-size: 25px;
    letter-spacing: 0.03em;
    color: #f3c35c;
  }
  .brand span {
    color: #f8df99;
  }
  .step {
    font-size: 16px;
    letter-spacing: 0.01em;
    color: #f0bf55;
  }
  .drawer-layer {
    grid-row: 2;
    grid-column: 1;
    position: relative;
    z-index: 10;
    margin: 0 calc(-1 * var(--frame-gutter)) calc(-1 * var(--frame-bottom));
    pointer-events: none;
  }
  .drawer-layer.open {
    pointer-events: auto;
  }
  .drawer-backdrop {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    border: 0;
    background: #0009;
    cursor: pointer;
  }
  .menu-drawer {
    position: relative;
    width: min(280px, 85%);
    height: 100%;
    display: grid;
    align-content: start;
    gap: 22px;
    overflow-y: auto;
    padding: 25px 24px;
    border-right: 1px solid #5b3e16;
    background: #0c0905;
    box-shadow: 12px 0 30px #0008;
  }
  .menu-drawer a {
    display: flex;
    align-items: center;
    gap: 8px;
    color: #eeb64e;
    font-size: 13px;
    text-decoration: none;
  }
  .menu-action,
  .delete-chat-button {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 0;
    border: 0;
    color: #eeb64e;
    background: transparent;
    font: inherit;
    font-size: 13px;
    text-align: left;
    cursor: pointer;
  }
  .menu-drawer svg {
    width: 16px;
    height: 16px;
    flex: 0 0 16px;
    fill: none;
    stroke: currentColor;
    stroke-linecap: round;
    stroke-linejoin: round;
    stroke-width: 1.7;
  }
  .menu-action:hover,
  .menu-action:focus-visible,
  .delete-chat-button:hover,
  .delete-chat-button:focus-visible,
  .menu-drawer a:hover,
  .menu-drawer a:focus-visible {
    color: #fff0bd;
  }
  .modal-backdrop {
    position: fixed;
    inset: 0;
    z-index: 20;
    display: grid;
    place-items: center;
    padding: 20px;
    background: #000b;
  }
  .confirm-modal {
    width: min(100%, 340px);
    padding: 22px;
    border: 1px solid #79551f;
    border-radius: 14px;
    background: #100b05;
    box-shadow: 0 18px 50px #000;
  }
  .confirm-modal h2 {
    margin: 0;
    color: #fff0bd;
    font-size: 19px;
    font-weight: 500;
  }
  .confirm-modal p {
    margin: 12px 0 20px;
    color: #c29b55;
    font-size: 13px;
    line-height: 1.5;
  }
  .confirm-modal label {
    display: block;
    margin: 18px 0 8px;
    color: #eeb64e;
    font-size: 13px;
  }
  .confirm-modal select {
    width: 100%;
    padding: 8px;
    border: 1px solid #79551f;
    border-radius: 7px;
    color: #fff0bd;
    background: #100b05;
    font: inherit;
  }
  .modal-actions {
    display: flex;
    justify-content: flex-end;
    gap: 10px;
  }
  .modal-actions button {
    padding: 9px 13px;
    border: 1px solid #79551f;
    border-radius: 7px;
    font: inherit;
    font-size: 12px;
    cursor: pointer;
  }
  .cancel-button {
    color: #eeb64e;
    background: transparent;
  }
  .confirm-delete-button {
    color: #fff0bd;
    background: #7c3022;
  }
  .modal-actions button:hover,
  .modal-actions button:focus-visible {
    border-color: #efb64d;
    box-shadow: 0 0 10px #eeb64e66;
  }
  .system-reset-section {
    display: grid;
    gap: 10px;
    padding-top: 10px;
    border-top: 1px solid #5b3e16;
  }
  .section-label {
    font-size: 11px;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.08em;
    color: #a67c52;
  }
</style>
