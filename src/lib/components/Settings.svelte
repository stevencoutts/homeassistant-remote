<script lang="ts">
  import { showSettings, rooms, hiddenRooms, visibleRooms } from '$lib/stores';
  import RoomDetails from './RoomDetails.svelte';
  import { loadCredentials, saveCredentials, credentialsValid, clearCredentials } from '$lib/ha/auth';
  import { connectLive, startMock, disconnect } from '$lib/ha/connection';

  const existing = loadCredentials();
  let url = $state(existing?.url ?? '');
  let token = $state(''); // never pre-fill the stored token
  let showToken = $state(false);
  let connecting = $state(false);
  let errorMsg = $state('');
  let hasCreds = $state(existing !== null);

  async function connect() {
    // Keep the saved token if the field is left blank (we never pre-fill it on screen).
    const stored = loadCredentials();
    const useToken = token.trim() ? token : stored?.token ?? '';
    if (!credentialsValid(url, useToken)) {
      errorMsg = 'Enter both the URL and the token.';
      return;
    }
    errorMsg = '';
    connecting = true;
    saveCredentials(url, useToken);
    try {
      await connectLive();
      showSettings.set(false);
    } catch {
      errorMsg = "Couldn't connect — check the URL and token.";
    } finally {
      connecting = false;
    }
  }

  function demo() {
    startMock();
    showSettings.set(false);
  }

  function clear() {
    disconnect();
    clearCredentials();
    url = '';
    token = '';
    errorMsg = '';
    hasCreds = false;
  }

  function toggleRoom(id: string, show: boolean) {
    hiddenRooms.update((h) => (show ? h.filter((x) => x !== id) : h.includes(id) ? h : [...h, id]));
  }
</script>

<div class="settings-overlay">
  <div class="settings-card">
    <div class="head">
      <h1>Room Remote — Setup</h1>
      {#if $rooms.length}
        <button type="button" class="ghost" onclick={() => showSettings.set(false)}>Close</button>
      {/if}
    </div>

    <label for="ha-url">Home Assistant URL</label>
    <input
      id="ha-url"
      type="url"
      inputmode="url"
      autocomplete="off"
      placeholder="http://homeassistant.local:8123"
      bind:value={url}
      disabled={connecting}
    />

    <label for="ha-token">Long-lived access token</label>
    <div class="token-row">
      {#if showToken}
        <input id="ha-token" type="text" autocomplete="off" placeholder={hasCreds ? 'Saved — leave blank to keep' : ''} bind:value={token} disabled={connecting} />
      {:else}
        <input id="ha-token" type="password" autocomplete="off" placeholder={hasCreds ? 'Saved — leave blank to keep' : ''} bind:value={token} disabled={connecting} />
      {/if}
      <button type="button" class="ghost" onclick={() => (showToken = !showToken)} disabled={connecting}>
        {showToken ? 'Hide' : 'Show'}
      </button>
    </div>

    {#if errorMsg}<p class="err">{errorMsg}</p>{/if}

    <button class="primary" onclick={connect} disabled={connecting}>
      {connecting ? 'Connecting…' : 'Connect'}
    </button>
    <button class="secondary" onclick={demo} disabled={connecting}>Try demo</button>

    {#if hasCreds}
      <button class="danger" onclick={clear} disabled={connecting}>Disconnect &amp; clear</button>
    {/if}

    {#if $rooms.length}
      <div class="rooms-section">
        <h2>Rooms on this device</h2>
        {#each $rooms as r (r.id)}
          {@const visible = !$hiddenRooms.includes(r.id)}
          <label class="room-row">
            <input
              type="checkbox"
              checked={visible}
              disabled={visible && $visibleRooms.length <= 1}
              onchange={(e) => toggleRoom(r.id, e.currentTarget.checked)}
            />
            <span>{r.name}</span>
          </label>
        {/each}
      </div>
      <RoomDetails />
    {/if}
  </div>
</div>

<style>
  .settings-overlay {
    position: fixed;
    inset: 0;
    z-index: 10;
    display: flex;
    overflow-y: auto;
    padding: 24px;
    background: var(--bg);
  }
  .settings-card {
    width: 100%;
    max-width: 420px;
    margin: auto;
    height: max-content;
    display: flex;
    flex-direction: column;
    gap: 10px;
    background: var(--panel-2);
    border: 1px solid var(--line);
    border-radius: var(--radius);
    padding: 24px;
  }
  .head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
  }
  h1 {
    font-size: 1.2rem;
    font-weight: 680;
    margin: 0 0 6px;
  }
  label {
    font-size: 0.82rem;
    color: var(--muted);
    margin-top: 6px;
  }
  input {
    width: 100%;
    min-height: 44px;
    padding: 10px 12px;
    border-radius: 12px;
    background: var(--panel-3);
    border: 1px solid var(--line);
    color: var(--text);
    font-size: 1rem;
  }
  input:focus {
    outline: none;
    border-color: var(--blue);
  }
  .token-row {
    display: flex;
    gap: 8px;
  }
  .token-row input {
    flex: 1;
  }
  button {
    min-height: 44px;
    padding: 12px;
    border-radius: 12px;
    border: 1px solid var(--line);
    font-size: 0.95rem;
    cursor: pointer;
    color: var(--text);
    background: var(--panel-3);
  }
  button:disabled {
    opacity: 0.5;
    cursor: default;
  }
  .primary {
    background: var(--blue);
    border-color: var(--blue);
    color: #06121f;
    font-weight: 600;
    margin-top: 8px;
  }
  .ghost {
    min-height: 44px;
    flex: none;
  }
  .danger {
    color: var(--red);
    border-color: var(--red);
    background: transparent;
    margin-top: 6px;
  }
  .err {
    color: var(--red);
    font-size: 0.85rem;
    margin: 2px 0 0;
  }
  .rooms-section {
    margin-top: 8px;
    display: flex;
    flex-direction: column;
    gap: 4px;
    max-height: 40vh;
    overflow-y: auto;
  }
  .rooms-section h2 {
    font-size: 0.82rem;
    color: var(--muted);
    font-weight: 600;
    margin: 6px 0 2px;
  }
  .room-row {
    display: flex;
    align-items: center;
    gap: 12px;
    min-height: 44px;
    font-size: 0.95rem;
  }
  .room-row input {
    width: 22px;
    height: 22px;
    flex: none;
    accent-color: var(--blue);
  }
  @media (prefers-reduced-motion: reduce) {
    * {
      transition: none !important;
    }
  }
</style>
