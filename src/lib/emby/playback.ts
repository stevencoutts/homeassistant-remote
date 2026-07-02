import type { PlayTarget } from './types';
import { findPlayTarget, listPlayTargets, playItem } from './client';

// Shared "resolve this room's device and play to it" controller, lifted from the
// EPG guide so the VOD browser does not duplicate the session logic. It owns the
// stable device binding (Emby DeviceId in localStorage, keyed by HA entity_id),
// the wake-and-retry when no session is awake, and verify-and-correct when the
// target was only a best-effort guess. Framework-agnostic; the UI passes
// callbacks for toasts, waking the device and reading HA entity state.

export interface EntitySnap {
  state: string;
  source: string;
  title: string;
  art: string;
  // Foreground app on the Apple TV (from HA app_id / app_name). This — not the
  // non-existent `source` attribute — is how we tell Emby is actually running.
  appId?: string;
  appName?: string;
}

export interface PlaybackDeps {
  appleTvHint?: string;
  appleTvIp?: string;
  appleTvEntity?: string;
  flash: (msg: string) => void;
  // Wake the device (from sleep) and launch Emby. Includes a short pause for the
  // box to come up, so only use it when the device is actually asleep.
  wake?: () => void | Promise<void>;
  // Launch Emby without waking — instant, for a device that is already awake.
  launchApp?: () => void | Promise<void>;
  // Current HA state for the device, used to verify playback actually landed.
  snapshot?: () => EntitySnap | null;
  // The title HA reports the device is playing via Emby, if any.
  nowPlayingTitle?: () => string | undefined;
  // Injectable for tests; defaults to setTimeout.
  delayMs?: (ms: number) => Promise<void>;
}

export interface PlaybackController {
  ensureTarget(): Promise<PlayTarget | null>;
  play(itemId: string, label: string): Promise<void>;
  readonly target: PlayTarget | null;
}

