import type { NamedEntity } from '$lib/types';

// Integrations whose media_player is a TV box. Matching on these means a box
// named just "Kitchen" still gets TV Guide and Films & TV.
export const TV_PLATFORMS: ReadonlySet<string> = new Set([
  'apple_tv',
  'androidtv_remote',
  'androidtv',
  'roku'
]);

// Fallback for integrations that also cover speakers (e.g. cast), where only the
// name says it is a TV.
const TV_NAME = /apple.?tv|google.?tv|chromecast|fire.?tv|android.?tv|shield|roku/i;

export const isTvPlatform = (platform: string | null | undefined): boolean =>
  !!platform && TV_PLATFORMS.has(platform);

export function findTvPlayer(players: NamedEntity[]): NamedEntity | undefined {
  return (
    players.find((p) => isTvPlatform(p.platform)) ??
    players.find((p) => TV_NAME.test(p.entity) || TV_NAME.test(p.name))
  );
}
