import { describe, it, expect } from 'vitest';
import { findTvPlayer } from './tv';

describe('findTvPlayer', () => {
  it('finds a TV box by integration whatever it is called', () => {
    const players = [
      { name: 'Sonos', entity: 'media_player.kitchen_sonos', platform: 'sonos' },
      { name: 'Kitchen', entity: 'media_player.kitchen', platform: 'apple_tv' }
    ];
    expect(findTvPlayer(players)?.entity).toBe('media_player.kitchen');
  });

  it('prefers the integration over a name match', () => {
    const players = [
      { name: 'Chromecast Audio', entity: 'media_player.cc_audio', platform: 'cast' },
      { name: 'Lounge', entity: 'media_player.lounge', platform: 'androidtv_remote' }
    ];
    expect(findTvPlayer(players)?.entity).toBe('media_player.lounge');
  });

  it('falls back to the name, and returns nothing for speakers only', () => {
    expect(findTvPlayer([{ name: 'Google TV', entity: 'media_player.x' }])?.entity).toBe('media_player.x');
    expect(findTvPlayer([{ name: 'Sonos', entity: 'media_player.s', platform: 'sonos' }])).toBeUndefined();
  });
});