export function createPlaybackController(deps: PlaybackDeps): PlaybackController {
  const delay = deps.delayMs ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));
  const bindingKey = `emby_binding:${deps.appleTvEntity ?? ''}`;
  let target: PlayTarget | null = null;

  function loadDeviceId(): string | undefined {
    try {
      const raw = localStorage.getItem(bindingKey);
      return raw ? (JSON.parse(raw) as { deviceId: string }).deviceId : undefined;
    } catch {
      return undefined;
    }
  }
  function saveDeviceId(t: PlayTarget) {
    if (!t.deviceId) return;
    try {
      localStorage.setItem(bindingKey, JSON.stringify({ deviceId: t.deviceId }));
    } catch {
      /* ignore */
    }
  }
  function clearBinding() {
    try {
      localStorage.removeItem(bindingKey);
    } catch {
      /* ignore */
    }
  }

  // True when we can identify this room's device positively — known IP, or the
  // target's name matches the room's player name. When confident we never bounce
  // playback to another session during verification.
  function confidentTarget(t: PlayTarget | null): boolean {
    if (!t) return false;
    if (deps.appleTvIp) return true;
    if (!deps.appleTvHint) return false;
    const a = t.name.toLowerCase();
    const h = deps.appleTvHint.toLowerCase();
    return a.includes(h) || h.includes(a);
  }

  // True when HA reports Emby is the foreground app on this room's Apple TV.
  // This — not the mere existence of an Emby session — is what tells us the app
  // is actually running: Emby keeps a session listed for a while after the app
  // is closed, so playing to a matched session would hit a dead client.
  function embyActiveNow(): boolean {
    const s = deps.snapshot?.() ?? null;
    if (!s) return false;
    return /emby/i.test(s.appId ?? '') || /emby/i.test(s.appName ?? '') || /emby/i.test(s.source);
  }

  // Resolve this room's Emby session, if one is currently listed. Resolve-only:
  // it never launches anything, so it is safe to call for the header display.
  async function ensureTarget(): Promise<PlayTarget | null> {
    let storedDeviceId = loadDeviceId();
    // Drop a stale binding whose device is no longer an active session.
    if (storedDeviceId) {
      const live = await listPlayTargets();
      if (!live.some((s) => s.deviceId === storedDeviceId)) {
        clearBinding();
        storedDeviceId = undefined;
      }
    }
    const npt = deps.nowPlayingTitle?.();
    const fresh = await findPlayTarget(deps.appleTvHint, deps.appleTvIp, storedDeviceId, npt);
    if (fresh) target = fresh;
    return fresh;
  }

  // Poll HA until our PlayNow visibly landed. HA only flips to state=playing once
  // Emby has finished buffering (which can take 10s+ for a transcoded stream), so
  // the budget must outlast that, and we also accept an earlier signal — the app
  // coming to the foreground or the media title changing — so we confirm as soon
  // as Emby reacts rather than waiting for the first frame. Iteration-based so it
  // terminates under injected no-op delays in tests.
  async function waitUntilPlaying(before: EntitySnap | null): Promise<boolean> {
    for (let i = 0; i < 24; i++) { // ~15s, longer than Emby's stream start
      const s = deps.snapshot?.() ?? null;
      if (s) {
        const active =
          s.state === 'playing' || s.state === 'paused' ||
          /emby/i.test(s.appId ?? '') || /emby/i.test(s.appName ?? '');
        const titleChanged = !!s.title && s.title !== (before?.title ?? '');
        if (active || titleChanged) return true;
      }
      await delay(650);
    }
    return false;
  }

  async function play(itemId: string, label: string): Promise<void> {
    let t = await ensureTarget();
    // app_id=Emby means Emby is in front AND playing — a quick switch. At Emby's
    // menu app_id is empty, so this is false and we take the launch path, but the
    // play-then-verify below keeps that fast when Emby is already ready.
    const playing = embyActiveNow();

    if (deps.appleTvEntity && !playing) {
      deps.flash('Starting Emby…');
      const snap = deps.snapshot?.() ?? null;
      const asleep = !snap || ['off', 'standby', 'unavailable'].includes(snap.state);
      if (asleep) await deps.wake?.();
      else await (deps.launchApp?.() ?? deps.wake?.());
      // A box that was awake (e.g. Emby already on its menu) is ready almost at
      // once; only a cold/asleep box needs a real pause.
      await delay(asleep ? 1500 : 400);
      t = (await ensureTarget()) ?? t;
    } else if (!t) {
      for (let i = 0; i < 8 && !t; i++) { await delay(1000); t = await ensureTarget(); }
    }

    if (!t) {
      deps.flash('Could not reach the device. Open Emby on it and try again.');
      return;
    }

    const before = deps.snapshot?.() ?? null;
    const send = async (tt: PlayTarget, settle: boolean) => {
      await playItem(tt.sessionId, itemId, settle);
      deps.flash(`Playing ${label} on ${tt.name}`);
    };

    try {
      await send(t, playing);
    } catch (err) {
      deps.flash(`Could not start playback${err instanceof Error ? ': ' + err.message : ''}.`);
    }

    if (confidentTarget(t)) saveDeviceId(t);

    if (!playing) {
      // We had to launch Emby; the first PlayNow may have hit an app that was
      // not ready. Confirm it started, and if not, relaunch and try once more.
      if (!(await waitUntilPlaying(before))) {
        await (deps.launchApp?.() ?? deps.wake?.());
        await delay(1500);
        const t2 = (await ensureTarget()) ?? t;
        try { await send(t2, false); } catch { /* reported below on next play */ }
        if (confidentTarget(t2)) saveDeviceId(t2);
      }
      return;
    }

    // Emby was already playing and this is a non-confident guess — keep the
    // existing cross-room self-correction (never bounce a confident match).
    if (!confidentTarget(t)) verifyAndCorrect(t, itemId, label, before).catch(() => {});
  }

  async function verifyAndCorrect(
    t: PlayTarget,
    itemId: string,
    label: string,
    before: EntitySnap | null
  ) {
    if (!before) return; // cannot verify without a baseline
    let changed = false;
    for (let i = 0; i < 4; i++) {
      await delay(2000);
      const after = deps.snapshot?.() ?? null;
      if (
        after &&
        (after.state !== before.state ||
          after.source !== before.source ||
          after.title !== before.title ||
          after.art !== before.art)
      ) {
        changed = true;
        break;
      }
    }
    if (changed) {
      saveDeviceId(t);
      return;
    }
    // This room's TV did not change — only correct when there is exactly one
    // other video session, otherwise we cannot tell which is this room's.
    try {
      const all = await listPlayTargets();
      const others = all.filter((s) => s.deviceId && s.deviceId !== t.deviceId);
      if (others.length !== 1) return;
      const other = others[0];
      await playItem(other.sessionId, itemId);
      target = other;
      saveDeviceId(other);
      deps.flash(`Playing ${label} on ${other.name}`);
    } catch {
      /* silent — retry on next play */
    }
  }

  return {
    ensureTarget,
    play,
    get target() {
      return target;
    }
  };
}
