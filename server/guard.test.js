import { describe, it, expect } from 'vitest';
import { proxyTarget, originAllowed, EMBY_RULES, PLEX_RULES } from './guard.js';

const emby = (method, url) => proxyTarget(method, url, '/emby', 'http://emby.local:8096', EMBY_RULES);
const plex = (method, url) => proxyTarget(method, url, '/plex', 'http://plex.local:32400', PLEX_RULES);

describe('proxyTarget', () => {
  it('allows the calls the app makes', () => {
    for (const [method, url] of [
      ['GET', '/emby/Users'],
      ['GET', '/emby/Users/u1/Items/Resume?Limit=5'],
      ['GET', '/emby/LiveTv/Channels?UserId=u1'],
      ['GET', '/emby/Shows/s1/Episodes?UserId=u1'],
      ['GET', '/emby/Items/i1/Images/Primary?maxHeight=48'],
      ['POST', '/emby/LiveTv/Programs'],
      ['POST', '/emby/Sessions/abc/Playing?ItemIds=1'],
      ['POST', '/emby/Sessions/abc/Playing/Stop']
    ]) expect(emby(method, url), url).not.toBeNull();
    expect(plex('GET', '/plex/status/sessions')).not.toBeNull();
    expect(plex('GET', '/plex/library/metadata/42')).not.toBeNull();
    expect(plex('PUT', '/plex/:/rate?key=42&rating=10')).not.toBeNull();
  });

  it('never lets the request choose the host', () => {
    for (const url of ['/emby//evil.example/Users', '/emby/\\\\evil.example/Users'])
      expect(emby('GET', url), url).toBeNull();
    expect(plex('GET', '/plex//evil.example/status/sessions')).toBeNull();
  });

  it('refuses other paths and methods', () => {
    expect(emby('GET', '/emby/System/Configuration')).toBeNull();
    expect(emby('GET', '/emby/Users/../System/Info')).toBeNull();
    expect(emby('GET', '/emby/Items/..%2fSystem')).toBeNull();
    expect(emby('DELETE', '/emby/Items/i1')).toBeNull();
    expect(emby('POST', '/emby/Users/New')).toBeNull();
    expect(plex('DELETE', '/plex/library/metadata/42')).toBeNull();
  });
});

describe('originAllowed', () => {
  const host = 'osiris.local:8085';
  it('allows the app itself and non-browser clients', () => {
    expect(originAllowed({ host, origin: 'http://osiris.local:8085' })).toBe(true);
    expect(originAllowed({ host })).toBe(true);
    expect(originAllowed({ host: 'app:8080', origin: 'https://remote.example', 'x-forwarded-host': 'remote.example' })).toBe(true);
  });
  it('refuses other sites', () => {
    expect(originAllowed({ host, origin: 'http://evil.example' })).toBe(false);
    expect(originAllowed({ host, origin: 'null' })).toBe(false);
  });
});
