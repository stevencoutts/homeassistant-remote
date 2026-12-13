// Wires the framework-agnostic playback controller to this app's HA state and
// services, so the TV Guide and Films & TV share one implementation.
import { get } from 'svelte/store';
import { entities } from '$lib/stores';
import { launchEmby, launchEmbyApp } from '$lib/services';
import { createPlaybackController, type EntitySnap, type PlaybackController } from './playback';
import type { PlayTarget } from './types';
import type { NamedEntity } from '$lib/types';

// Emby foreground is reported via app_id / app_name (there is no `source`).
const isEmbyForeground = (attrs: Record<string, unknown>): boolean =>
  /emby/i.test(String(attrs.app_id ?? '')) || /emby/i.test(String(attrs.app_name ?? ''));

export function createRoomPlayback(
  tv: NamedEntity | undefined,
  flash: (msg: string) => void,
  onTarget?: (t: PlayTarget) => void
): PlaybackController {
  const entity = tv?.entity ?? '';
  const state = () => (entity ? get(entities)[entity] : undefined);

  return createPlaybackController({
    appleTvHint: tv?.name ?? '',
    appleTvIp: tv?.ip ?? '',
    appleTvEntity: entity,
    haDeviceId: tv?.deviceId,
    flash,
    onTarget,
    wake: () => (entity ? launchEmby(entity) : undefined),
    launchApp: () => (entity ? launchEmbyApp(entity) : undefined),
    snapshot: (): EntitySnap | null => {
      const e = state();
      if (!e) return null;
      return {
        state: e.state,
        source: String(e.attributes.source ?? ''),
        title: String(e.attributes.media_title ?? ''),
        art: String(e.attributes.entity_picture ?? ''),
        appId: String(e.attributes.app_id ?? ''),
        appName: String(e.attributes.app_name ?? '')
      };
    },
    nowPlayingTitle: () => {
      const e = state();
      if (!e || e.state !== 'playing' || !isEmbyForeground(e.attributes)) return undefined;
      return e.attributes.media_title as string | undefined;
    }
  });
}
