// Request checks for the server's proxies, kept pure so they can be tested.

// The only calls the app makes, as [method, path] pairs. Anything else is refused.
export const EMBY_RULES = [
  ['GET', /^\/(Users|Sessions|LiveTv|Shows|Items)(\/|$)/],
  ['POST', /^\/LiveTv\/Programs$/],
  ['POST', /^\/Sessions\/[^/]+\/Playing(\/Stop)?$/]
];
export const PLEX_RULES = [
  ['GET', /^\/status\/sessions$/],
  ['GET', /^\/library\/metadata\/[^/]+$/],
  ['PUT', /^\/:\/rate$/]
];

// Turns /<prefix>/<path> into a URL on `base`, or null if it must be refused.
// A path such as //other.host/x would otherwise replace the upstream host and
// send our key there. Throws on an unparseable URL.
export function proxyTarget(method, reqUrl, prefix, base, rules) {
  const target = new URL(reqUrl.slice(prefix.length), base);
  if (target.origin !== new URL(base).origin) return null;
  // Encoded slashes could be decoded upstream and escape the allowed paths.
  if (/%2f|%5c/i.test(target.pathname)) return null;
  return rules.some(([m, path]) => m === method && path.test(target.pathname)) ? target : null;
}

// Browsers always send Origin on a WebSocket upgrade and do not apply the
// same-origin policy to it, so refuse pages served from anywhere else.
// Non-browser clients send no Origin and are let through.
export function originAllowed(headers) {
  const { origin, host } = headers;
  if (!origin) return true;
  try {
    const from = new URL(origin).host;
    return from === host || from === headers['x-forwarded-host'];
  } catch {
    return false;
  }
}
