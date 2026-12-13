<script lang="ts">
  import { rooms, embyEnabled } from '$lib/stores';
  import { findTvPlayer } from '$lib/media/tv';
  import { findPlayTarget } from '$lib/emby/client';
  import { peekBinding } from '$lib/emby/binding';
  import type { Room } from '$lib/types';

  // What each room resolved to, to make a moved or renamed box easy to spot.
  // Emby sessions are looked up only when the panel is opened; nothing is saved.
  let sessions = $state<Record<string, string>>({});

  async function lookUp(room: Room) {
    const tv = findTvPlayer(room.media ?? []);
    if (!tv) return;
    try {
      const t = await findPlayTarget(tv.name, tv.ip, peekBinding(tv.deviceId, tv.entity));
      sessions[room.id] = t ? t.name : 'none found (open Emby on the TV)';
    } catch {
      sessions[room.id] = 'could not reach Emby';
    }
  }

  function toggled(ev: Event) {
    if ((ev.currentTarget as HTMLDetailsElement).open && $embyEnabled) $rooms.forEach(lookUp);
  }
</script>

<details class="details" ontoggle={toggled}>
  <summary>What each room picked</summary>
  {#each $rooms as room (room.id)}
    {@const tv = findTvPlayer(room.media ?? [])}
    <section data-room={room.id}>
      <h3>{room.name}</h3>
      {#each room.media ?? [] as p (p.entity)}
        <p>
          <span>{p.name}{p === tv ? ' (TV)' : ''}</span>
          <code>{p.entity}</code>
          {#if p.remote}<code>{p.remote.entity}</code>{/if}
        </p>
      {:else}
        <p>No media players</p>
      {/each}
      {#if tv && $embyEnabled}
        <p>Emby: {sessions[room.id] ?? 'looking…'}</p>
      {/if}
    </section>
  {/each}
</details>

<style>
  .details {
    margin-top: 8px;
    font-size: 0.85rem;
  }
  summary {
    min-height: 44px;
    display: flex;
    align-items: center;
    cursor: pointer;
    color: var(--muted);
    font-weight: 600;
  }
  h3 {
    font-size: 0.9rem;
    margin: 10px 0 4px;
  }
  p {
    display: flex;
    flex-wrap: wrap;
    gap: 2px 8px;
    margin: 2px 0;
    color: var(--muted);
  }
  code {
    font-size: 0.75rem;
    overflow-wrap: anywhere;
  }
</style>
